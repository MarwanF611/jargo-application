import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { after } from "next/server";
import { getWorker } from "@/lib/auth";
import { healCompany } from "@/lib/processing";
import { json, notFound, unauthorized } from "@/lib/http";
import { distractorPool, lessonWordsForWorker } from "@/lib/worker-data";

export async function GET(request: Request, ctx: RouteContext<"/api/worker/lessons/[id]">) {
  const worker = await getWorker(request);
  if (!worker) return unauthorized();
  after(() => healCompany(worker.companyId));
  const { id } = await ctx.params;
  const lesson = await db.query.lessons.findFirst({
    where: and(eq(schema.lessons.id, id), eq(schema.lessons.companyId, worker.companyId)),
  });
  if (!lesson) return notFound();

  const [words, extra] = await Promise.all([
    lessonWordsForWorker(request, worker, id),
    distractorPool(request, worker, id),
  ]);
  return json({
    lesson: { id: lesson.id, title: lesson.title, description: lesson.description, icon: lesson.icon },
    words,
    extra,
  });
}
