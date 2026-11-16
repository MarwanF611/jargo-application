import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getWorker } from "@/lib/auth";
import { json, readJson, unauthorized } from "@/lib/http";
import { MAX_LEVEL, dayString } from "@/lib/progress";

const Body = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  seconds: z.number().int().min(0).max(60 * 60),
  results: z
    .array(
      z.object({
        wordId: z.string(),
        // null = only looked at the word card, true/false = quiz answer
        correct: z.boolean().nullable(),
      }),
    )
    .max(100),
});

/** Saves one finished practice round. */
export async function POST(request: Request) {
  const worker = await getWorker(request);
  if (!worker) return unauthorized();
  const body = await readJson(request, Body);
  if ("error" in body) return body.error;
  const { results, seconds } = body.data;
  const day = body.data.day ?? dayString(new Date());
  const now = new Date();

  // Only words of this worker's company count.
  const ids = Array.from(new Set(results.map((r) => r.wordId)));
  const valid = ids.length
    ? new Set(
        (
          await db
            .select({ id: schema.words.id })
            .from(schema.words)
            .where(and(inArray(schema.words.id, ids), eq(schema.words.companyId, worker.companyId)))
        ).map((r) => r.id),
      )
    : new Set<string>();

  // Combine all answers per word: one wrong answer in a round means "not yet".
  const perWord = new Map<string, { correct: number; wrong: number }>();
  for (const r of results) {
    if (!valid.has(r.wordId)) continue;
    const entry = perWord.get(r.wordId) ?? { correct: 0, wrong: 0 };
    if (r.correct === true) entry.correct++;
    if (r.correct === false) entry.wrong++;
    perWord.set(r.wordId, entry);
  }

  for (const [wordId, { correct, wrong }] of perWord) {
    const delta = wrong > 0 ? -1 : correct > 0 ? 1 : 0;
    await db
      .insert(schema.wordProgress)
      .values({ workerId: worker.id, wordId, level: Math.max(0, delta), correct, wrong, lastSeenAt: now })
      .onConflictDoUpdate({
        target: [schema.wordProgress.workerId, schema.wordProgress.wordId],
        set: {
          level: sql`max(0, min(${MAX_LEVEL}, ${schema.wordProgress.level} + ${delta}))`,
          correct: sql`${schema.wordProgress.correct} + ${correct}`,
          wrong: sql`${schema.wordProgress.wrong} + ${wrong}`,
          lastSeenAt: now,
        },
      });
  }

  await db
    .insert(schema.activity)
    .values({ workerId: worker.id, day, seconds, sessions: 1, wordsPracticed: perWord.size })
    .onConflictDoUpdate({
      target: [schema.activity.workerId, schema.activity.day],
      set: {
        seconds: sql`${schema.activity.seconds} + ${seconds}`,
        sessions: sql`${schema.activity.sessions} + 1`,
        wordsPracticed: sql`${schema.activity.wordsPracticed} + ${perWord.size}`,
      },
    });
  await db.update(schema.workers).set({ lastActiveAt: now }).where(eq(schema.workers.id, worker.id));

  return json({ ok: true, saved: perWord.size });
}
