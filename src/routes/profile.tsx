import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { usePlayer } from "@/lib/player";
import { LanguageToggle } from "@/components/LanguageToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { useLang } from "@/lib/i18n";
import { ArrowLeft, LogOut } from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profile — ቃሉ Games | The Word Game" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { player, loading, signOut } = usePlayer();
  const { t, lang } = useLang();
  const navigate = useNavigate();

  if (loading) return <main className="min-h-screen grid place-items-center">{t("loading")}</main>;
  if (!player) {
    return (
      <main className="min-h-screen flex flex-col">
        <header className="px-4 sm:px-8 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-5" /> {t("home")}
          </Link>
          <LanguageToggle />
        </header>
        <section className="flex-1 grid place-items-center px-4">
          <div className="w-full max-w-sm bg-card border-2 border-border rounded-3xl p-6 shadow-playful text-center">
            <p className="mb-4">{t("signInFirst")}</p>
            <GoogleSignInButton redirectTo="/profile" />
          </div>
        </section>
      </main>
    );
  }

  async function doSignOut() { await signOut(); navigate({ to: "/" }); }

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 gap-2">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("home")}
        </Link>
        <LanguageToggle />
      </header>

      <section className="max-w-2xl mx-auto px-4">
        <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful text-center mb-6">
          {player.avatar_url ? (
            <img src={player.avatar_url} alt="" className="size-24 rounded-full mx-auto mb-3 border-4 border-primary" referrerPolicy="no-referrer" />
          ) : (
            <div className="text-7xl mb-2">{player.avatar}</div>
          )}
          <h1 className="text-2xl font-bold">{player.nickname}</h1>
          <Link to="/setup" className="text-sm text-primary hover:underline mt-1 inline-block">
            {lang === "en" ? "Change nickname / avatar" : "ስም / ምስል ቀይር"}
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <Stat label={`🔥 ${t("currentStreak")}`} value={player.current_streak} />
          <Stat label={`🏅 ${t("longestStreak")}`} value={player.longest_streak} />
          <Stat label={t("totalScore")} value={player.total_score} />
          <Stat label={t("badges")} value={player.badges.length} />
        </div>

        {player.badges.length > 0 && (
          <div className="bg-card rounded-2xl border-2 border-border p-5 mb-6">
            <h2 className="font-bold mb-3">{t("badges")}</h2>
            <ul className="flex flex-wrap gap-2">
              {player.badges.map((b) => (
                <li key={b} className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary font-semibold px-3 py-1 text-sm">
                  🏆 {b}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button onClick={doSignOut} className="btn-playful bg-destructive text-destructive-foreground w-full active:btn-playful-press flex items-center justify-center gap-2">
          <LogOut className="size-4" /> {t("signOut")} {lang === "en" ? "" : ""}
        </button>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-card rounded-2xl border-2 border-border p-4 text-center">
      <div className="text-2xl font-bold text-primary">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>
  );
}
