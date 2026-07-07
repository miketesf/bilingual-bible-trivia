import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  useNavigate,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { refreshPlayer, usePlayer } from "@/lib/player";
import { BiblicalBackground } from "@/components/BiblicalBackground";

const ADMIN_EMAIL = "micahtesf@gmail.com";

/**
 * SetupGate: once a user is signed in but has not yet picked a custom
 * nickname/avatar, always send them to /setup — no matter which page they
 * landed on. Prevents "logged in but /setup never shows" flows.
 */
function SetupGate() {
  const { player, loading } = usePlayer();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || !player) return;
    if (player.nickname_customized) return;
    if ((player.email ?? "").toLowerCase() === ADMIN_EMAIL) return;
    if (pathname === "/setup" || pathname === "/auth") return;
    navigate({ to: "/setup", search: { next: pathname } as never });
  }, [player, loading, pathname, navigate]);
  return null;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="text-7xl mb-4">📖</div>
        <h1 className="text-4xl font-bold">አልተገኘም / Not found</h1>
        <p className="mt-2 text-muted-foreground">ይህ ገጽ የለም። / This page does not exist.</p>
        <Link to="/" className="btn-playful bg-primary text-primary-foreground mt-6">
          ወደ መነሻ / Home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="text-6xl mb-4">😟</div>
        <h1 className="text-2xl font-bold">ችግር ተከስቷል / Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">እባክዎ እንደገና ይሞክሩ። / Please try again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="btn-playful bg-primary text-primary-foreground"
          >Retry</button>
          <a href="/" className="btn-playful bg-secondary text-secondary-foreground">Home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1" },
      { title: "ቃሉ Games | The Word Game — Bible quiz in Amharic & English" },
      { name: "description", content: "ቃሉ Games / The Word Game — a bilingual Bible quiz for kids, teens and adults. Play solo or live with friends." },
      { name: "theme-color", content: "#f3b04a" },
      { property: "og:title", content: "ቃሉ Games | The Word Game" },
      { name: "twitter:title", content: "ቃሉ Games | The Word Game" },
      { property: "og:description", content: "Bilingual Bible quiz game for every age — play solo or live with friends." },
      { name: "twitter:description", content: "Bilingual Bible quiz game for every age — play solo or live with friends." },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@400;500;600;700;800&family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="am">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event === "SIGNED_IN" || event === "USER_UPDATED") refreshPlayer();
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <BiblicalBackground />
          <SetupGate />
          <Outlet />
          <Toaster richColors position="top-center" />
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
