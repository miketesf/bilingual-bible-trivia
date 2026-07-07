import { useState } from "react";
import { signInAsGuest } from "@/lib/player";
import { useLang } from "@/lib/i18n";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { UserRound } from "lucide-react";

const AVATARS = ["🦁", "🕊️", "🐑", "🦉", "🌟", "🍇", "🔥", "⛵"];

export function GuestSignInButton({ redirectTo = "/play", className = "" }: { redirectTo?: string; className?: string }) {
  const { lang } = useLang();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("🦁");

  function start() {
    signInAsGuest(name || (lang === "en" ? "Guest" : "እንግዳ"), avatar);
    toast.info(
      lang === "en"
        ? "Playing as guest — scores won't be saved."
        : "እንደ እንግዳ ትጫወታለህ — ነጥብ አይቀመጥም።",
      { duration: 5000 },
    );
    navigate({ to: redirectTo });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className={
          "btn-playful w-full bg-gradient-to-r from-secondary via-secondary/90 to-accent text-secondary-foreground " +
          "active:btn-playful-press flex items-center justify-center gap-2 " + className
        }
      >
        <UserRound className="size-5" />
        {lang === "en" ? "Continue as guest" : "እንደ እንግዳ ግባ"}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-border bg-card/70 backdrop-blur p-4 space-y-3">
      <div className="text-sm text-muted-foreground text-center">
        {lang === "en"
          ? "⚠️ Guest mode — your scores, streaks & badges won't be saved."
          : "⚠️ የእንግዳ ሁነታ — ነጥብህ፣ ተከታታይህ እና ኒሻኖችህ አይቀመጡም።"}
      </div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 20))}
        placeholder={lang === "en" ? "Guest nickname" : "ስም"}
        className="w-full rounded-xl border-2 border-input bg-background p-2 text-center font-semibold"
      />
      <div className="grid grid-cols-8 gap-1">
        {AVATARS.map((a) => (
          <button
            key={a}
            onClick={() => setAvatar(a)}
            className={`aspect-square text-2xl rounded-lg border-2 flex items-center justify-center transition ${
              avatar === a ? "border-primary bg-primary/10 scale-110" : "border-border"
            }`}
          >{a}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => setOpen(false)} className="flex-1 rounded-xl bg-muted py-2 text-sm font-semibold">
          {lang === "en" ? "Cancel" : "ተመለስ"}
        </button>
        <button
          onClick={start}
          className="flex-1 rounded-xl bg-gradient-to-r from-primary to-accent text-primary-foreground py-2 font-semibold"
        >
          {lang === "en" ? "Play" : "ጫወት"}
        </button>
      </div>
    </div>
  );
}
