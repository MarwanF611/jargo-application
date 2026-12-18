// Brings pre-made voice clips into Jargo.
//
//   npm run audio:import -- <folder> [--voice <name>]
//
// <folder> holds the audio files and a manifest.json: [{ "text": "...", "file": "0001.mp3" }],
// as made by scripts/audio/generate_voice.py (any other tool works too: real recordings as well).
//
// Every file is copied to data/audio under a name made from its content, and linked to its text.
// A text that already has a clip gets the new one: that is how a better voice replaces an older one.
//
// Hosting the files elsewhere (Cloudflare R2, Supabase Storage…): upload the files from data/audio
// to a public folder there and set AUDIO_BASE_URL to that folder's URL.
// With BLOB_READ_WRITE_TOKEN set (Vercel Blob, as on the online server) every file is uploaded
// there instead, and the clip is linked to its online URL.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audioKey } from "@/lib/audio-key";

const args = process.argv.slice(2);
const folder = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--voice");
const voice = args.includes("--voice") ? args[args.indexOf("--voice") + 1] ?? null : null;
if (!folder) {
  console.error("Gebruik: npm run audio:import -- <map met manifest.json> [--voice <naam>]");
  process.exit(1);
}
const source = resolve(folder);
const manifestFile = join(source, "manifest.json");
if (!existsSync(manifestFile)) {
  console.error(`Geen manifest.json in ${source}`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as { text?: string; file?: string }[];

const ALLOWED = new Set([".mp3", ".ogg", ".m4a", ".wav"]);
const MAX_BYTES = 2 * 1024 * 1024; // a word or one sentence is a few KB; anything this big is a mistake
const TYPES: Record<string, string> = { ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".wav": "audio/wav" };
const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN?.trim();
const target = join(process.cwd(), "data", "audio");
if (!useBlob) mkdirSync(target, { recursive: true });

let imported = 0;
const problems: string[] = [];
for (const entry of manifest) {
  const text = entry.text?.replace(/\s+/g, " ").trim();
  const file = entry.file?.trim();
  if (!text || !file) {
    problems.push(`regel zonder text of file: ${JSON.stringify(entry)}`);
    continue;
  }
  const ext = extname(file).toLowerCase();
  const from = resolve(source, file);
  if (!ALLOWED.has(ext) || !from.startsWith(source) || !existsSync(from)) {
    problems.push(`${file}: niet gevonden of geen mp3/ogg/m4a/wav`);
    continue;
  }
  const bytes = readFileSync(from);
  if (bytes.length < 500 || bytes.length > MAX_BYTES) {
    problems.push(`${file}: ${bytes.length} bytes, dat klopt niet voor één woord of zin`);
    continue;
  }
  // Named by content: a changed clip gets a new name, so phones never keep playing an old cached one.
  const name = createHash("sha256").update(bytes).digest("hex").slice(0, 32) + ext;
  let clipFile: string = name;
  if (useBlob) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`audio/${name}`, bytes, {
      access: "public",
      contentType: TYPES[ext],
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31536000,
    });
    clipFile = blob.url;
  } else {
    copyFileSync(from, join(target, name));
  }
  await db
    .insert(schema.audioClips)
    .values({ key: audioKey(text), text, file: clipFile, voice })
    .onConflictDoUpdate({
      target: schema.audioClips.key,
      set: { text, file: clipFile, voice, createdAt: sql`(unixepoch() * 1000)` },
    });
  imported++;
}

console.log(`${imported} opnames toegevoegd ${useBlob ? "in Vercel Blob" : `in ${target}`}.`);
if (problems.length) console.log(`${problems.length} overgeslagen:\n  ${problems.slice(0, 20).join("\n  ")}`);
if (process.env.AUDIO_BASE_URL && !useBlob) console.log(`Zet de bestanden uit ${target} ook op ${process.env.AUDIO_BASE_URL}.`);
process.exit(0);
