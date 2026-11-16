import { after } from "next/server";
import { db, schema } from "@/lib/db";
import { normalizeTerm } from "@/lib/images";
import { processCompany } from "@/lib/processing";

/** Every new company starts with one ready-made lesson, so the app is never empty. */
const STARTER = {
  title: "Veiligheid op de werkvloer",
  description: "De belangrijkste woorden om veilig te werken.",
  icon: "shield",
  words: ["helm", "veiligheidsschoenen", "handschoenen", "fluohesje", "brandblusser", "nooduitgang", "pauze", "heftruck"],
};

/** English photo-search phrases for the starter words (used when there's no AI key). */
export const STARTER_IMAGE_QUERIES: Record<string, string> = {
  helm: "hard hat",
  veiligheidsschoenen: "steel-toe boot",
  handschoenen: "work gloves",
  fluohesje: "high-visibility clothing",
  brandblusser: "fire extinguisher",
  nooduitgang: "emergency exit sign",
  pauze: "coffee break",
  heftruck: "forklift",
};

export async function seedStarterLesson(companyId: string) {
  const [lesson] = await db
    .insert(schema.lessons)
    .values({ companyId, title: STARTER.title, description: STARTER.description, icon: STARTER.icon })
    .returning();
  await db.insert(schema.words).values(
    STARTER.words.map((dutch, i) => ({
      lessonId: lesson.id,
      companyId,
      dutch,
      term: normalizeTerm(dutch),
      sortOrder: i,
    })),
  );
  after(() => processCompany(companyId));
}
