import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateAiQuestions, updateQuestion, bulkGenerateAllCategories } from "@/lib/quiz.functions";
import { LanguageToggle } from "@/components/LanguageToggle";
import { toast } from "sonner";
import { ArrowLeft, Sparkles, CheckCircle2, XCircle, Pencil, LogOut, Loader2 } from "lucide-react";

const ADMIN_EMAIL = "micahtesf@gmail.com";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — ቃሉ Games" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

type AgeGroup = "5-7" | "8-10" | "11-13" | "18+";
interface Category { id: string; name_am: string; name_en: string | null; icon: string; age_group: AgeGroup; }
interface Question {
  id: string; category_id: string;
  question_text_am: string; question_text_en: string | null;
  options_am: string[]; options_en: string[] | null;
  correct_option: number;
  bible_reference: string | null;
  explanation_am: string | null; explanation_en: string | null;
  status: "pending_review" | "approved" | "rejected";
  source: "ai_generated" | "manual";
}

function AdminPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"review" | "generate" | "categories" | "players">("review");
  const [email, setEmail] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const e = (data.user?.email ?? "").toLowerCase();
      setEmail(e);
      setChecked(true);
      if (e !== ADMIN_EMAIL) {
        toast.error("Access denied");
        navigate({ to: "/" });
      }
    });
  }, [navigate]);

  async function signOut() { await supabase.auth.signOut(); navigate({ to: "/" }); }

  if (!checked) return <div className="min-h-screen grid place-items-center">Loading...</div>;
  if (email !== ADMIN_EMAIL) return null;

  return (
    <main className="min-h-screen pb-12">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-border gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="text-muted-foreground hover:text-foreground"><ArrowLeft className="size-5" /></Link>
          <h1 className="font-display text-lg sm:text-xl font-bold truncate">ቃሉ Games — Admin</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <LanguageToggle />
          <button onClick={signOut} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </header>

      <nav className="flex gap-2 px-4 sm:px-8 py-3 border-b border-border overflow-x-auto">
        {([
          ["review", "Review queue"],
          ["generate", "Generate with AI"],
          ["categories", "Categories"],
          ["players", "Players & scores"],
        ] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-full font-semibold text-sm whitespace-nowrap ${tab === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent/20"}`}>
            {label}
          </button>
        ))}
      </nav>

      <section className="px-4 sm:px-8 max-w-5xl mx-auto pt-6">
        {tab === "review" && <ReviewQueue />}
        {tab === "generate" && <GenerateTab />}
        {tab === "categories" && <CategoriesTab />}
        {tab === "players" && <PlayersTab />}
      </section>
    </main>
  );
}

function ReviewQueue() {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateQuestion);
  const { data: questions, isLoading } = useQuery({
    queryKey: ["review-queue"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questions")
        .select("*, quiz_categories(name_am, name_en, age_group, icon)")
        .eq("status", "pending_review")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Array<Question & { quiz_categories: { name_am: string; name_en: string | null; age_group: string; icon: string } }>;
    },
  });

  const mut = useMutation({
    mutationFn: (input: Parameters<typeof updateQuestion>[0]["data"]) => updateFn({ data: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["review-queue"] }),
    onError: (e) => toast.error((e as Error).message),
  });

  if (isLoading) return <p>Loading...</p>;
  if (!questions || questions.length === 0) {
    return <div className="text-center py-12 text-muted-foreground"><div className="text-5xl mb-2">✨</div>Review queue is empty.</div>;
  }
  return (
    <div className="space-y-4">
      {questions.map((q) => (
        <ReviewCard key={q.id} q={q}
          onApprove={() => { mut.mutate({ id: q.id, patch: { status: "approved" } }); toast.success("Approved ✅"); }}
          onReject={() => { mut.mutate({ id: q.id, patch: { status: "rejected" } }); toast.message("Discarded"); }}
          onSave={(patch) => { mut.mutate({ id: q.id, patch }); toast.success("Saved"); }}
        />
      ))}
    </div>
  );
}

type QuestionPatch = {
  question_text_am?: string; question_text_en?: string | null;
  options_am?: string[]; options_en?: string[] | null;
  correct_option?: number;
  bible_reference?: string | null;
  explanation_am?: string | null; explanation_en?: string | null;
  status?: "approved" | "rejected" | "pending_review"; difficulty?: number;
};

