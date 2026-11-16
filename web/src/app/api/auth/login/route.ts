import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { startCompanySession } from "@/lib/auth";
import { fail, json, readJson } from "@/lib/http";

const Body = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string(),
});

export async function POST(request: Request) {
  const body = await readJson(request, Body);
  if ("error" in body) return body.error;

  const company = await db.query.companies.findFirst({
    where: eq(schema.companies.email, body.data.email),
  });
  const ok = company && (await bcrypt.compare(body.data.password, company.passwordHash));
  if (!company || !ok) return fail("E-mailadres of wachtwoord klopt niet.", 401);

  await startCompanySession(company.id);
  return json({ company: { id: company.id, name: company.name, email: company.email } });
}
