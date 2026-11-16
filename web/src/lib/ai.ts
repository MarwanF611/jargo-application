import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { languageForAi } from "@/lib/languages";

/**
 * Uses Claude to translate Dutch workplace words into the workers' own
 * languages, and to add a short example sentence, syllables and an English
 * image-search phrase. Results are cached in the database (see processing.ts),
 * so each word is only sent to the API once per language.
 */

// OpenRouter is used when OPENROUTER_API_KEY is set; otherwise the Anthropic API.
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY?.trim();
const MODEL = process.env.JARGO_AI_MODEL ?? (OPENROUTER_KEY ? "anthropic/claude-opus-5.5" : "claude-opus-5-5");
const BATCH_SIZE = 40;

const ResultSchema = z.object({
  words: z.array(
    z.object({
      dutch: z.string().describe("The Dutch word exactly as given"),
      syllables: z.string().describe("The Dutch word split into syllables with ' · ', e.g. 'hef · truck'"),
      example_nl: z
        .string()
        .describe("One short, simple Dutch sentence (max 8 words) using the word at work"),
      image_query_en: z
        .string()
        .describe("2-4 English words to find a clear photo of this thing or action"),
      translations: z.array(
        z.object({
          language: z.string().describe("ISO 639-1 code from the requested list"),
          text: z.string().describe("Short translation in that language's own script"),
        }),
      ),
    }),
  ),
});

export type TermEnrichment = z.infer<typeof ResultSchema>["words"][number];

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

const SYSTEM = `You help build a vocabulary app that teaches workplace Dutch (as spoken in Flanders and the Netherlands) to adult workers who are new to the language. Many have little schooling and read slowly.

For every Dutch word or short phrase you receive:
- translations: give the most common, everyday translation a worker would recognise, in the language's own script. Keep it short (1-4 words). Match the workplace meaning (e.g. "heftruck" is a forklift, not a generic truck).
- example_nl: one short, simple Dutch sentence a colleague or supervisor might say at work. Present tense, common words, max 8 words.
- syllables: split the Dutch word into spoken syllables joined with " · ".
- image_query_en: a concrete English search phrase that would find a clear photo of the object or action.

Return every input word once, in the same order, with "dutch" copied exactly.`;

/** Returns enrichment for each word, or an empty list if AI is not configured. */
export async function enrichTerms(dutchWords: string[], languages: string[]) {
  if (dutchWords.length === 0) return [];
  const results: TermEnrichment[] = [];

  for (let i = 0; i < dutchWords.length; i += BATCH_SIZE) {
    const batch = dutchWords.slice(i, i + BATCH_SIZE);
    const languageList = languages.map((code) => `${code} = ${languageForAi(code)}`).join("\n- ");

    const userText = `Languages to translate into (use exactly these codes):\n- ${languageList}\n\nDutch words (one per line):\n${batch.join("\n")}`;
    const words = OPENROUTER_KEY ? await viaOpenRouter(userText) : await viaAnthropic(userText);
    if (words) results.push(...words);
  }
  return results;
}

async function viaAnthropic(userText: string) {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    // If the request is ever declined by a safety classifier, the API
    // retries it on a suitable fallback model inside the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "low",
      format: betaZodOutputFormat(ResultSchema),
    },
    system: SYSTEM,
    messages: [{ role: "user", content: userText }],
  });
  if (response.stop_reason === "refusal") {
    console.warn("[ai] request declined", response.stop_details);
    return null;
  }
  if (!response.parsed_output) {
    console.warn("[ai] could not parse response", response.stop_reason);
    return null;
  }
  return response.parsed_output.words;
}

export class OpenRouterError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Same request through OpenRouter's OpenAI-style chat API, with a JSON schema. */
async function viaOpenRouter(userText: string) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "Jargo",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userText },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "jargo_words", strict: true, schema: z.toJSONSchema(ResultSchema) },
      },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new OpenRouterError(res.status, `OpenRouter ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  const content = data.choices?.[0]?.message?.content ?? "";
  // Some models wrap JSON in ``` fences even with a schema; strip them.
  const jsonText = content.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try {
    const parsed = ResultSchema.safeParse(JSON.parse(jsonText));
    if (parsed.success) return parsed.data.words;
    console.warn("[ai] OpenRouter answer did not match the schema", parsed.error.issues[0]);
  } catch {
    console.warn("[ai] OpenRouter answer was not JSON", jsonText.slice(0, 200));
  }
  return null;
}

export function aiErrorMessage(error: unknown) {
  if (error instanceof OpenRouterError) {
    if (error.status === 401) return "OpenRouter key klopt niet. Controleer OPENROUTER_API_KEY.";
    if (error.status === 402) return "Geen tegoed meer op OpenRouter. Laad je account op.";
    if (error.status === 429) return "Te veel vertalingen tegelijk, probeer later opnieuw.";
    return `OpenRouter fout (${error.status}).`;
  }
  if (error instanceof Anthropic.AuthenticationError) return "Claude API key ontbreekt of is ongeldig.";
  if (error instanceof Anthropic.RateLimitError) return "Te veel vertalingen tegelijk, probeer later opnieuw.";
  if (error instanceof Anthropic.APIError) return `Claude API fout (${error.status}).`;
  if (error instanceof Error && /api key|apiKey|authentication/i.test(error.message)) {
    return "Claude API key ontbreekt. Vul ANTHROPIC_API_KEY in.";
  }
  return "Vertalen is mislukt.";
}
