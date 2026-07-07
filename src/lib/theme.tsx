import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
const KEY = "preferredTheme";

interface Ctx {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
}
const ThemeCtx = createContext<Ctx>({ theme: "light", toggle: () => {}, setTheme: () => {} });

function applyThemeClass(t: Theme) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.toggle("dark", t === "dark");
  html.style.colorScheme = t;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY) as Theme | null;
      const initial: Theme =
        stored === "dark" || stored === "light"
          ? stored
          : window.matchMedia?.("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
      setThemeState(initial);
      applyThemeClass(initial);
    } catch {
      applyThemeClass("light");
    }
  }, []);
  const setTheme = (t: Theme) => {
    setThemeState(t);
    applyThemeClass(t);
    try { localStorage.setItem(KEY, t); } catch { /* noop */ }
  };
  const toggle = () => setTheme(theme === "dark" ? "light" : "dark");
  return <ThemeCtx.Provider value={{ theme, toggle, setTheme }}>{children}</ThemeCtx.Provider>;
}

export function useTheme() { return useContext(ThemeCtx); }
