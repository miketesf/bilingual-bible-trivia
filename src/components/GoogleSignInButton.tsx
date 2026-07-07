import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLang } from "@/lib/i18n";
import { toast } from "sonner";

export function GoogleSignInButton({ redirectTo, className = "" }: { redirectTo?: string; className?: string }) {
  const { t, lang } = useLang();
  const [busy, setBusy] = useState(false);
  async function signIn() {
    setBusy(true);
    try {
      // Always land on /auth after OAuth so the router can send brand-new users
      // to /setup (nickname & avatar picker) before the actual page.
      const next = redirectTo && redirectTo !== "/auth" ? `?next=${encodeURIComponent(redirectTo)}` : "";
      // Uses Supabase's built-in Google OAuth provider directly — configure your own
      // Google Cloud OAuth client and enable it under Authentication > Providers > Google
      // in your Supabase project dashboard.
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth" + next },
      });
      if (error) throw error;
      // Supabase redirects the browser to Google immediately — the /auth route's
      // onAuthStateChange listener picks up the SIGNED_IN event on the way back.
    } catch (e) {
      toast.error((e as Error).message ?? (lang === "en" ? "Sign-in failed" : "መግቢያ አልተሳካም"));
      setBusy(false);
    }
  }
  return (
    <button
      onClick={signIn}
      disabled={busy}
      className={"btn-playful bg-primary text-primary-foreground w-full active:btn-playful-press disabled:opacity-60 flex items-center justify-center gap-2 " + className}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <path fill="#fff" d="M21.35 11.1H12v3.2h5.35c-.23 1.4-1.7 4.1-5.35 4.1-3.22 0-5.85-2.66-5.85-5.9s2.63-5.9 5.85-5.9c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.75 3.9 14.6 3 12 3 6.98 3 3 6.98 3 12s3.98 9 9 9c5.2 0 8.63-3.65 8.63-8.78 0-.6-.07-1.05-.28-1.12z"/>
      </svg>
      {busy ? "..." : t("signInGoogle")}
    </button>
  );
}
