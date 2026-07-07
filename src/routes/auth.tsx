import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { GuestSignInButton } from "@/components/GuestSignInButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLang } from "@/lib/i18n";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

const ADMIN_EMAIL = "micahtesf@gmail.com";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — ቃሉ Games | The Word Game" },
      { name: "description", content: "Sign in with Google to play." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { t, lang } = useLang();

  async function routeAfterLogin(email: string | null, uid: string) {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") || "/play";
    if ((email ?? "").toLowerCase() === ADMIN_EMAIL) {
      navigate({ to: "/admin" });
      return;
    }
    // Brand-new players (no custom nickname yet) always land on /setup first.
    const { data: p } = await supabase
      .from("players").select("nickname_customized").eq("id", uid).maybeSingle();
    if (!p || !p.nickname_customized) {
      navigate({ to: "/setup", search: { next } as never });
    } else {
      navigate({ to: next });
    }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (!user) return;
      routeAfterLogin(user.email ?? null, user.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        toast.success(lang === "en" ? "Signed in!" : "ገብተሃል!");
        routeAfterLogin(session.user.email ?? null, session.user.id);
      }
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, lang]);

  return (
    <main className="min-h-screen flex flex-col">
      <header className="px-4 sm:px-8 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("home")}
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </header>
      <section className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-card/85 backdrop-blur rounded-3xl border-2 border-border p-8 shadow-playful text-center space-y-4">
          <div className="text-5xl mb-1">📖</div>
          <h1 className="text-2xl font-bold gradient-text">ቃሉ Games | The Word Game</h1>
          <p className="text-muted-foreground text-sm">{t("signInFirst")}</p>
          <GoogleSignInButton redirectTo="/auth" />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="flex-1 h-px bg-border" />
            {lang === "en" ? "or continue without an account" : "ወይም ያለ መለያ ግባ"}
            <div className="flex-1 h-px bg-border" />
          </div>
          <GuestSignInButton redirectTo="/play" />
        </div>
      </section>
      <footer className="text-center text-[11px] font-light text-muted-foreground/70 py-2">
        Developed by Mikiyas Tesfaye
      </footer>
    </main>
  );
}
