import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={
        "relative inline-flex items-center justify-center size-9 rounded-full border-2 border-border " +
        "bg-gradient-to-br from-primary/20 via-secondary/20 to-accent/20 " +
        "hover:scale-110 active:scale-95 transition-all shadow-playful-sm overflow-hidden " +
        className
      }
    >
      <Sun className={`size-4 absolute transition-all ${isDark ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100 text-primary"}`} />
      <Moon className={`size-4 absolute transition-all ${isDark ? "opacity-100 rotate-0 scale-100 text-secondary" : "opacity-0 -rotate-90 scale-50"}`} />
    </button>
  );
}
