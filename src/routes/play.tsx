import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePlayer, guestAddScore } from "@/lib/player";
import { PlayerBadge } from "@/components/quiz/PlayerBadge";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { GuestSignInButton } from "@/components/GuestSignInButton";
import { QuestionCard, type QuizQuestion } from "@/components/quiz/QuestionCard";
import { pickText, useLang } from "@/lib/i18n";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/play")({
  head: () => ({
    meta: [
      { title: "Solo — ቃሉ Games | The Word Game" },
      { name: "description", content: "10 timed Bible questions in Amharic or English." },
    ],
  }),
  component: PlayPage,
});

type AgeGroup = "5-7" | "8-10" | "11-13" | "18+";
interface Category {
  id: string; name_am: string; name_en: string | null; icon: string; age_group: AgeGroup;
}

const AGE_GROUPS: AgeGroup[] = ["5-7", "8-10", "11-13", "18+"];
const DURATION_CHOICES = [5, 10, 15, 20, 25] as const;
type Duration = typeof DURATION_CHOICES[number];

function PlayPage() {
  const { player } = usePlayer();
  const { t, lang } = useLang();
  const [age, setAge] = useState<AgeGroup | null>(null);
  const [duration, setDuration] = useState<Duration>(15);
  const [category, setCategory] = useState<Category | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loadingQ, setLoadingQ] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_categories").select("id,name_am,name_en,icon,age_group").order("sort_order");
      if (error) throw error;
      return data as Category[];
    },
  });

  const filteredCats = useMemo(
    () => (categories ?? []).filter((c) => age === null || c.age_group === age),
    [categories, age],
  );

  async function startCategory(cat: Category) {
    setLoadingQ(true);
    const { data, error } = await supabase
      .from("questions")
      .select("id,question_text_am,question_text_en,options_am,options_en,correct_option,bible_reference,explanation_am,explanation_en")
      .eq("category_id", cat.id)
      .eq("status", "approved");
    setLoadingQ(false);
    if (error || !data || data.length === 0) {
      toast.error(t("noQuestions"));
      return;
    }
    const shuffled = [...data].sort(() => Math.random() - 0.5).slice(0, 10);
    setQuestions(shuffled as QuizQuestion[]);
    setCategory(cat);
    setIdx(0);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
  }

  async function finishGame(finalScore: number, finalCorrect: number) {
    setFinished(true);
    if (!player) return;
    if (player.isGuest) {
      guestAddScore(finalScore, finalCorrect, questions?.length ?? 10);
      return;
    }
    const badges = new Set<string>(player.badges ?? []);
    if (finalCorrect === 10) badges.add("Perfect Star");
    if (finalCorrect >= 7 && category?.name_am === "ብሉይ ኪዳን") badges.add("Old Testament Star");
    if (finalCorrect >= 7 && category?.name_am === "ሐዲስ ኪዳን") badges.add("New Testament Star");
    // Atomic streak + score update via Postgres helper (uses auth.uid() server-side)
    await supabase.rpc("record_daily_play", { _score: finalScore });
    if (badges.size !== (player.badges ?? []).length) {
      await supabase.from("players").update({ badges: Array.from(badges) }).eq("id", player.id);
    }
  }

  if (!player) {
    return (
      <main className="min-h-screen flex flex-col">
        <header className="flex items-center justify-between px-4 sm:px-8 py-4">
          <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-5" /> {t("home")}
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </header>
        <section className="flex-1 grid place-items-center px-4">
          <div className="w-full max-w-sm bg-card/80 backdrop-blur border-2 border-border rounded-3xl p-6 shadow-playful text-center space-y-3">
            <div className="text-5xl mb-2">🦁📖</div>
            <p className="mb-2">{t("signInFirst")}</p>
            <GoogleSignInButton redirectTo="/play" />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="flex-1 h-px bg-border" />
              {lang === "en" ? "or" : "ወይም"}
              <div className="flex-1 h-px bg-border" />
            </div>
            <GuestSignInButton redirectTo="/play" />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 gap-2">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("home")}
        </Link>
        <div className="flex items-center gap-2">
          <PlayerBadge />
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </header>

      <section className="px-4 sm:px-6 max-w-4xl mx-auto">
        {!category ? (
          <>
            <h1 className="text-3xl sm:text-4xl font-bold text-center mt-4 mb-1">{t("pickAge")}</h1>
            <p className="text-center text-muted-foreground mb-6">{t("soloSub")}</p>
            <div className="flex flex-wrap justify-center gap-2 mb-8">
              {AGE_GROUPS.map((a) => (
                <button
                  key={a}
                  onClick={() => setAge(a)}
                  className={`px-4 py-2 rounded-full font-bold text-sm border-2 ${age === a ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground"}`}
                >
                  {a === "18+" ? (lang === "en" ? "Adults 18+" : "አዋቂ 18+") : `${a} ${t("yearsOld")}`}
                </button>
              ))}
              {age && <button onClick={() => setAge(null)} className="px-3 py-2 rounded-full text-xs text-muted-foreground underline">{t("back")}</button>}
            </div>

            <div className="mb-6">
              <div className="text-center text-sm font-semibold text-muted-foreground mb-2">
                ⏱ {lang === "en" ? "Time per question" : "የጥያቄ ጊዜ"}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {DURATION_CHOICES.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    className={`px-4 py-2 rounded-full font-bold text-sm border-2 transition ${duration === d ? "bg-secondary text-secondary-foreground border-secondary scale-105" : "bg-card border-border text-foreground"}`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            <h2 className="text-xl font-bold text-center mb-3">{t("pickCategory")}</h2>
            {loadingQ && <p className="text-center">{t("loading")}</p>}
            {filteredCats.length === 0 && <p className="text-center text-muted-foreground">{t("noQuestions")}</p>}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
              {filteredCats.map((c) => {
                const name = pickText(lang, c.name_am, c.name_en);
                return (
                  <button
                    key={c.id}
                    onClick={() => startCategory(c)}
                    className="bg-card border-2 border-border rounded-3xl p-5 text-center shadow-playful-sm active:btn-playful-press transition-transform"
                  >
                    <div className="text-5xl mb-2">{c.icon}</div>
                    <div className={`font-bold text-lg ${lang === "am" || name.fallback ? "font-body-am" : ""}`}>{name.text}</div>
                    <div className="text-sm text-muted-foreground">{c.age_group === "18+" ? "18+" : `${c.age_group} ${t("yearsOld")}`}</div>
                  </button>
                );
              })}
            </div>
          </>
        ) : finished ? (
          <EndScreen
            score={score} correct={correctCount} total={questions?.length ?? 10}
            onAgain={() => { setCategory(null); setQuestions(null); }}
          />
        ) : questions ? (
          <QuestionCard
            key={idx}
            question={questions[idx]}
            questionNumber={idx + 1}
            totalQuestions={questions.length}
            durationSec={duration}
            onAnswered={(r) => {
              const newScore = score + r.points;
              const newCorrect = correctCount + (r.correct ? 1 : 0);
              setScore(newScore);
              setCorrectCount(newCorrect);
              setTimeout(() => {
                if (idx + 1 >= questions.length) finishGame(newScore, newCorrect);
                else setIdx(idx + 1);
              }, 2200);
            }}
          />
        ) : null}
      </section>
    </main>
  );
}

function EndScreen({ score, correct, total, onAgain }: {
  score: number; correct: number; total: number; onAgain: () => void;
}) {
  const { t } = useLang();
  const accuracy = Math.round((correct / total) * 100);
  const stars = correct >= 9 ? 3 : correct >= 6 ? 2 : correct >= 3 ? 1 : 0;
  return (
    <div className="max-w-md mx-auto text-center mt-8 animate-pop-in">
      <div className="text-7xl mb-3">🎉</div>
      <h1 className="text-4xl font-bold mb-6">{t("finished")}</h1>
      <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful mb-6">
        <div className="text-6xl mb-3">{"⭐".repeat(stars)}{"☆".repeat(3 - stars)}</div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div><div className="text-2xl font-bold text-primary">{score}</div><div className="text-xs text-muted-foreground">{t("score")}</div></div>
          <div><div className="text-2xl font-bold text-success">{correct}/{total}</div><div className="text-xs text-muted-foreground">{t("correct")}</div></div>
          <div><div className="text-2xl font-bold text-secondary">{accuracy}%</div><div className="text-xs text-muted-foreground">{t("accuracy")}</div></div>
        </div>
      </div>
      <div className="flex gap-3 justify-center">
        <button onClick={onAgain} className="btn-playful bg-primary text-primary-foreground active:btn-playful-press">{t("again")}</button>
        <Link to="/" className="btn-playful bg-secondary text-secondary-foreground active:btn-playful-press">{t("home")}</Link>
      </div>
    </div>
  );
}
