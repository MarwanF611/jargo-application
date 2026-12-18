import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/** Photos companies upload themselves (local disk, when no online storage is set). */
export const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

const IMAGE_TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/**
 * Online storage (Vercel Blob) is used when BLOB_READ_WRITE_TOKEN is set, as on Vercel,
 * where the disk is wiped after every request. Locally the photo goes to data/uploads.
 */
export function usesBlobStorage() {
  return !!process.env.BLOB_READ_WRITE_TOKEN?.trim();
}

/** Hosts our own Blob store can serve from, e.g. "abc123.public.blob.vercel-storage.com". */
function blobHosts() {
  const ids = [
    // BLOB_STORE_ID: "store_<id>", set by Vercel when the store is connected
    process.env.BLOB_STORE_ID?.trim().replace(/^store_/, ""),
    // Token format: vercel_blob_rw_<storeId>_<secret>
    process.env.BLOB_READ_WRITE_TOKEN?.trim().split("_")[3],
  ];
  return new Set(ids.filter((id): id is string => !!id).map((id) => `${id.toLowerCase()}.public.blob.vercel-storage.com`));
}

/** True for a photo URL that this app stored itself in its own Blob store. */
export function isOwnBlobImage(value: string) {
  const hosts = blobHosts();
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.has(url.hostname) && /^\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(url.pathname);
  } catch {
    return false;
  }
}

/** Stores a photo and returns the URL to save in the database. */
export async function storeImage(bytes: Buffer, ext: "jpg" | "png" | "webp") {
  const name = `${crypto.randomUUID()}.${ext}`;
  if (usesBlobStorage()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`uploads/${name}`, bytes, {
      access: "public",
      contentType: IMAGE_TYPES[ext],
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });
    return blob.url;
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/api/files/${name}`;
}
