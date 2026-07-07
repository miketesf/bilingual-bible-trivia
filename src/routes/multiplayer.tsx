import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePlayer } from "@/lib/player";
import { PlayerBadge } from "@/components/quiz/PlayerBadge";
import { LanguageToggle } from "@/components/LanguageToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { pickText, useLang } from "@/lib/i18n";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/multiplayer")({
  head: () => ({
    meta: [
      { title: "Multiplayer — ቃሉ Games | The Word Game" },
      { name: "description", content: "Real-time bilingual Bible quiz — host or join a room with a 4-digit code." },
    ],
  }),
  component: MultiplayerSetup,
});

type AgeGroup = "5-7" | "8-10" | "11-13" | "18+";
interface Category { id: string; name_am: string; name_en: string | null; icon: string; age_group: AgeGroup; }

const AGE_GROUPS: AgeGroup[] = ["5-7", "8-10", "11-13", "18+"];

function MultiplayerSetup() {
  const { player } = usePlayer();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"choose" | "host" | "join">("choose");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [age, setAge] = useState<AgeGroup | null>(null);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_categories").select("id,name_am,name_en,icon,age_group").order("sort_order");
      return (data ?? []) as Category[];
    },
  });
  const filtered = useMemo(
    () => (categories ?? []).filter((c) => age === null || c.age_group === age),
    [categories, age],
  );

  async function hostRoom(cat: Category) {
    if (!player) return;
    setBusy(true);
    try {
      const { data: q, error: qErr } = await supabase
        .from("questions").select("id").eq("category_id", cat.id).eq("status", "approved");
      if (qErr) throw qErr;
      if (!q || q.length === 0) { toast.error(t("noQuestions")); return; }
      const ids = [...q].sort(() => Math.random() - 0.5).slice(0, 10).map((r) => r.id);

      const { data: codeData, error: codeErr } = await supabase.rpc("generate_room_code");
      if (codeErr) throw codeErr;
      const code = codeData as unknown as string;

      const { data: room, error: rErr } = await supabase
        .from("game_rooms")
        .insert({ room_code: code, host_id: player.id, category_id: cat.id, question_ids: ids })
        .select("id,room_code").single();
      if (rErr) throw rErr;
      await supabase.from("room_players").insert({ room_id: room.id, player_id: player.id });
      navigate({ to: "/room/$code", params: { code: room.room_code } });
    } catch (e) {
      console.error(e);
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }

  async function joinRoom() {
    if (!player) return;
    const code = joinCode.trim();
    if (code.length !== 4) { toast.error(lang === "en" ? "Enter 4-digit code" : "4-አሃዝ ኮድ ይጻፉ"); return; }
    setBusy(true);
    try {
      const { data: room, error } = await supabase
        .from("game_rooms").select("id,status").eq("room_code", code).maybeSingle();
      if (error) throw error;
      if (!room) { toast.error(lang === "en" ? "Room not found" : "ኮዱ የለም"); return; }
      if (room.status === "finished") { toast.error(lang === "en" ? "Game already ended" : "ጨዋታው አልቋል"); return; }

      const { count } = await supabase
        .from("room_players").select("*", { count: "exact", head: true }).eq("room_id", room.id);
      if ((count ?? 0) >= 8) { toast.error(lang === "en" ? "Room is full (8)" : "ክፍሉ ሞልቷል"); return; }

      await supabase.from("room_players")
        .upsert({ room_id: room.id, player_id: player.id }, { onConflict: "room_id,player_id" });
      navigate({ to: "/room/$code", params: { code } });
    } catch (e) {
      console.error(e);
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }

  if (!player) {
    return (
      <main className="min-h-screen flex flex-col">
        <header className="flex items-center justify-between px-4 sm:px-8 py-4">
          <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-5" /> {t("home")}
          </Link>
          <LanguageToggle />
        </header>
        <section className="flex-1 grid place-items-center px-4">
          <div className="w-full max-w-sm bg-card border-2 border-border rounded-3xl p-6 shadow-playful text-center">
            <div className="text-5xl mb-2">👥</div>
            <p className="mb-4">{t("signInFirst")}</p>
            <GoogleSignInButton redirectTo="/multiplayer" />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 gap-2">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("home")}
        </Link>
        <div className="flex items-center gap-2"><PlayerBadge /><LanguageToggle /></div>
      </header>

      <section className="px-4 max-w-3xl mx-auto">
        {mode === "choose" && (
          <>
            <h1 className="text-3xl sm:text-4xl font-bold text-center mt-4 mb-8">{t("multi")}</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button onClick={() => setMode("host")} className="bg-primary text-primary-foreground rounded-3xl p-6 shadow-playful active:btn-playful-press">
                <div className="text-5xl mb-2">🎯</div>
                <h2 className="text-2xl font-bold">{t("hostRoom")}</h2>
              </button>
              <button onClick={() => setMode("join")} className="bg-secondary text-secondary-foreground rounded-3xl p-6 shadow-playful active:btn-playful-press">
                <div className="text-5xl mb-2">🔑</div>
                <h2 className="text-2xl font-bold">{t("joinRoom")}</h2>
              </button>
            </div>
          </>
        )}

        {mode === "host" && (
          <>
            <button onClick={() => setMode("choose")} className="text-sm text-muted-foreground mb-3">‹ {t("back")}</button>
            <h2 className="text-2xl font-bold mb-3">{t("pickAge")}</h2>
            <div className="flex flex-wrap gap-2 mb-6">
              {AGE_GROUPS.map((a) => (
                <button key={a} onClick={() => setAge(a)}
                  className={`px-3 py-1.5 rounded-full text-sm font-bold border-2 ${age === a ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border"}`}>
                  {a === "18+" ? "18+" : a}
                </button>
              ))}
            </div>
            <h2 className="text-2xl font-bold mb-3">{t("pickCategory")}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filtered.map((c) => {
                const name = pickText(lang, c.name_am, c.name_en);
                return (
                  <button key={c.id} disabled={busy} onClick={() => hostRoom(c)}
                    className="bg-card border-2 border-border rounded-3xl p-5 text-center shadow-playful-sm active:btn-playful-press disabled:opacity-50">
                    <div className="text-5xl mb-2">{c.icon}</div>
                    <div className={`font-bold ${lang === "am" || name.fallback ? "font-body-am" : ""}`}>{name.text}</div>
                    <div className="text-xs text-muted-foreground">{c.age_group}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {mode === "join" && (
          <>
            <button onClick={() => setMode("choose")} className="text-sm text-muted-foreground mb-3">‹ {t("back")}</button>
            <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful max-w-sm mx-auto mt-6">
              <h2 className="text-2xl font-bold text-center mb-4">{t("roomCode")}</h2>
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric" placeholder="0000"
                className="w-full text-center text-5xl tracking-[0.6em] font-bold tabular-nums rounded-2xl border-2 border-input bg-background py-4 mb-4 focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button onClick={joinRoom} disabled={busy || joinCode.length !== 4}
                className="btn-playful bg-primary text-primary-foreground w-full active:btn-playful-press disabled:opacity-60">
                {busy ? "..." : t("joinRoom")}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
