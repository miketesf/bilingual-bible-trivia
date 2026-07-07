// Daily cron: generate fresh AI questions across every category.
// Authenticated by matching the `apikey` header to SUPABASE_PUBLISHABLE_KEY,
// then uses the service-role admin client to insert approved rows.
import { createFileRoute } from "@tanstack/react-router";
import { generateText } from "ai";
import { z } from "zod";

const AgeGroup = z.enum(["5-7", "8-10", "11-13", "18+"]);
const QuestionSchema = z.object({
  question_text_am: z.string().min(3),
  question_text_en: z.string().min(3),
  options_am: z.array(z.string().min(1)).length(4),
  options_en: z.array(z.string().min(1)).length(4),
  correct_option: z.number().int().min(0).max(3),
  bible_reference: z.string().min(1),
  explanation_am: z.string().min(1),
  explanation_en: z.string().min(1),
  difficulty: z.number().int().min(1).max(5).optional(),
});
const QuestionsSchema = z.object({ questions: z.array(QuestionSchema).min(1).max(20) });

function buildPrompt(topic: string, ageGroup: z.infer<typeof AgeGroup>, count: number, existing: string[] = []) {
  const ageLine =
    ageGroup === "18+"
      ? "Target audience: ADULTS (18+). Deeper doctrine, historical context, cross-references, precise chapter and verse ranges."
      : `Target age group: ${ageGroup} years — age-appropriate vocabulary, doctrinally safe, nothing scary.`;
  const topicLower = topic.toLowerCase();
  const isProphets = /prophet|ነቢ/.test(topicLower);
  const diversityHint = isProphets
    ? "DIVERSITY: cover MANY different prophets across Old and New Testaments (Moses, Samuel, Elijah, Elisha, Isaiah, Jeremiah, Ezekiel, Daniel, Hosea, Joel, Amos, Obadiah, Jonah, Micah, Nahum, Habakkuk, Zephaniah, Haggai, Zechariah, Malachi, Nathan, Deborah, Huldah, John the Baptist, Agabus, Anna). Do NOT concentrate on one or two."
    : "DIVERSITY: vary characters, books and question angles across the batch.";
  const avoid = existing.length
    ? `\nDO NOT REPEAT any of these existing questions (Amharic). Produce clearly different ones:\n- ${existing.slice(0, 120).join("\n- ")}`
    : "";
  return `You are a Bible quiz writer producing BILINGUAL (Amharic + English) multiple-choice questions.
Topic: "${topic}"
${ageLine}
ACCURACY: every fact, name, number and bible_reference MUST be verifiably correct from the canonical Protestant Bible. Never invent verses.
${diversityHint}
Generate EXACTLY ${count} questions. Amharic MUST be real Ethiopic script.
options_am[i] and options_en[i] must match in meaning. correct_option is the shared 0-based index.${avoid}
Return ONLY JSON matching:
{"questions":[{"question_text_am":"...","question_text_en":"...","options_am":["a","b","c","d"],"options_en":["a","b","c","d"],"correct_option":0,"bible_reference":"...","explanation_am":"...","explanation_en":"...","difficulty":2}]}`;
}

async function callGemini(prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");
  const { createGeminiProvider } = await import("@/lib/gemini-provider.server");
  const gemini = createGeminiProvider(apiKey);
  const { text } = await generateText({
    model: gemini("gemini-3-flash-preview"),
    prompt,
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("AI did not return JSON");
    parsed = JSON.parse(m[0]);
  }
  return QuestionsSchema.parse(parsed).questions;
}

export const Route = createFileRoute("/api/public/cron/daily-generate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const providedKey = request.headers.get("apikey") ?? "";
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
        if (!expected || providedKey !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: cats, error } = await supabaseAdmin
          .from("quiz_categories")
          .select("id,name_am,name_en,age_group");
        if (error) return new Response(error.message, { status: 500 });
        if (!cats || cats.length === 0) return new Response(JSON.stringify({ inserted: 0 }), { status: 200 });

        const PER_CATEGORY = 8; // ~72 questions/day across 9 categories × 4 ages
        let totalInserted = 0;
        const failed: string[] = [];

        for (const c of cats) {
          try {
            const topic = `${c.name_am}${c.name_en ? " / " + c.name_en : ""}`;
            const { data: existingRows } = await supabaseAdmin
              .from("questions").select("question_text_am").eq("category_id", c.id).limit(200);
            const existing = (existingRows ?? []).map((r) => r.question_text_am);
            const questions = await callGemini(
              buildPrompt(topic, c.age_group as z.infer<typeof AgeGroup>, PER_CATEGORY, existing),
            );
            const seen = new Set(existing);
            const rows = questions
              .filter((q) => !seen.has(q.question_text_am) && (seen.add(q.question_text_am), true))
              .map((q) => ({
                category_id: c.id,
                question_text_am: q.question_text_am,
                question_text_en: q.question_text_en,
                options_am: q.options_am,
                options_en: q.options_en,
                correct_option: q.correct_option,
                bible_reference: q.bible_reference,
                explanation_am: q.explanation_am,
                explanation_en: q.explanation_en,
                difficulty: q.difficulty ?? 2,
                source: "ai_generated" as const,
                status: "approved" as const,
              }));
            if (rows.length === 0) continue;
            const { error: insErr } = await supabaseAdmin
              .from("questions")
              .upsert(rows, { onConflict: "category_id,question_text_am", ignoreDuplicates: true });
            if (insErr) throw insErr;
            totalInserted += rows.length;
          } catch (e) {
            failed.push(`${c.name_am}: ${(e as Error).message}`);
          }
        }

        return new Response(
          JSON.stringify({ inserted: totalInserted, categories: cats.length, failed }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
