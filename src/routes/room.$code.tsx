import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePlayer } from "@/lib/player";
import { LanguageToggle } from "@/components/LanguageToggle";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { QuestionCard, type QuizQuestion } from "@/components/quiz/QuestionCard";
import { useLang } from "@/lib/i18n";
import { ArrowLeft, Crown, Copy } from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";

export const Route = createFileRoute("/room/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Room ${params.code} — ቃሉ Games` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RoomPage,
});

const QUESTION_DURATION = 15;
const REVEAL_MS = 2500;

interface Room {
  id: string; room_code: string; host_id: string; category_id: string;
  status: "waiting" | "active" | "finished";
  current_question_index: number;
  question_ids: string[];
  question_started_at: string | null;
}
interface RoomPlayer {
  id: string; room_id: string; player_id: string; score: number;
  players?: { nickname: string; avatar: string; avatar_url: string | null } | null;
}

function PlayerAvatar({ p, size = "size-10" }: { p: RoomPlayer; size?: string }) {
  return p.players?.avatar_url
    ? <img src={p.players.avatar_url} alt="" className={`${size} rounded-full`} referrerPolicy="no-referrer" />
    : <span className="text-3xl">{p.players?.avatar ?? "🦁"}</span>;
}

function RoomPage() {
  const { code } = Route.useParams();
  const { player } = usePlayer();
  const { t, lang } = useLang();
  const navigate = useNavigate();

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [answered, setAnswered] = useState<{ points: number; correct: boolean } | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);

  const isHost = !!room && !!player && room.host_id === player.id;

  useEffect(() => {
    let canceled = false;
    async function loadRoom() {
      const { data: r } = await supabase.from("game_rooms").select("*").eq("room_code", code).maybeSingle();
      if (canceled) return;
      if (!r) { toast.error(lang === "en" ? "Room not found" : "ክፍሉ አልተገኘም"); navigate({ to: "/multiplayer" }); return; }
      setRoom(r as Room);
      const { data: rp } = await supabase
        .from("room_players").select("*, players(nickname,avatar,avatar_url)").eq("room_id", r.id);
      if (!canceled) setPlayers((rp ?? []) as RoomPlayer[]);
    }
    loadRoom();
    return () => { canceled = true; };
  }, [code, navigate, lang]);

  useEffect(() => {
    if (!room) return;
    const ch = supabase
      .channel(`room:${room.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_rooms", filter: `id=eq.${room.id}` },
        (payload) => { if (payload.eventType !== "DELETE") setRoom(payload.new as Room); })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_players", filter: `room_id=eq.${room.id}` },
        async () => {
          const { data: rp } = await supabase
            .from("room_players").select("*, players(nickname,avatar,avatar_url)").eq("room_id", room.id);
          setPlayers((rp ?? []) as RoomPlayer[]);
        })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_answers", filter: `room_id=eq.${room.id}` },
        (payload) => {
          const row = payload.new as { question_id: string };
          const currentQid = room.question_ids[room.current_question_index];
          if (row.question_id === currentQid) setAnsweredCount((c) => c + 1);
        })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [room?.id, room?.current_question_index]);

  useEffect(() => {
    if (!room || room.status !== "active") { setQuestion(null); setAnswered(null); setAnsweredCount(0); return; }
    const qId = room.question_ids[room.current_question_index];
    if (!qId) return;
    setAnswered(null); setAnsweredCount(0);
    supabase.from("questions")
      .select("id,question_text_am,question_text_en,options_am,options_en,correct_option,bible_reference,explanation_am,explanation_en")
      .eq("id", qId).maybeSingle()
      .then(({ data }) => setQuestion(data as QuizQuestion | null));
    supabase.from("room_answers")
      .select("id", { count: "exact", head: true })
      .eq("room_id", room.id).eq("question_id", qId)
      .then(({ count }) => setAnsweredCount(count ?? 0));
  }, [room?.status, room?.current_question_index, room?.question_ids, room?.id]);

  const advancingRef = useRef(false);
  useEffect(() => {
    if (!isHost || !room || room.status !== "active" || !room.question_started_at) return;
    advancingRef.current = false;
    const started = new Date(room.question_started_at).getTime();
    const elapsedMs = Date.now() - started;
    const timerRemaining = Math.max(0, QUESTION_DURATION * 1000 - elapsedMs);
    const allAnswered = players.length > 0 && answeredCount >= players.length;
    const waitMs = allAnswered ? REVEAL_MS : timerRemaining + REVEAL_MS;
    const t = setTimeout(async () => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      const nextIdx = room.current_question_index + 1;
      if (nextIdx >= room.question_ids.length) {
        await supabase.from("game_rooms").update({ status: "finished" }).eq("id", room.id);
      } else {
        await supabase.from("game_rooms").update({
          current_question_index: nextIdx,
          question_started_at: new Date().toISOString(),
        }).eq("id", room.id);
      }
    }, waitMs);
    return () => clearTimeout(t);
  }, [isHost, room?.status, room?.current_question_index, room?.question_started_at, answeredCount, players.length, room?.id, room?.question_ids]);

  async function startGame() {
    if (!room || !isHost) return;
    await supabase.from("game_rooms").update({
      status: "active", current_question_index: 0, question_started_at: new Date().toISOString(),
    }).eq("id", room.id);
  }

  async function handleAnswer(selected: number, correct: boolean, timeMs: number, points: number) {
    if (!room || !player || !question) return;
    setAnswered({ points, correct });
    if (selected < 0) return;
    await supabase.from("room_answers").insert({
      room_id: room.id, player_id: player.id, question_id: question.id,
      selected_option: selected, answer_time_ms: timeMs,
      is_correct: correct, points_earned: points,
    });
    const me = players.find((p) => p.player_id === player.id);
    const newScore = (me?.score ?? 0) + points;
    await supabase.from("room_players").update({ score: newScore })
      .eq("room_id", room.id).eq("player_id", player.id);
  }

  function copyCode() {
    navigator.clipboard.writeText(code);
    toast.success(lang === "en" ? "Code copied!" : "ኮድ ተቀዳ!");
  }

  if (!player) {
    return (
      <main className="min-h-screen grid place-items-center p-4">
        <div className="w-full max-w-sm bg-card border-2 border-border rounded-3xl p-6 shadow-playful text-center">
          <p className="mb-4">{t("signInFirst")}</p>
          <GoogleSignInButton redirectTo={`/room/${code}`} />
        </div>
      </main>
    );
  }
  if (!room) return <main className="min-h-screen grid place-items-center">{t("loading")}</main>;

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 gap-2">
        <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" /> {t("back")}
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={copyCode} className="flex items-center gap-2 bg-card border-2 border-border rounded-full px-3 py-1.5 shadow-playful-sm">
            <span className="font-mono text-lg font-bold tracking-widest">{code}</span>
            <Copy className="size-4 text-muted-foreground" />
          </button>
          <LanguageToggle />
        </div>
      </header>

      <section className="px-4 max-w-4xl mx-auto">
        {room.status === "waiting" && <Lobby room={room} players={players} isHost={isHost} onStart={startGame} />}
        {room.status === "active" && question && (
          <>
            <QuestionCard
              key={`${room.current_question_index}-${question.id}`}
              question={question}
              questionNumber={room.current_question_index + 1}
              totalQuestions={room.question_ids.length}
              durationSec={QUESTION_DURATION}
              onAnswered={(r) => handleAnswer(r.selected, r.correct, r.timeMs, r.points)}
            />
            {answered && (
              <>
                <div className="text-center text-sm text-muted-foreground mt-4">
                  {t("answered")}: {answeredCount}/{players.length}
                </div>
                <LiveLeaderboard players={players} highlightId={player.id} pointsJust={answered.points} />
              </>
            )}
          </>
        )}
        {room.status === "finished" && <Podium players={players} myId={player.id} />}
      </section>
    </main>
  );
}

function Lobby({ room, players, isHost, onStart }: {
  room: Room; players: RoomPlayer[]; isHost: boolean; onStart: () => void;
}) {
  const { t, lang } = useLang();
  return (
    <div className="text-center pt-4">
      <h1 className="text-3xl sm:text-4xl font-bold mb-1">{lang === "en" ? "Room open" : "ክፍል ተከፍቷል"}</h1>
      <p className="text-muted-foreground mb-6">{lang === "en" ? "Share the code with your friends." : "ጓደኞችህን ኮዱን አጋራ።"}</p>

      <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful inline-block mb-8">
        <div className="text-sm text-muted-foreground mb-2">{t("roomCode")}</div>
        <div className="text-6xl sm:text-7xl font-bold tracking-[0.4em] tabular-nums text-primary">{room.room_code}</div>
      </div>

      <h2 className="font-bold text-xl mb-3">{t("players")} ({players.length}/8)</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8 max-w-2xl mx-auto">
        {players.map((p) => (
          <div key={p.id} className="bg-card border-2 border-border rounded-2xl p-3 animate-pop-in flex flex-col items-center">
            <PlayerAvatar p={p} size="size-12" />
            <div className="font-semibold truncate text-sm mt-1 flex items-center gap-1 max-w-full">
              {p.player_id === room.host_id && <Crown className="size-3 text-primary shrink-0" />}
              <span className="truncate">{p.players?.nickname ?? "..."}</span>
            </div>
          </div>
        ))}
      </div>

      {isHost ? (
        <button onClick={onStart} disabled={players.length < 1}
          className="btn-playful bg-primary text-primary-foreground active:btn-playful-press text-xl px-10">
          {t("start")} 🎮
        </button>
      ) : (
        <p className="text-muted-foreground animate-pulse">{t("waiting")}</p>
      )}
    </div>
  );
}

function LiveLeaderboard({ players, highlightId, pointsJust }: {
  players: RoomPlayer[]; highlightId: string; pointsJust: number;
}) {
  const { t } = useLang();
  const sorted = useMemo(() => [...players].sort((a, b) => b.score - a.score), [players]);
  return (
    <div className="mt-4 max-w-md mx-auto bg-card rounded-3xl border-2 border-border p-4 shadow-playful animate-pop-in">
      <h3 className="font-bold mb-3 flex items-center gap-2">
        🏆 {t("liveBoard")} {pointsJust > 0 && <span className="text-success text-sm">+{pointsJust}</span>}
      </h3>
      <ol className="space-y-1">
        {sorted.map((p, i) => {
          const isMe = p.player_id === highlightId;
          return (
            <li key={p.id} className={`flex items-center gap-2 px-3 py-2 rounded-xl ${isMe ? "bg-primary/15" : ""}`}>
              <span className="font-bold w-5 text-muted-foreground">{i + 1}.</span>
              <PlayerAvatar p={p} size="size-7" />
              <span className="flex-1 font-semibold truncate">{p.players?.nickname}</span>
              <span className="font-bold tabular-nums">{p.score}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Podium({ players, myId }: { players: RoomPlayer[]; myId: string }) {
  const { t, lang } = useLang();
  const sorted = useMemo(() => [...players].sort((a, b) => b.score - a.score), [players]);
  useEffect(() => {
    confetti({ particleCount: 200, spread: 90, origin: { y: 0.6 } });
    const t = setTimeout(() => confetti({ particleCount: 120, spread: 70, origin: { y: 0.5 } }), 800);
    return () => clearTimeout(t);
  }, []);
  const top3 = sorted.slice(0, 3);
  const others = sorted.slice(3);
  const medals = ["🥇", "🥈", "🥉"];
  return (
    <div className="text-center pt-4 animate-pop-in">
      <h1 className="text-4xl font-bold mb-2">🎉 {t("winners")}</h1>
      <p className="text-muted-foreground mb-8">{lang === "en" ? "Well played, everyone!" : "ለሁሉም እንኳን ደስ ያላችሁ።"}</p>
      <div className="flex items-end justify-center gap-3 sm:gap-5 max-w-md mx-auto mb-8">
        {[1, 0, 2].map((rankIdx) => {
          const p = top3[rankIdx];
          if (!p) return <div key={rankIdx} className="w-24" />;
          const heights = ["h-32", "h-44", "h-24"];
          const hClass = heights[rankIdx === 0 ? 1 : rankIdx === 1 ? 0 : 2];
          return (
            <div key={p.id} className="flex flex-col items-center flex-1">
              <div className="text-5xl mb-2 animate-pop-in">{medals[rankIdx]}</div>
              <PlayerAvatar p={p} size="size-12" />
              <div className="font-bold text-sm sm:text-base truncate max-w-full mt-1">{p.players?.nickname}</div>
              <div className="font-bold text-primary mb-2">{p.score}</div>
              <div className={`w-full ${hClass} rounded-t-2xl ${rankIdx === 0 ? "bg-primary" : rankIdx === 1 ? "bg-secondary" : "bg-accent"}`} />
            </div>
          );
        })}
      </div>
      {others.length > 0 && (
        <ol className="max-w-sm mx-auto bg-card rounded-2xl border-2 border-border divide-y mb-8">
          {others.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-2 px-4 py-2 ${p.player_id === myId ? "bg-primary/10" : ""}`}>
              <span className="font-bold w-5 text-muted-foreground">{i + 4}.</span>
              <PlayerAvatar p={p} size="size-7" />
              <span className="flex-1 font-semibold truncate text-left">{p.players?.nickname}</span>
              <span className="font-bold">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
      <Link to="/" className="btn-playful bg-primary text-primary-foreground active:btn-playful-press">{t("home")}</Link>
    </div>
  );
}
