"""
Makes Jargo's voice clips in one go, on a free Google Colab GPU (or any computer with an NVIDIA GPU).

Steps (Colab: Runtime > Change runtime type > T4 GPU):
  1. Upload three things to Colab's file panel:
       - texts.json        made on your computer with `npm run audio:export` (web/data/audio/texts.json)
       - referentie.wav    5-10 seconds of one person speaking clearly, without background noise
       - this file         generate_voice.py
  2. Run in a cell:
       !pip install -q chatterbox-tts pydub "setuptools<81"
       !python generate_voice.py --texts texts.json --reference referentie.wav
     (add --babbeldoos for the Flemish accent adapters, see LICENCE below)
  3. Download the folder `clips` (it is zipped as clips.zip), unzip it on your computer and run:
       npm run audio:import -- path/to/clips --voice <name of this voice>

Engines
  default       Chatterbox Multilingual (Resemble AI, MIT licence) speaking Dutch with the accent of
                your reference voice. Fine for a product you sell.
  --babbeldoos  Howest's Flemish LoRA adapters on top of Chatterbox: a more Flemish accent.
                LICENCE: CC-BY-NC-4.0 = NON-COMMERCIAL ONLY. Do not use these clips in a paid
                product without written permission from Howest AI Lab.

Both add an inaudible Perth watermark (part of Chatterbox). Only use the voice of someone who agreed
to it in writing. The script resumes where it stopped: clips that exist are skipped.
"""
import argparse
import json
import os
import shutil
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--texts", default="texts.json")
parser.add_argument("--reference", required=True, help="wav of 5-10 seconds of the chosen voice")
parser.add_argument("--out", default="clips")
parser.add_argument("--babbeldoos", action="store_true", help="Flemish adapters (non-commercial licence)")
parser.add_argument("--style", default="Conversational", help="babbeldoos only: Conversational or Narration")
parser.add_argument("--strength", type=float, default=1.0, help="babbeldoos only: 0.0 = plain Chatterbox, 1.0 = full Flemish")
parser.add_argument("--exaggeration", type=float, default=0.4, help="chatterbox only: lower = calmer voice")
args = parser.parse_args()

import torch
import torchaudio
from pydub import AudioSegment

device = "cuda" if torch.cuda.is_available() else "cpu"
if device == "cpu":
    print("Geen GPU gevonden: dit werkt, maar is erg traag. In Colab: Runtime > Change runtime type > T4 GPU.")

texts = json.load(open(args.texts, encoding="utf-8"))
os.makedirs(args.out, exist_ok=True)
manifest_path = os.path.join(args.out, "manifest.json")
manifest = json.load(open(manifest_path, encoding="utf-8")) if os.path.exists(manifest_path) else []
done = {m["text"] for m in manifest}


def expand(text: str) -> str:
    # The models read acronyms as words ("EHBO" -> nonsense). Spell short all-caps words out.
    out = []
    for word in text.split(" "):
        core = word.strip(".,!?;:")
        if 2 <= len(core) <= 5 and core.isupper() and core.isalpha():
            word = word.replace(core, "-".join(core))
        out.append(word)
    return " ".join(out)


if args.babbeldoos:
    from huggingface_hub import snapshot_download

    repo = snapshot_download("Howest-AI-Lab/babbeldoos-flemish-tts")
    sys.path.insert(0, repo)  # babbeldoos.py lives in the model repo
    from babbeldoos import Babbeldoos

    tts = Babbeldoos.from_pretrained("Howest-AI-Lab/babbeldoos-flemish-tts", device="cpu").to(device)
    sample_rate = tts.sr

    def synth(text):
        return tts.generate(text, reference=args.reference, model=args.style, strength=args.strength)

    voice = f"babbeldoos-{args.style.lower()}"
else:
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    tts = ChatterboxMultilingualTTS.from_pretrained(device=device)
    sample_rate = tts.sr

    def synth(text):
        return tts.generate(text, language_id="nl", audio_prompt_path=args.reference, exaggeration=args.exaggeration)

    voice = "chatterbox-nl"

print(f"{len(texts)} teksten, {len(done)} al klaar, stem: {voice}")
for n, item in enumerate(texts, 1):
    text = item["text"]
    if text in done:
        continue
    name = f"{len(manifest) + 1:05d}.mp3"
    wav_path = os.path.join(args.out, "tmp.wav")
    try:
        wav = synth(expand(text))
        if not torch.is_tensor(wav):
            wav = torch.as_tensor(wav)
        if wav.dim() == 1:
            wav = wav.unsqueeze(0)
        torchaudio.save(wav_path, wav.cpu().float(), sample_rate)
        # Small mono mp3 with the volume evened out.
        clip = AudioSegment.from_wav(wav_path).set_channels(1).normalize(headroom=1.0)
        clip.export(os.path.join(args.out, name), format="mp3", bitrate="64k")
    except Exception as error:  # one bad text should not stop the whole run
        print(f"  overgeslagen: {text!r}: {error}")
        continue
    manifest.append({"text": text, "file": name, "voice": voice})
    done.add(text)
    if n % 20 == 0 or n == len(texts):
        json.dump(manifest, open(manifest_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"  {n}/{len(texts)}")

json.dump(manifest, open(manifest_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
if os.path.exists(os.path.join(args.out, "tmp.wav")):
    os.remove(os.path.join(args.out, "tmp.wav"))
shutil.make_archive(args.out, "zip", args.out)
print(f"Klaar: {len(manifest)} opnames in {args.out}/ en {args.out}.zip. Luister er eerst een paar na!")
