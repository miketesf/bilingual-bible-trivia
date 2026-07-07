// Server functions for AI question generation + admin operations.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { generateText } from "ai";

const ADMIN_EMAIL = "micahtesf@gmail.com";

function assertAdmin(claims: Record<string, unknown>) {
  const email = String(claims.email ?? "").toLowerCase();
  if (email !== ADMIN_EMAIL) throw new Error("Forbidden: admin only");
}

const AgeGroup = z.enum(["5-7", "8-10", "11-13", "18+"]);

const GenerateInput = z.object({
  categoryId: z.string().uuid(),
  count: z.number().int().min(1).max(15),
  topicHint: z.string().min(1).max(160),
  ageGroup: AgeGroup,
  autoApprove: z.boolean().optional(),
});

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
const QuestionsSchema = z.object({ questions: z.array(QuestionSchema).min(1).max(15) });

function buildPrompt(opts: {
  count: number; topic: string; ageGroup: z.infer<typeof AgeGroup>;
  existing?: string[];
}) {
  const ageInstruction = opts.ageGroup === "18+"
    ? "Target audience: ADULTS (18+). Ask theologically DEEPER questions — doctrine, historical context, cross-references, nuanced answer choices. Use precise chapter and verse ranges (e.g. 'Romans 5:12-21')."
    : `Target age group: ${opts.ageGroup} years old — vocabulary, story pacing, and difficulty must match this age. Doctrinally safe, age-appropriate, no scary content for the youngest ages.`;

  const topicLower = opts.topic.toLowerCase();
  const isProphets = /prophet|ነቢ/.test(topicLower);
  const diversityHint = isProphets
    ? "DIVERSITY: Cover a WIDE range of prophets across both Old and New Testaments — e.g. Moses, Samuel, Elijah, Elisha, Isaiah, Jeremiah, Ezekiel, Daniel, Hosea, Joel, Amos, Obadiah, Jonah, Micah, Nahum, Habakkuk, Zephaniah, Haggai, Zechariah, Malachi, Nathan, Deborah, Huldah, John the Baptist, Agabus, Anna. Do NOT concentrate on one or two prophets — spread the questions across different figures and different books."
    : "DIVERSITY: Vary the specific characters, books, chapters and question angles across the batch (facts, quotations, cause-and-effect, chronology). Do NOT repeat the same character or story more than needed.";

  const avoid = (opts.existing && opts.existing.length)
    ? `\n\nDO NOT REPEAT any of these already-existing questions (Amharic text). Produce clearly different ones:\n- ${opts.existing.slice(0, 120).join("\n- ")}`
    : "";

  return `You are a Bible quiz writer producing BILINGUAL (Amharic + English) multiple-choice questions.

Topic / category: "${opts.topic}"
${ageInstruction}

Generate EXACTLY ${opts.count} questions.

ACCURACY (non-negotiable):
- Every fact, name, number and bible_reference MUST be verifiably correct from the canonical Protestant Bible. Never invent verses, numbers, or events.
- If unsure of a specific detail, choose a different, well-attested fact rather than guessing.
- correct_option MUST be objectively correct; distractors must be plausible but clearly wrong to someone who knows the passage.

${diversityHint}

STRICT RULES:
- Provide BOTH languages for every field. Amharic MUST be real Ethiopic script (not transliteration). English MUST be natural, age-appropriate.
- options_am[i] and options_en[i] MUST convey the same meaning at the same index. correct_option is the shared 0-based index (0..3).
- bible_reference: a real Bible reference (English book name is fine, e.g. "Genesis 1:1"). For 18+ use chapter+verse ranges when relevant.
- explanation_am / explanation_en: ONE warm sentence each, matching the age group.
- difficulty: integer 1 (easy) to 5 (hard).${avoid}

Return ONLY valid JSON — no markdown, no commentary — matching:
{"questions":[{"question_text_am":"...","question_text_en":"...","options_am":["a","b","c","d"],"options_en":["a","b","c","d"],"correct_option":0,"bible_reference":"...","explanation_am":"...","explanation_en":"...","difficulty":2}]}`;
}