function ReviewCard({ q, onApprove, onReject, onSave }: {
  q: Question & { quiz_categories: { name_am: string; name_en: string | null; age_group: string; icon: string } };
  onApprove: () => void; onReject: () => void;
  onSave: (patch: QuestionPatch) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    question_text_am: q.question_text_am,
    question_text_en: q.question_text_en ?? "",
    options_am: [...q.options_am],
    options_en: q.options_en && q.options_en.length === 4 ? [...q.options_en] : ["", "", "", ""],
    correct_option: q.correct_option,
    bible_reference: q.bible_reference ?? "",
    explanation_am: q.explanation_am ?? "",
    explanation_en: q.explanation_en ?? "",
  });

  return (
    <div className="bg-card rounded-2xl border-2 border-border p-5 shadow-playful-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs mb-3">
        <span className="px-2 py-0.5 rounded-full bg-muted">{q.quiz_categories.icon} {q.quiz_categories.name_am} / {q.quiz_categories.name_en}</span>
        <span className="px-2 py-0.5 rounded-full bg-muted">{q.quiz_categories.age_group}</span>
        <span className={`px-2 py-0.5 rounded-full ${q.source === "ai_generated" ? "bg-secondary/30" : "bg-accent/20"}`}>
          {q.source === "ai_generated" ? "🤖 AI" : "✍️ Manual"}
        </span>
      </div>

      {!editing ? (
        <>
          <div className="grid sm:grid-cols-2 gap-4 mb-3">
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-1">አማርኛ</div>
              <h3 className="text-base font-bold font-body-am">{q.question_text_am}</h3>
              <ul className="space-y-1 mt-2">
                {q.options_am.map((opt, i) => (
                  <li key={i} className={`px-3 py-1.5 rounded-xl text-sm font-body-am ${i === q.correct_option ? "bg-success/20 font-semibold" : "bg-muted"}`}>
                    {i === q.correct_option && "✓ "}{opt}
                  </li>
                ))}
              </ul>
              {q.explanation_am && <div className="text-xs text-muted-foreground mt-2 font-body-am">{q.explanation_am}</div>}
            </div>
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-1">English</div>
              <h3 className="text-base font-bold">{q.question_text_en ?? <em className="text-muted-foreground">missing</em>}</h3>
              <ul className="space-y-1 mt-2">
                {(q.options_en ?? ["", "", "", ""]).map((opt, i) => (
                  <li key={i} className={`px-3 py-1.5 rounded-xl text-sm ${i === q.correct_option ? "bg-success/20 font-semibold" : "bg-muted"}`}>
                    {i === q.correct_option && "✓ "}{opt || <em className="text-muted-foreground">missing</em>}
                  </li>
                ))}
              </ul>
              {q.explanation_en && <div className="text-xs text-muted-foreground mt-2">{q.explanation_en}</div>}
            </div>
          </div>
          {q.bible_reference && <div className="text-sm"><strong>📖 {q.bible_reference}</strong></div>}
        </>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold">አማርኛ</div>
            <textarea value={draft.question_text_am} onChange={(e) => setDraft({ ...draft, question_text_am: e.target.value })} className="w-full rounded-xl border-2 border-input bg-background p-2 font-body-am" rows={2} />
            {draft.options_am.map((opt, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input type="radio" checked={draft.correct_option === i} onChange={() => setDraft({ ...draft, correct_option: i })} />
                <input value={opt} onChange={(e) => { const n = [...draft.options_am]; n[i] = e.target.value; setDraft({ ...draft, options_am: n }); }} className="flex-1 rounded-xl border-2 border-input bg-background p-2 text-sm font-body-am" />
              </div>
            ))}
            <textarea value={draft.explanation_am} onChange={(e) => setDraft({ ...draft, explanation_am: e.target.value })} placeholder="ማብራሪያ" className="w-full rounded-xl border-2 border-input bg-background p-2 text-sm font-body-am" rows={2} />
          </div>
          <div className="space-y-2">
            <div className="text-xs font-bold">English</div>
            <textarea value={draft.question_text_en} onChange={(e) => setDraft({ ...draft, question_text_en: e.target.value })} className="w-full rounded-xl border-2 border-input bg-background p-2" rows={2} />
            {draft.options_en.map((opt, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input type="radio" checked={draft.correct_option === i} onChange={() => setDraft({ ...draft, correct_option: i })} />
                <input value={opt} onChange={(e) => { const n = [...draft.options_en]; n[i] = e.target.value; setDraft({ ...draft, options_en: n }); }} className="flex-1 rounded-xl border-2 border-input bg-background p-2 text-sm" />
              </div>
            ))}
            <textarea value={draft.explanation_en} onChange={(e) => setDraft({ ...draft, explanation_en: e.target.value })} placeholder="Explanation" className="w-full rounded-xl border-2 border-input bg-background p-2 text-sm" rows={2} />
          </div>
          <div className="sm:col-span-2">
            <input value={draft.bible_reference} onChange={(e) => setDraft({ ...draft, bible_reference: e.target.value })} placeholder="Bible reference" className="w-full rounded-xl border-2 border-input bg-background p-2 text-sm" />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-4">
        {!editing ? (
          <>
            <button onClick={onApprove} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-success text-success-foreground font-semibold text-sm"><CheckCircle2 className="size-4" /> Approve</button>
            <button onClick={() => setEditing(true)} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-muted font-semibold text-sm"><Pencil className="size-4" /> Edit</button>
            <button onClick={onReject} className="flex items-center gap-1 px-4 py-2 rounded-xl bg-destructive text-destructive-foreground font-semibold text-sm"><XCircle className="size-4" /> Discard</button>
          </>
        ) : (
          <>
            <button onClick={() => {
              const patch: QuestionPatch = {
                question_text_am: draft.question_text_am,
                question_text_en: draft.question_text_en || null,
                options_am: draft.options_am,
                options_en: draft.options_en.every((o) => o.trim()) ? draft.options_en : null,
                correct_option: draft.correct_option,
                bible_reference: draft.bible_reference || null,
                explanation_am: draft.explanation_am || null,
                explanation_en: draft.explanation_en || null,
              };
              onSave(patch); setEditing(false);
            }} className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm">Save</button>
            <button onClick={() => setEditing(false)} className="px-4 py-2 rounded-xl bg-muted font-semibold text-sm">Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}

function GenerateTab() {
  const qc = useQueryClient();
  const genFn = useServerFn(generateAiQuestions);
  const bulkFn = useServerFn(bulkGenerateAllCategories);
  const [categoryId, setCategoryId] = useState("");
  const [topicHint, setTopicHint] = useState("Old Testament — Genesis stories");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("8-10");
  const [count, setCount] = useState(5);
  const [autoApprove, setAutoApprove] = useState(true);
  const [perCategory, setPerCategory] = useState(5);

  const { data: categories } = useQuery({
    queryKey: ["categories-admin"],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_categories").select("*").order("sort_order");
      return (data ?? []) as Category[];
    },
  });

  const gen = useMutation({
    mutationFn: () => genFn({ data: { categoryId, topicHint, ageGroup, count, autoApprove } }),
    onSuccess: (r) => {
      toast.success(`${r.inserted} question(s) ${autoApprove ? "published ✅" : "queued for review"}`);
      qc.invalidateQueries({ queryKey: ["review-queue"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const bulk = useMutation({
    mutationFn: () => bulkFn({ data: { perCategory } }),
    onSuccess: (r) => {
      toast.success(`${r.totalInserted} questions created across ${r.categories} categories ✅`);
      if (r.failed && r.failed.length > 0) toast.error(`Failed: ${r.failed.join("; ")}`);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="size-5 text-primary" />
          <h2 className="text-2xl font-bold">Generate with AI</h2>
        </div>
        <p className="text-muted-foreground text-sm mb-6">Google Gemini generates bilingual (Amharic + English) questions.</p>

        <div className="space-y-4 bg-card rounded-3xl border-2 border-border p-6 shadow-playful-sm">
          <div>
            <label className="block text-sm font-semibold mb-1">Category</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-xl border-2 border-input bg-background p-2">
              <option value="">-- select --</option>
              {categories?.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name_am} / {c.name_en ?? "—"} ({c.age_group})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Topic hint</label>
            <input value={topicHint} onChange={(e) => setTopicHint(e.target.value)} className="w-full rounded-xl border-2 border-input bg-background p-2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold mb-1">Age group</label>
              <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as AgeGroup)} className="w-full rounded-xl border-2 border-input bg-background p-2">
                <option value="5-7">5-7</option>
                <option value="8-10">8-10</option>
                <option value="11-13">11-13</option>
                <option value="18+">18+ (adults)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Count ({count})</label>
              <input type="range" min={1} max={15} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} />
            Auto-approve (publish immediately)
          </label>
          <button onClick={() => gen.mutate()} disabled={!categoryId || gen.isPending}
            className="btn-playful bg-primary text-primary-foreground w-full active:btn-playful-press disabled:opacity-60">
            {gen.isPending ? <><Loader2 className="size-5 animate-spin" /> Thinking...</> : <><Sparkles className="size-5" /> Generate</>}
          </button>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold mb-1">🎯 Bulk generate for every category</h2>
        <p className="text-muted-foreground text-sm mb-4">Auto-approved bilingual questions for each category.</p>
        <div className="bg-card rounded-3xl border-2 border-border p-6 shadow-playful-sm space-y-4">
          <div>
            <label className="block text-sm font-semibold mb-1">Per category ({perCategory})</label>
            <input type="range" min={1} max={10} value={perCategory} onChange={(e) => setPerCategory(Number(e.target.value))} className="w-full" />
          </div>
          <button onClick={() => bulk.mutate()} disabled={bulk.isPending}
            className="btn-playful bg-secondary text-secondary-foreground w-full active:btn-playful-press disabled:opacity-60">
            {bulk.isPending ? <><Loader2 className="size-5 animate-spin" /> Generating... (a few minutes)</> : <><Sparkles className="size-5" /> Generate for all</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function CategoriesTab() {
  const qc = useQueryClient();
  const { data: categories } = useQuery({
    queryKey: ["categories-admin"],
    queryFn: async () => {
      const { data } = await supabase.from("quiz_categories").select("*").order("sort_order");
      return (data ?? []) as Category[];
    },
  });
  const [draft, setDraft] = useState({ name_am: "", name_en: "", icon: "📖", age_group: "8-10" as AgeGroup });

  async function addCat() {
    if (!draft.name_am.trim()) return;
    const { error } = await supabase.from("quiz_categories").insert(draft);
    if (error) toast.error(error.message);
    else { setDraft({ name_am: "", name_en: "", icon: "📖", age_group: "8-10" }); qc.invalidateQueries({ queryKey: ["categories-admin"] }); toast.success("Added"); }
  }
  async function del(id: string) {
    const { error } = await supabase.from("quiz_categories").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { qc.invalidateQueries({ queryKey: ["categories-admin"] }); toast.success("Deleted"); }
  }

  return (
    <div>
      <div className="bg-card rounded-3xl border-2 border-border p-5 shadow-playful-sm mb-6 grid sm:grid-cols-[1fr_1fr_80px_120px_auto] gap-2 items-end">
        <div><label className="block text-xs font-semibold mb-1">Name (አማርኛ)</label>
          <input value={draft.name_am} onChange={(e) => setDraft({ ...draft, name_am: e.target.value })} className="w-full rounded-xl border-2 border-input bg-background p-2 font-body-am" />
        </div>
        <div><label className="block text-xs font-semibold mb-1">Name (English)</label>
          <input value={draft.name_en} onChange={(e) => setDraft({ ...draft, name_en: e.target.value })} className="w-full rounded-xl border-2 border-input bg-background p-2" />
        </div>
        <div><label className="block text-xs font-semibold mb-1">Icon</label>
          <input value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value })} className="w-full rounded-xl border-2 border-input bg-background p-2 text-center" />
        </div>
        <div><label className="block text-xs font-semibold mb-1">Age</label>
          <select value={draft.age_group} onChange={(e) => setDraft({ ...draft, age_group: e.target.value as AgeGroup })} className="w-full rounded-xl border-2 border-input bg-background p-2">
            <option>5-7</option><option>8-10</option><option>11-13</option><option>18+</option>
          </select>
        </div>
        <button onClick={addCat} className="btn-playful bg-primary text-primary-foreground active:btn-playful-press">Add</button>
      </div>
      <ul className="bg-card rounded-2xl border-2 border-border divide-y">
        {categories?.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3">
            <span className="text-2xl">{c.icon}</span>
            <span className="font-semibold flex-1 font-body-am">{c.name_am} <span className="text-muted-foreground font-normal">/ {c.name_en ?? "—"}</span></span>
            <span className="text-xs text-muted-foreground">{c.age_group}</span>
            <button onClick={() => del(c.id)} className="text-destructive text-sm hover:underline">Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================= Players & Scores ================= */
interface AdminPlayer {
  id: string; nickname: string; avatar: string; avatar_url: string | null;
  total_score: number; current_streak: number; longest_streak: number;
  badges: string[]; last_played_date: string | null;
}

function PlayersTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [draftScore, setDraftScore] = useState<number>(0);

  const { data: players, isLoading } = useQuery({
    queryKey: ["admin-players"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("players")
        .select("id,nickname,avatar,avatar_url,total_score,current_streak,longest_streak,badges,last_played_date")
        .order("total_score", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as AdminPlayer[];
    },
  });

  async function saveScore(id: string) {
    const { error } = await supabase.rpc("admin_set_player_score", { _player_id: id, _score: draftScore });
    if (error) toast.error(error.message);
    else { toast.success("Score updated"); setEditing(null); qc.invalidateQueries({ queryKey: ["admin-players"] }); }
  }
  async function resetPlayer(id: string) {
    if (!confirm("Reset this player's score, streaks, and badges?")) return;
    const { error } = await supabase.rpc("admin_reset_player_score", { _player_id: id });
    if (error) toast.error(error.message);
    else { toast.success("Player reset"); qc.invalidateQueries({ queryKey: ["admin-players"] }); }
  }
  async function removePlayer(id: string, nickname: string) {
    if (!confirm(`Remove "${nickname}" from the top players list? This deletes their profile, scores, and room history.`)) return;
    const { error } = await supabase.rpc("admin_remove_player", { _player_id: id });
    if (error) toast.error(error.message);
    else { toast.success("Player removed"); qc.invalidateQueries({ queryKey: ["admin-players"] }); }
  }
  async function clearAll() {
    if (!confirm("Clear ALL scores, streaks and badges for EVERY player? This cannot be undone.")) return;
    const { error } = await supabase.rpc("admin_clear_all_scores");
    if (error) toast.error(error.message);
    else { toast.success("All scores cleared"); qc.invalidateQueries({ queryKey: ["admin-players"] }); }
  }

  if (isLoading) return <p>Loading...</p>;
  if (!players || players.length === 0) return <p className="text-muted-foreground">No players yet.</p>;

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">🏆 Top players ({players.length})</h2>
        <button onClick={clearAll} className="btn-playful bg-destructive text-destructive-foreground text-sm px-4 py-2">
          Clear ALL scores
        </button>
      </div>
      <ul className="bg-card rounded-2xl border-2 border-border divide-y">
        {players.map((p, i) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="font-bold text-muted-foreground w-6">{i + 1}.</span>
            {p.avatar_url
              ? <img src={p.avatar_url} alt="" className="size-9 rounded-full" referrerPolicy="no-referrer" />
              : <span className="text-2xl">{p.avatar}</span>}
            <div className="flex-1 min-w-[8rem]">
              <div className="font-semibold truncate">{p.nickname}</div>
              <div className="text-xs text-muted-foreground">🔥 {p.current_streak} · 🏅 {p.longest_streak} · 🏆 {p.badges.length}</div>
            </div>
            {editing === p.id ? (
              <>
                <input
                  type="number" value={draftScore}
                  onChange={(e) => setDraftScore(Number(e.target.value))}
                  className="w-24 rounded-lg border-2 border-input bg-background p-1 text-right"
                />
                <button onClick={() => saveScore(p.id)} className="px-3 py-1 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">Save</button>
                <button onClick={() => setEditing(null)} className="px-3 py-1 rounded-lg bg-muted text-sm">Cancel</button>
              </>
            ) : (
              <>
                <span className="font-bold text-primary tabular-nums w-16 text-right">{p.total_score}</span>
                <button
                  onClick={() => { setEditing(p.id); setDraftScore(p.total_score); }}
                  className="text-xs px-3 py-1 rounded-lg bg-muted hover:bg-accent/20 font-semibold"
                >Edit</button>
                <button
                  onClick={() => resetPlayer(p.id)}
                  className="text-xs px-3 py-1 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 font-semibold"
                >Reset</button>
                <button
                  onClick={() => removePlayer(p.id, p.nickname)}
                  className="text-xs px-3 py-1 rounded-lg bg-destructive text-destructive-foreground hover:opacity-90 font-semibold"
                >Remove</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
