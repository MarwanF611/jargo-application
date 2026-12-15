import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getCompany } from "@/lib/auth";
import { fail, json, readJson, unauthorized } from "@/lib/http";
import { STANDARD_KEYS } from "@/lib/standard-catalog";
import { setStandardCourse, standardCoursesFor } from "@/lib/standard-courses";

/** The standard courses and whether each one is online, offline or not added yet. */
export async function GET() {
  const company = await getCompany();
  if (!company) return unauthorized();
  return json({ courses: await standardCoursesFor(company.id), chosen: company.coursesChosenAt !== null });
}

const Choose = z.object({ keys: z.array(z.enum(STANDARD_KEYS)).max(STANDARD_KEYS.length) });

/** Onboarding: puts the chosen courses online. Courses not chosen stay off. */
export async function POST(request: Request) {
  const company = await getCompany();
  if (!company) return unauthorized();
  const body = await readJson(request, Choose);
  if ("error" in body) return body.error;
  for (const key of new Set(body.data.keys)) await setStandardCourse(company.id, key, true);
  await db.update(schema.companies).set({ coursesChosenAt: new Date() }).where(eq(schema.companies.id, company.id));
  return json({ courses: await standardCoursesFor(company.id) });
}

const Toggle = z.object({ key: z.enum(STANDARD_KEYS), published: z.boolean() });

/** Puts one standard course online or takes it offline. */
export async function PATCH(request: Request) {
  const company = await getCompany();
  if (!company) return unauthorized();
  const body = await readJson(request, Toggle);
  if ("error" in body) return body.error;
  const lessonId = await setStandardCourse(company.id, body.data.key, body.data.published);
  if (!lessonId && body.data.published) return fail("Deze cursus bestaat niet.", 404);
  return json({ lessonId, courses: await standardCoursesFor(company.id) });
}
