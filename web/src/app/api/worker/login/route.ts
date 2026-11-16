import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createWorkerToken } from "@/lib/auth";
import { CODE_LENGTH, normalizeCode } from "@/lib/codes";
import { fail, json, readJson } from "@/lib/http";

const Body = z.object({ code: z.string() });

// Small in-memory brake against guessing codes.
const attempts = new Map<string, { count: number; until: number }>();

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const entry = attempts.get(ip);
  if (entry && entry.count >= 10 && entry.until > now) {
    return fail("Te veel pogingen. Wacht 10 minuten en probeer opnieuw.", 429);
  }

  const body = await readJson(request, Body);
  if ("error" in body) return body.error;
  const code = normalizeCode(body.data.code);
  if (code.length !== CODE_LENGTH) return fail("De code heeft 6 tekens.");

  const worker = await db.query.workers.findFirst({ where: eq(schema.workers.inviteCode, code) });
  if (!worker) {
    attempts.set(ip, { count: (entry && entry.until > now ? entry.count : 0) + 1, until: now + 10 * 60 * 1000 });
    return fail("Deze code klopt niet. Kijk goed of vraag je leidinggevende.", 401);
  }
  attempts.delete(ip);

  await db
    .update(schema.workers)
    .set({ activatedAt: worker.activatedAt ?? new Date(), lastActiveAt: new Date() })
    .where(eq(schema.workers.id, worker.id));

  const token = await createWorkerToken(worker);
  return json({ token, worker: { id: worker.id, name: worker.name, language: worker.language } });
}
