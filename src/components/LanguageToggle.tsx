import { useLang } from "@/lib/i18n";

export function LanguageToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="inline-flex items-center rounded-full bg-card border-2 border-border p-0.5 shadow-playful-sm text-xs font-bold">
      <button
        onClick={() => setLang("en")}
        className={`px-2.5 py-1 rounded-full ${lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        aria-pressed={lang === "en"}
      >EN</button>
      <button
        onClick={() => setLang("am")}
        className={`px-2.5 py-1 rounded-full ${lang === "am" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        aria-pressed={lang === "am"}
      >አማ</button>
    </div>
  );
}
