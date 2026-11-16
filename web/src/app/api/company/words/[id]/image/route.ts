import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCompany } from "@/lib/auth";
import { fail, json, notFound, unauthorized } from "@/lib/http";
import { saveImage, searchImages } from "@/lib/images";
import { UPLOAD_DIR } from "@/lib/uploads";


async function loadWord(id: string) {
  const company = await getCompany();
  if (!company) return { error: unauthorized() } as const;
  const word = await db.query.words.findFirst({
    where: and(eq(schema.words.id, id), eq(schema.words.companyId, company.id)),
  });
  if (!word) return { error: notFound() } as const;
  return { company, word } as const;
}

/** Other pictures the company can choose from: library + fresh search. */
export async function GET(request: Request, ctx: RouteContext<"/api/company/words/[id]/image">) {
  const { id } = await ctx.params;
  const found = await loadWord(id);
  if ("error" in found) return found.error;
  const query = new URL(request.url).searchParams.get("q")?.trim();

  const info = await db.query.termInfo.findFirst({ where: eq(schema.termInfo.term, found.word.term) });
  const [library, fresh] = await Promise.all([
    db.query.images.findMany({ where: eq(schema.images.term, found.word.term), limit: 6 }),
    searchImages(query || found.word.dutch, query ? query : info?.imageQuery, 9).catch(() => []),
  ]);
  const seen = new Set<string>();
  const options = [
    ...library.map((i) => ({ url: i.url, source: i.source, pageUrl: i.pageUrl, credit: i.credit, license: i.license })),
    ...fresh.map((c) => ({ url: c.url, source: c.source, pageUrl: c.pageUrl, credit: c.credit, license: c.license })),
  ].filter((o) => (seen.has(o.url) ? false : (seen.add(o.url), true)));
  return json({ options, currentImageId: found.word.imageId });
}

const Choose = z.object({
  url: z.string().url(),
  source: z.enum(["wikipedia", "wikimedia", "upload"]),
  pageUrl: z.string().nullable().optional(),
  credit: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
});

/** Sets the picture: either a chosen option (JSON) or an uploaded photo (multipart "file"). */
export async function POST(request: Request, ctx: RouteContext<"/api/company/words/[id]/image">) {
  const { id } = await ctx.params;
  const found = await loadWord(id);
  if ("error" in found) return found.error;
  const { word } = found;

  let image;
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || file.size === 0) return fail("Kies een foto.");
    if (file.size > 5 * 1024 * 1024) return fail("Deze foto is te groot (max 5 MB).");
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (!ext) return fail("Gebruik een JPG-, PNG- of WebP-foto.");
    await mkdir(UPLOAD_DIR, { recursive: true });
    const name = `${crypto.randomUUID()}.${ext}`;
    await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
    image = await saveImage(word.term, {
      url: `/api/files/${name}`,
      source: "upload",
      pageUrl: null,
      credit: found.company.name,
      license: null,
    });
  } else {
    let body: z.infer<typeof Choose>;
    try {
      body = Choose.parse(await request.json());
    } catch {
      return fail("Ongeldige foto.");
    }
    const existing = await db.query.images.findFirst({
      where: and(eq(schema.images.term, word.term), eq(schema.images.url, body.url)),
    });
    image =
      existing ??
      (await saveImage(word.term, {
        url: body.url,
        source: body.source,
        pageUrl: body.pageUrl ?? null,
        credit: body.credit ?? null,
        license: body.license ?? null,
      }));
  }

  await db.update(schema.words).set({ imageId: image.id, status: "ready" }).where(eq(schema.words.id, word.id));
  return json({ image });
}
