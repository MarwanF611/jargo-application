import { after } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { normalizeTerm } from "@/lib/images";
import { processCompany } from "@/lib/processing";
import { STANDARD_COURSES } from "@/lib/standard-catalog";

/** The catalog, with what this company did with each course. */
export async function standardCoursesFor(companyId: string) {
  const lessons = await db
    .select({
      id: schema.lessons.id,
      standardKey: schema.lessons.standardKey,
      published: schema.lessons.published,
      wordCount: sql<number>`(select count(*) from ${schema.words} w where w.lesson_id = "lessons"."id")`,
    })
    .from(schema.lessons)
    .where(and(eq(schema.lessons.companyId, companyId), sql`${schema.lessons.standardKey} is not null`));
  const byKey = new Map(lessons.map((l) => [l.standardKey, l]));
  return STANDARD_COURSES.map((c) => {
    const lesson = byKey.get(c.key);
    return {
      key: c.key,
      title: c.title,
      description: c.description,
      icon: c.icon,
      sample: c.words.slice(0, 4).map(([dutch]) => dutch),
      wordCount: lesson ? Number(lesson.wordCount) : c.words.length,
      lessonId: lesson?.id ?? null,
      status: !lesson ? ("available" as const) : lesson.published ? ("online" as const) : ("offline" as const),
    };
  });
}

/**
 * Puts a standard course online or offline for a company. The first time it
 * goes online, the course is copied into the company as a lesson.
 */
export async function setStandardCourse(companyId: string, key: string, published: boolean) {
  const course = STANDARD_COURSES.find((c) => c.key === key);
  if (!course) return null;

  const existing = await db.query.lessons.findFirst({
    where: and(eq(schema.lessons.companyId, companyId), eq(schema.lessons.standardKey, key)),
  });
  if (existing) {
    await db.update(schema.lessons).set({ published }).where(eq(schema.lessons.id, existing.id));
    return existing.id;
  }
  if (!published) return null;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.lessons)
    .where(eq(schema.lessons.companyId, companyId));
  const [lesson] = await db
    .insert(schema.lessons)
    .values({
      companyId,
      title: course.title,
      description: course.description,
      icon: course.icon,
      sortOrder: Number(count),
      standardKey: course.key,
      published: true,
    })
    .returning();
  await db.insert(schema.words).values(
    course.words.map(([dutch], i) => ({
      lessonId: lesson.id,
      companyId,
      dutch,
      term: normalizeTerm(dutch),
      sortOrder: i,
    })),
  );
  after(() => processCompany(companyId));
  return lesson.id;
}
