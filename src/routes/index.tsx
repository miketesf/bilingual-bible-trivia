import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePlayer } from "@/lib/player";
import { PlayerBadge } from "@/components/quiz/PlayerBadge";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { GuestSignInButton } from "@/components/GuestSignInButton";
import { useLang } from "@/lib/i18n";
import { Users, Trophy, Settings, User } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ቃሉ Games | The Word Game" },
      { name: "description", content: "Bilingual Bible quiz for every age — play solo or live with friends." },
    ],
  }),
  component: Home,
});

function Home() {
  const { player, loading } = usePlayer();
  const { t, lang } = useLang();

  const { data: topPlayers } = useQuery({
    queryKey: ["leaderboard-top"],
    queryFn: async () => {
      // Safe leaderboard RPC — never exposes email or Google avatar URLs.
      const { data } = await supabase.rpc("get_leaderboard", { _limit: 5 });
      return (data ?? []) as Array<{
        nickname: string; avatar: string; total_score: number; longest_streak: number;
      }>;
    },
  });

  return (
    <main className="min-h-screen">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-3xl">📖</span>
          <span className="font-display font-bold text-sm sm:text-lg truncate">ቃሉ Games <span className="text-muted-foreground font-normal">|</span> The Word Game</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {player && <PlayerBadge />}
          <ThemeToggle />
          <LanguageToggle />
          <Link to="/auth" className="text-muted-foreground hover:text-foreground p-2" title={t("admin")}>
            <Settings className="size-5" />
          </Link>
        </div>
      </header>

      <section className="px-4 sm:px-8 max-w-4xl mx-auto pt-2 pb-12">
        {loading ? null : !player ? (
          <div className="flex flex-col items-center pt-6">
            <div className="text-7xl mb-3">🦁📖🕊️</div>
            <h1 className="text-4xl sm:text-5xl font-bold text-center mb-2 gradient-text">
              {lang === "en" ? "Welcome to The Word Game" : "እንኳን ወደ ቃሉ Games መጡ!"}
            </h1>
            <p className="text-lg text-muted-foreground text-center mb-8">{t("tagline")}</p>
            <div className="w-full max-w-sm bg-card/80 backdrop-blur border-2 border-border rounded-3xl p-6 shadow-playful space-y-3">
              <p className="text-center mb-1">{t("signInFirst")}</p>
              <GoogleSignInButton redirectTo="/" />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="flex-1 h-px bg-border" />
                {lang === "en" ? "or" : "ወይም"}
                <div className="flex-1 h-px bg-border" />
              </div>
              <GuestSignInButton redirectTo="/play" />
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-8 pt-4">
              <div className="text-6xl mb-2">{player.avatar || "✨📖✨"}</div>
              <h1 className="text-4xl sm:text-5xl font-bold mb-2 gradient-text">
                {lang === "en" ? `Hi, ${player.nickname}!` : `ሰላም ${player.nickname}!`}
              </h1>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-2 text-sm">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary font-bold px-3 py-1">
                  🔥 {player.current_streak} {lang === "en" ? "day streak" : "ቀናት ተከታታይ"}
                </span>
                {!player.isGuest ? (
                  <Link to="/profile" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground underline">
                    <User className="size-4" /> {t("profile")}
                  </Link>
                ) : (
                  <Link to="/auth" className="inline-flex items-center gap-1 rounded-full bg-primary/20 text-primary font-semibold px-3 py-1 hover:bg-primary/30">
                    ✨ {lang === "en" ? "Sign in to save scores" : "ነጥብ ለማስቀመጥ ግባ"}
                  </Link>
                )}
                {!player.isGuest && !player.nickname_customized && (
                  <Link to="/setup" className="inline-flex items-center gap-1 rounded-full bg-secondary/20 text-secondary-foreground px-3 py-1 font-semibold">
                    ✨ {lang === "en" ? "Pick nickname & avatar" : "ስም እና ምስል ምረጥ"}
                  </Link>
                )}
              </div>
              {player.isGuest && (
                <div className="mt-3 mx-auto max-w-md rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-2 text-xs text-muted-foreground">
                  ⚠️ {lang === "en"
                    ? "Guest mode — scores, streaks & badges are not saved."
                    : "የእንግዳ ሁነታ — ነጥብ፣ ተከታታይ እና ኒሻን አይቀመጡም።"}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <Link to="/play" className="gradient-primary text-primary-foreground rounded-3xl p-6 sm:p-8 shadow-playful active:btn-playful-press hover:scale-[1.02] transition-transform">
                <Trophy className="size-12 mb-3" />
                <h2 className="text-2xl font-bold mb-1">{t("solo")}</h2>
                <p className="opacity-90">{t("soloSub")}</p>
              </Link>
              <Link to="/multiplayer" className="gradient-secondary text-secondary-foreground rounded-3xl p-6 sm:p-8 shadow-playful active:btn-playful-press hover:scale-[1.02] transition-transform">
                <Users className="size-12 mb-3" />
                <h2 className="text-2xl font-bold mb-1">{t("multi")}</h2>
                <p className="opacity-90">{player.isGuest ? (lang === "en" ? "Sign in required" : "መግቢያ ያስፈልጋል") : t("multiSub")}</p>
              </Link>
            </div>


            {topPlayers && topPlayers.length > 0 && (
              <div className="mt-10">
                <h3 className="font-display text-xl font-bold mb-3">🏆 {t("topPlayers")}</h3>
                <ol className="bg-card rounded-2xl border-2 border-border divide-y">
                  {topPlayers.map((p, i) => (
                    <li key={i} className="flex items-center gap-3 px-4 py-3">
                      <span className="font-bold text-muted-foreground w-6">{i + 1}.</span>
                      <span className="text-2xl">{p.avatar}</span>
                      <span className="font-semibold flex-1 truncate">{p.nickname}</span>
                      {p.longest_streak > 0 && <span className="text-xs text-muted-foreground">🔥 {p.longest_streak}</span>}
                      <span className="font-bold text-primary">{p.total_score}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </>
        )}
      </section>
      <footer className="text-center text-[11px] font-light text-muted-foreground/70 py-2">
        Developed by Mikiyas Tesfaye
      </footer>
    </main>
  );
}
