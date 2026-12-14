/**
 * Speech-to-text: turns a short recording into text.
 *
 * Which service is used depends on the keys in web/.env.local:
 *   ELEVENLABS_API_KEY  -> ElevenLabs Scribe (preferred)
 *   OPENAI_API_KEY      -> OpenAI transcription
 * With neither, speech checking is off and the app lets workers rate themselves.
 *
 * Recordings are only held in memory while they are checked. They are never
 * written to disk or the database, and the text that was heard is not logged.
 */

export class SttError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

type Provider = "elevenlabs" | "openai";

function provider(): Provider | null {
  if (process.env.ELEVENLABS_API_KEY?.trim()) return "elevenlabs";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return null;
}

export const speechCheckAvailable = () => provider() !== null;

export type AudioInput = { bytes: Uint8Array; fileName: string; mimeType: string };

async function viaElevenLabs(audio: AudioInput) {
  const base = (process.env.ELEVENLABS_API_URL ?? "https://api.elevenlabs.io").replace(/\/$/, "");
  const form = new FormData();
  form.set("file", new Blob([audio.bytes as BlobPart], { type: audio.mimeType }), audio.fileName);
  form.set("model_id", process.env.JARGO_STT_MODEL ?? "scribe_v2");
  form.set("language_code", "nld");
  form.set("tag_audio_events", "false");
  const res = await fetch(`${base}/v1/speech-to-text`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!.trim() },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new SttError(`ElevenLabs ${res.status}`, res.status === 401 ? 503 : 502);
  const data = (await res.json()) as { text?: string };
  return data.text ?? "";
}

async function viaOpenAi(audio: AudioInput) {
  const base = (process.env.OPENAI_API_URL ?? "https://api.openai.com").replace(/\/$/, "");
  const form = new FormData();
  form.set("file", new Blob([audio.bytes as BlobPart], { type: audio.mimeType }), audio.fileName);
  form.set("model", process.env.JARGO_STT_MODEL ?? "gpt-4o-mini-transcribe");
  form.set("language", "nl");
  form.set("response_format", "json");
  const res = await fetch(`${base}/v1/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}` },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new SttError(`OpenAI ${res.status}`, res.status === 401 ? 503 : 502);
  const data = (await res.json()) as { text?: string };
  return data.text ?? "";
}

/** Returns what was said, as plain text ("" when nothing could be heard). */
export async function transcribe(audio: AudioInput): Promise<string> {
  const which = provider();
  if (!which) throw new SttError("Spraakcontrole staat uit.", 503);
  try {
    return (which === "elevenlabs" ? await viaElevenLabs(audio) : await viaOpenAi(audio)).trim();
  } catch (error) {
    if (error instanceof SttError) throw error;
    throw new SttError("De spraakdienst reageert niet.", 502);
  }
}

/** The real file type from the first bytes. m4a/aac (iPhone, Android), wav, webm and ogg are accepted. */
export function sniffAudio(bytes: Uint8Array): { ext: string; mime: string } | null {
  const at = (i: number, text: string) => text.split("").every((c, n) => bytes[i + n] === c.charCodeAt(0));
  if (bytes.length < 12) return null;
  if (at(4, "ftyp")) return { ext: "m4a", mime: "audio/mp4" };
  if (at(0, "RIFF") && at(8, "WAVE")) return { ext: "wav", mime: "audio/wav" };
  if (at(0, "OggS")) return { ext: "ogg", mime: "audio/ogg" };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { ext: "webm", mime: "audio/webm" };
  if (at(0, "ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { ext: "mp3", mime: "audio/mpeg" };
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return { ext: "aac", mime: "audio/aac" };
  if (at(0, "#!AMR") || at(4, "3gp")) return { ext: "3gp", mime: "audio/3gpp" };
  return null;
}
