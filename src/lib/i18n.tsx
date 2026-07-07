import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "am" | "en";
const KEY = "preferredLang";

type Dict = Record<string, { am: string; en: string }>;

export const T: Dict = {
  appName:            { am: "ቃሉ Games", en: "The Word Game" },
  appNameCombo:       { am: "ቃሉ Games | The Word Game", en: "ቃሉ Games | The Word Game" },
  tagline:            { am: "የመጽሐፍ ቅዱስ ጨዋታ ለሁሉም እድሜ", en: "A Bible game for every age" },
  signInGoogle:       { am: "በ Google ግባ", en: "Sign in with Google" },
  signOut:            { am: "ውጣ", en: "Sign out" },
  home:               { am: "መነሻ", en: "Home" },
  play:               { am: "ጫወት", en: "Play" },
  solo:               { am: "ብቻ ጫወት", en: "Solo" },
  soloSub:            { am: "10 ጥያቄዎች በጊዜ የተወሰነ", en: "10 timed questions" },
  multi:              { am: "ከጓደኞች ጋር", en: "With friends" },
  multiSub:           { am: "ክፍል ፍጠር ወይም ተቀላቀል", en: "Host or join a room" },
  profile:            { am: "መገለጫ", en: "Profile" },
  admin:              { am: "አስተዳዳሪ", en: "Admin" },
  pickCategory:       { am: "ምድብ ምረጥ", en: "Pick a category" },
  pickAge:            { am: "ዕድሜ ምረጥ", en: "Pick an age group" },
  loading:            { am: "በመጫን ላይ...", en: "Loading..." },
  noQuestions:        { am: "በዚህ ምድብ ጥያቄዎች የሉም።", en: "No questions in this category yet." },
  finished:           { am: "ጨርሰሃል!", en: "You finished!" },
  again:              { am: "እንደገና ጫወት", en: "Play again" },
  score:              { am: "ነጥብ", en: "Score" },
  correct:            { am: "ትክክል", en: "Correct" },
  accuracy:           { am: "ትክክለኝነት", en: "Accuracy" },
  streak:             { am: "ተከታታይ ቀናት", en: "Day streak" },
  currentStreak:      { am: "አሁን ተከታታይ", en: "Current streak" },
  longestStreak:      { am: "ረጅም ተከታታይ", en: "Longest streak" },
  totalScore:         { am: "አጠቃላይ ነጥብ", en: "Total score" },
  badges:             { am: "ኒሻኖች", en: "Badges" },
  topPlayers:         { am: "ኮከብ ተጫዋቾች", en: "Top players" },
  question:           { am: "ጥያቄ", en: "Question" },
  hostRoom:           { am: "ክፍል ፍጠር", en: "Host room" },
  joinRoom:           { am: "ተቀላቀል", en: "Join" },
  roomCode:           { am: "የክፍል ኮድ", en: "Room code" },
  players:            { am: "ተጫዋቾች", en: "Players" },
  start:              { am: "ጀምር", en: "Start" },
  waiting:            { am: "አስተናጋጅ እስኪጀምር...", en: "Waiting for host..." },
  answered:           { am: "መልስ የሰጡ", en: "Answered" },
  liveBoard:          { am: "የቀጥታ ደረጃ", en: "Live standings" },
  winners:            { am: "አሸናፊዎች!", en: "Winners!" },
  back:               { am: "ተመለስ", en: "Back" },
  ageGroup:           { am: "ዕድሜ", en: "Age" },
  accessDenied:       { am: "መዳረሻ አይፈቀድም", en: "Access denied" },
  signInFirst:        { am: "ለመጫወት በ Google ግባ።", en: "Sign in with Google to play." },
  welcome:            { am: "እንኳን ደህና መጡ", en: "Welcome" },
  email:              { am: "ኢሜል", en: "Email" },
  gamesPlayed:        { am: "የተጫወቷቸው", en: "Games played" },
  yearsOld:           { am: "ዓመት", en: "yrs" },
  adult:              { am: "አዋቂ 18+", en: "Adults 18+" },
};

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: keyof typeof T) => string;
}
const LangCtx = createContext<Ctx>({
  lang: "am",
  setLang: () => {},
  t: (k) => T[k]?.am ?? String(k),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("am");
  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY) as Lang | null;
      if (stored === "am" || stored === "en") setLangState(stored);
    } catch { /* noop */ }
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch { /* noop */ }
  };
  const t = (k: keyof typeof T) => T[k]?.[lang] ?? T[k]?.am ?? String(k);
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export function useLang() { return useContext(LangCtx); }

/** Pick the right language block for a question, with AM fallback. */
export function pickText(lang: Lang, am: string | null | undefined, en: string | null | undefined) {
  if (lang === "en") {
    if (en && en.trim().length > 0) return { text: en, fallback: false };
    return { text: am ?? "", fallback: true };
  }
  return { text: am ?? "", fallback: false };
}
