import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Volume2 } from "lucide-react";
import { pickText, useLang } from "@/lib/i18n";

export interface QuizQuestion {
  id: string;
  question_text_am: string;
  question_text_en: string | null;
  options_am: string[];
  options_en: string[] | null;
  correct_option: number;
  bible_reference: string | null;
  explanation_am: string | null;
  explanation_en: string | null;
}

interface Props {
  question: QuizQuestion;
  questionNumber: number;
  totalQuestions: number;
  durationSec: number;
  onAnswered: (result: { selected: number; correct: boolean; timeMs: number; points: number }) => void;
  onTimeout?: () => void;
  disabled?: boolean;
}

export function computePoints(correct: boolean, timeMs: number, durationSec: number) {
  if (!correct) return 0;
  const elapsedRatio = Math.min(1, timeMs / (durationSec * 1000));
  return Math.round(500 + 500 * (1 - elapsedRatio));
}

const OPTION_COLORS = [
  "bg-[oklch(0.74_0.18_25)] text-white",
  "bg-[oklch(0.72_0.17_65)] text-white",
  "bg-[oklch(0.78_0.12_230)] text-white",
  "bg-[oklch(0.7_0.17_145)] text-white",
];
const OPTION_SHAPES = ["▲", "■", "●", "◆"];

function playTone(frequency: number, durationMs: number, type: OscillatorType = "sine") {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch { /* noop */ }
}

export function QuestionCard({
  question, questionNumber, totalQuestions, durationSec, onAnswered, onTimeout, disabled,
}: Props) {
  const { lang, t } = useLang();
  const [selected, setSelected] = useState<number | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const qBlock = pickText(lang, question.question_text_am, question.question_text_en);
  const optionsSource = lang === "en"
    ? (question.options_en && question.options_en.length === 4 ? question.options_en : question.options_am)
    : question.options_am;
  const optionsFallback = lang === "en" && (!question.options_en || question.options_en.length !== 4);
  const expBlock = pickText(lang, question.explanation_am, question.explanation_en);
  const amClass = lang === "am" ? "font-body-am" : "";

  useEffect(() => {
    if (revealed) return;
    const timer = setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSec(sec);
      if (sec >= durationSec && selected === null) {
        setRevealed(true);
        playTone(220, 350, "sawtooth");
        onTimeout?.();
        onAnswered({ selected: -1, correct: false, timeMs: durationSec * 1000, points: 0 });
        clearInterval(timer);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [durationSec, onAnswered, onTimeout, revealed, selected, startedAt]);

  const remaining = Math.max(0, durationSec - elapsedSec);
  const progress = (remaining / durationSec) * 100;

  function pick(i: number) {
    if (selected !== null || revealed || disabled) return;
    const timeMs = Date.now() - startedAt;
    const correct = i === question.correct_option;
    setSelected(i);
    setRevealed(true);
    if (correct) {
      playTone(660, 120, "sine");
      setTimeout(() => playTone(880, 180, "sine"), 130);
    } else {
      playTone(180, 250, "square");
    }
    onAnswered({ selected: i, correct, timeMs, points: computePoints(correct, timeMs, durationSec) });
  }

  function speak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(qBlock.text);
    u.lang = lang === "en" ? "en-US" : "am-ET";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  const flashClass = useMemo(() => {
    if (!revealed) return "";
    if (selected !== null && selected === question.correct_option) return "animate-flash-correct";
    if (selected !== null) return "animate-flash-wrong";
    return "";
  }, [revealed, selected, question.correct_option]);

  return (
    <div className={cn("max-w-3xl mx-auto w-full", flashClass)}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-sm font-semibold text-muted-foreground">
          {t("question")} {questionNumber} / {totalQuestions}
        </span>
        <span className={cn("text-lg font-bold tabular-nums", remaining <= 3 ? "text-destructive animate-wiggle" : "text-foreground")}>
          ⏱ {remaining}
        </span>
      </div>

      <div className="h-2 w-full bg-muted rounded-full overflow-hidden mb-5">
        <div className="h-full bg-primary transition-[width] duration-200 ease-linear" style={{ width: `${progress}%` }} />
      </div>

      <div className="bg-card rounded-3xl border-2 border-border p-6 sm:p-8 shadow-playful mb-6">
        <div className="flex gap-3 items-start">
          <h2 className={cn("text-2xl sm:text-3xl font-bold leading-snug flex-1", amClass)}>
            {qBlock.text}
            {qBlock.fallback && <span className="ml-2 text-xs font-normal text-muted-foreground align-middle">(አማ)</span>}
          </h2>
          <button
            onClick={speak}
            aria-label={lang === "en" ? "Listen to question" : "ጥያቄውን አዳምጥ"}
            className="shrink-0 size-12 grid place-items-center rounded-2xl bg-secondary text-secondary-foreground shadow-playful-sm active:btn-playful-press"
          >
            <Volume2 className="size-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {optionsSource.map((opt, i) => {
          const isPicked = selected === i;
          const isCorrect = revealed && i === question.correct_option;
          const isWrongPick = revealed && isPicked && !isCorrect;
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={selected !== null || revealed || disabled}
              className={cn(
                "btn-playful min-h-[88px] text-left text-xl font-semibold transition-all",
                OPTION_COLORS[i],
                "active:btn-playful-press",
                revealed && !isCorrect && !isPicked && "opacity-40",
                isCorrect && "ring-4 ring-success ring-offset-2 ring-offset-background animate-pop-in",
                isWrongPick && "ring-4 ring-destructive ring-offset-2 ring-offset-background",
                optionsFallback || lang === "am" ? "" : "",
              )}
            >
              <span className="text-2xl mr-2 opacity-80">{OPTION_SHAPES[i]}</span>
              <span className="flex-1">{opt}</span>
              {isCorrect && <span className="ml-2 text-3xl">✅</span>}
              {isWrongPick && <span className="ml-2 text-3xl">❌</span>}
            </button>
          );
        })}
      </div>

      {revealed && (question.bible_reference || expBlock.text) && (
        <div className="mt-6 rounded-2xl bg-secondary/15 border border-secondary/40 p-4 animate-pop-in">
          {question.bible_reference && (
            <div className="text-sm font-bold text-secondary-foreground">📖 {question.bible_reference}</div>
          )}
          {expBlock.text && (
            <div className={cn("mt-1 text-base", lang === "am" ? "font-body-am" : "")}>
              {expBlock.text}
              {expBlock.fallback && <span className="ml-2 text-xs font-normal text-muted-foreground">(አማ)</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