async function callGemini(prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");
  const { createGeminiProvider } = await import("./gemini-provider.server");
  const gemini = createGeminiProvider(apiKey);
  const { text } = await generateText({
    model: gemini("gemini-3-flash-preview"),
    prompt,
  });
  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("AI did not return JSON");
    parsed = JSON.parse(m[0]);
  }
  return QuestionsSchema.parse(parsed).questions;
}

export const generateAiQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof GenerateInput>) => GenerateInput.parse(input))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims);
    const { data: existingRows } = await context.supabase
      .from("questions")
      .select("question_text_am")
      .eq("category_id", data.categoryId)
      .limit(200);
    const existing = (existingRows ?? []).map((r) => r.question_text_am);
    const questions = await callGemini(buildPrompt({
      count: data.count, topic: data.topicHint, ageGroup: data.ageGroup, existing,
    }));
    const status = data.autoApprove ? ("approved" as const) : ("pending_review" as const);
    const seen = new Set(existing);
    const rows = questions
      .filter((q) => !seen.has(q.question_text_am) && (seen.add(q.question_text_am), true))
      .map((q) => ({
        category_id: data.categoryId,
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
        status,
        created_by: context.userId,
      }));
    if (rows.length === 0) return { inserted: 0 };
    const { error } = await context.supabase
      .from("questions")
      .upsert(rows, { onConflict: "category_id,question_text_am", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { inserted: rows.length };
  });

const UpdateInput = z.object({
  id: z.string().uuid(),
  patch: z.object({
    question_text_am: z.string().optional(),
    question_text_en: z.string().nullable().optional(),
    options_am: z.array(z.string()).length(4).optional(),
    options_en: z.array(z.string()).length(4).nullable().optional(),
    correct_option: z.number().int().min(0).max(3).optional(),
    bible_reference: z.string().nullable().optional(),
    explanation_am: z.string().nullable().optional(),
    explanation_en: z.string().nullable().optional(),
    status: z.enum(["pending_review", "approved", "rejected"]).optional(),
    difficulty: z.number().int().min(1).max(5).optional(),
  }),
});

export const updateQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof UpdateInput>) => UpdateInput.parse(input))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims);
    const { error } = await context.supabase.from("questions").update(data.patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const BulkInput = z.object({
  perCategory: z.number().int().min(1).max(10).default(5),
});

export const bulkGenerateAllCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof BulkInput>) => BulkInput.parse(input))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims);
    const { data: cats, error: catErr } = await context.supabase
      .from("quiz_categories").select("id,name_am,name_en,age_group");
    if (catErr) throw new Error(catErr.message);
    if (!cats || cats.length === 0) return { totalInserted: 0, categories: 0, failed: [] as string[] };

    let totalInserted = 0;
    const failed: string[] = [];
    for (const c of cats) {
      const topic = `${c.name_am}${c.name_en ? " / " + c.name_en : ""}`;
      const ageGroup = (c.age_group as z.infer<typeof AgeGroup>);
      try {
        const { data: existingRows } = await context.supabase
          .from("questions").select("question_text_am").eq("category_id", c.id).limit(200);
        const existing = (existingRows ?? []).map((r) => r.question_text_am);
        const questions = await callGemini(buildPrompt({
          count: data.perCategory, topic, ageGroup, existing,
        }));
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
            created_by: context.userId,
          }));
        if (rows.length === 0) continue;
        const { error } = await context.supabase
          .from("questions")
          .upsert(rows, { onConflict: "category_id,question_text_am", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        totalInserted += rows.length;
      } catch (e) {
        failed.push(`${c.name_am}: ${(e as Error).message}`);
      }
    }
    return { totalInserted, categories: cats.length, failed };
  });
