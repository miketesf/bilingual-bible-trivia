// One-time nickname & avatar picker for freshly signed-in players.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePlayer, refreshPlayer } from "@/lib/player";
import { LanguageToggle } from "@/components/LanguageToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { useLang } from "@/lib/i18n";
import { ArrowLeft, Sparkles } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/setup")({
  head: () => ({ meta: [{ title: "Choose your nickname — ቃሉ Games" }, { name: "robots", content: "noindex" }] }),
  component: SetupPage,
});

const AVATAR_CHOICES = [
  "🦁", "🕊️", "🐑", "🐟", "🦉", "🐘",
  "👑", "📖", "✝️", "🕯️", "🌟", "🌈",
  "🍇", "🌿", "🔥", "⛵", "🎺", "🛡️",
];

function SetupPage() {
  const { player, loading } = usePlayer();
  const { t, lang } = useLang();
  const navigate = useNavigate();

  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState("🦁");
  const [useGoogleAvatar, setUseGoogleAvatar] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (player) {
      setNickname(player.nickname ?? "");
      if (player.avatar) setAvatar(player.avatar);
      setUseGoogleAvatar(!!player.avatar_url);
    }
  }, [player]);

  if (loading) return <main className="min-h-screen grid place-items-center">{t("loading")}</main>;
  if (!player) {
    return (
      <main className="min-h-screen grid place-items-center p-4">
        <div className="w-full max-w-sm bg-card border-2 border-border rounded-3xl p-6 shadow-playful text-center">
          <p className="mb-4">{t("signInFirst")}</p>
          <GoogleSignInButton redirectTo="/setup" />
        </div>
      </main>
    );
  }

  const trimmed = nickname.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 20;

  async function save() {
    if (!valid || !player) return;
    setBusy(true);
    const { error } = await supabase
      .from("players")
      .update({
        nickname: trimmed,
        avatar,
        avatar_url: useGoogleAvatar ? player.avatar_url : null,
        nickname_customized: true,
      })
      .eq("id", player.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshPlayer();
    toast.success(lang === "en" ? "Saved!" : "ተቀምጧል!");
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") || "/play";
    navigate({ to: next });
  }

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("home")}
        </Link>
        <LanguageToggle />
      </header>

      <section className="max-w-xl mx-auto px-4">
        <div className="text-center mb-6">
          <div className="text-6xl mb-2">✨</div>
          <h1 className="text-3xl font-bold">{lang === "en" ? "Pick your nickname" : "ስም ምረጥ"}</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {lang === "en"
              ? "This is how other players see you — your email stays private."
              : "ሌሎች ተጫዋቾች ይህን ብቻ ያዩታል — ኢሜልህ ግላዊ ነው።"}
          </p>
        </div>

        <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful space-y-6">
          <div>
            <label className="block text-sm font-semibold mb-2">
              {lang === "en" ? "Nickname" : "ስም"}
            </label>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value.slice(0, 20))}
              placeholder={lang === "en" ? "e.g. LionOfJudah" : "ለምሳሌ የይሁዳ አንበሳ"}
              className="w-full rounded-2xl border-2 border-input bg-background p-3 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="text-xs text-muted-foreground mt-1">
              {trimmed.length}/20 · {lang === "en" ? "2–20 characters" : "2-20 ፊደላት"}
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold mb-2">{lang === "en" ? "Choose an avatar" : "ምስል ምረጥ"}</div>
            {player.avatar_url && (
              <button
                onClick={() => setUseGoogleAvatar(true)}
                className={`flex items-center gap-3 w-full rounded-2xl border-2 p-3 mb-3 text-left ${useGoogleAvatar ? "border-primary bg-primary/10" : "border-border"}`}
              >
                <img src={player.avatar_url} alt="" className="size-10 rounded-full" referrerPolicy="no-referrer" />
                <span className="font-semibold">{lang === "en" ? "Use my Google photo" : "የ Google ፎቶ ተጠቀም"}</span>
              </button>
            )}
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_CHOICES.map((a) => (
                <button
                  key={a}
                  onClick={() => { setAvatar(a); setUseGoogleAvatar(false); }}
                  className={`aspect-square text-3xl rounded-2xl border-2 flex items-center justify-center active:scale-95 transition ${!useGoogleAvatar && avatar === a ? "border-primary bg-primary/10" : "border-border bg-background"}`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={save}
            disabled={!valid || busy}
            className="btn-playful bg-primary text-primary-foreground w-full active:btn-playful-press disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <Sparkles className="size-5" />
            {busy ? "..." : lang === "en" ? "Save and play" : "አስቀምጠህ ጫወት"}
          </button>
        </div>
      </section>
    </main>
  );
}
