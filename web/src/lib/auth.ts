import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const COOKIE = "jargo_session";
const COMPANY_TTL_DAYS = 30;
// Workers stay logged in "forever" on their phone; the company can cut
// every phone off by making a new code (bumps tokenVersion).
const WORKER_TTL_DAYS = 365 * 2;

function secret() {
  const value = process.env.JARGO_SECRET;
  if (!value || value.length < 16) {
    throw new Error("JARGO_SECRET is missing. Add it to web/.env.local.");
  }
  return new TextEncoder().encode(value);
}

// ---------- Companies (cookie session, used by the web dashboard) ----------

export async function startCompanySession(companyId: string) {
  const token = await new SignJWT({ kind: "company" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(companyId)
    .setIssuedAt()
    .setExpirationTime(`${COMPANY_TTL_DAYS}d`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COMPANY_TTL_DAYS * 24 * 60 * 60,
  });
}

export async function endCompanySession() {
  (await cookies()).delete(COOKIE);
}

export async function getCompany() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.kind !== "company" || !payload.sub) return null;
    const company = await db.query.companies.findFirst({
      where: eq(schema.companies.id, payload.sub),
    });
    return company ?? null;
  } catch {
    return null;
  }
}

// ---------- Workers (bearer token, used by the phone app) ----------

export async function createWorkerToken(worker: { id: string; tokenVersion: number }) {
  return new SignJWT({ kind: "worker", v: worker.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(worker.id)
    .setIssuedAt()
    .setExpirationTime(`${WORKER_TTL_DAYS}d`)
    .sign(secret());
}

export async function getWorker(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.kind !== "worker" || !payload.sub) return null;
    const worker = await db.query.workers.findFirst({
      where: eq(schema.workers.id, payload.sub),
    });
    if (!worker || worker.tokenVersion !== payload.v) return null;
    return worker;
  } catch {
    return null;
  }
}
