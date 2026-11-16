import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { startCompanySession } from "@/lib/auth";
import { fail, json, readJson } from "@/lib/http";
import { seedStarterLesson } from "@/lib/starter";

const Body = z.object({
  companyName: z.string().trim().min(2, "Vul de naam van je bedrijf in."),
  email: z.string().trim().toLowerCase().email("Dit e-mailadres klopt niet."),
  password: z.string().min(8, "Kies een wachtwoord van minstens 8 tekens."),
});

export async function POST(request: Request) {
  const body = await readJson(request, Body);
  if ("error" in body) return body.error;
  const { companyName, email, password } = body.data;

  const exists = await db.query.companies.findFirst({ where: eq(schema.companies.email, email) });
  if (exists) return fail("Er bestaat al een account met dit e-mailadres.", 409);

  const [company] = await db
    .insert(schema.companies)
    .values({ name: companyName, email, passwordHash: await bcrypt.hash(password, 10) })
    .returning({ id: schema.companies.id, name: schema.companies.name, email: schema.companies.email });

  await seedStarterLesson(company.id);
  await startCompanySession(company.id);
  return json({ company }, { status: 201 });
}
