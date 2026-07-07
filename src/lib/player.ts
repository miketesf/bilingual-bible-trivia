// Player state — backs Google-authenticated users AND local-only guests.
// - Signed-in users: row in `players` keyed by auth.users.id.
// - Guest users: local-only synthetic player stored in localStorage. Nothing is
//   written to Supabase. Scores, streaks and badges are NOT persisted.
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface AppPlayer {
  id: string;
  nickname: string;
  avatar: string;
  avatar_url: string | null;
  email: string | null;
  total_score: number;
  current_streak: number;
  longest_streak: number;
  badges: string[];
  nickname_customized: boolean;
  isGuest: boolean;
}

const GUEST_KEY = "guestPlayer";

type Listener = (p: AppPlayer | null) => void;
const listeners = new Set<Listener>();
let cache: AppPlayer | null = null;

function fanout(p: AppPlayer | null) { cache = p; listeners.forEach((l) => l(p)); }

function readGuest(): AppPlayer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as Partial<AppPlayer>;
    if (!g.id || !g.nickname) return null;
    return {
      id: g.id,
      nickname: g.nickname,
      avatar: g.avatar ?? "🦁",
      avatar_url: null,
      email: null,
      total_score: g.total_score ?? 0,
      current_streak: g.current_streak ?? 0,
      longest_streak: g.longest_streak ?? 0,
      badges: g.badges ?? [],
      nickname_customized: true,
      isGuest: true,
    };
  } catch { return null; }
}

function writeGuest(p: AppPlayer | null) {
  if (typeof window === "undefined") return;
  try {
    if (!p) localStorage.removeItem(GUEST_KEY);
    else localStorage.setItem(GUEST_KEY, JSON.stringify(p));
  } catch { /* noop */ }
}

export function signInAsGuest(nickname: string, avatar: string): AppPlayer {
  const trimmed = (nickname || "Guest").trim().slice(0, 20) || "Guest";
  const p: AppPlayer = {
    id: "guest-" + Math.random().toString(36).slice(2, 10),
    nickname: trimmed,
    avatar: avatar || "🦁",
    avatar_url: null,
    email: null,
    total_score: 0,
    current_streak: 0,
    longest_streak: 0,
    badges: [],
    nickname_customized: true,
    isGuest: true,
  };
  writeGuest(p);
  fanout(p);
  return p;
}

/** Add score locally for guest sessions. No-op for signed-in users. */
export function guestAddScore(points: number, correct: number, total: number) {
  const g = readGuest();
  if (!g) return;
  const badges = new Set(g.badges);
  if (correct === total && total > 0) badges.add("Perfect Star");
  const next: AppPlayer = {
    ...g,
    total_score: g.total_score + Math.max(0, points),
    badges: Array.from(badges),
  };
  writeGuest(next);
  fanout(next);
}

async function fetchOrCreatePlayer(): Promise<AppPlayer | null> {
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) {
    // Fall back to any active guest session.
    return readGuest();
  }
  // A real login always trumps a guest session.
  writeGuest(null);
  const meta = (user.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const googleName = meta.full_name || meta.name || "Player";
  const googleAvatar = meta.avatar_url || meta.picture || null;

  const { data: existing } = await supabase.from("players").select("*").eq("id", user.id).maybeSingle();
  if (!existing) {
    const insert = {
      id: user.id,
      nickname: googleName,
      avatar: "🦁",
      avatar_url: googleAvatar,
      email: user.email ?? null,
      nickname_customized: false,
    };
    const { data, error } = await supabase.from("players").insert(insert).select().single();
    if (error) { console.error(error); return null; }
    return toAppPlayer(data);
  }
  const patch: { email?: string | null; avatar_url?: string | null; nickname?: string } = {};
  if (existing.email !== (user.email ?? null)) patch.email = user.email ?? null;
  if (!existing.nickname_customized && existing.avatar_url !== googleAvatar) patch.avatar_url = googleAvatar;
  if (!existing.nickname_customized && existing.nickname !== googleName) patch.nickname = googleName;
  if (Object.keys(patch).length) {
    await supabase.from("players").update(patch).eq("id", user.id);
    return toAppPlayer({ ...existing, ...patch });
  }
  return toAppPlayer(existing);
}

function toAppPlayer(row: {
  id: string; nickname: string; avatar: string; avatar_url: string | null;
  email: string | null; total_score: number; current_streak: number;
  longest_streak: number; badges: string[]; nickname_customized?: boolean;
}): AppPlayer {
  return {
    id: row.id, nickname: row.nickname, avatar: row.avatar,
    avatar_url: row.avatar_url, email: row.email,
    total_score: row.total_score ?? 0,
    current_streak: row.current_streak ?? 0,
    longest_streak: row.longest_streak ?? 0,
    badges: row.badges ?? [],
    nickname_customized: !!row.nickname_customized,
    isGuest: false,
  };
}

export async function refreshPlayer() {
  const p = await fetchOrCreatePlayer();
  fanout(p);
  return p;
}

export function usePlayer() {
  const [player, setPlayer] = useState<AppPlayer | null>(cache);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
    let alive = true;
    const l: Listener = (p) => setPlayer(p);
    listeners.add(l);
    refreshPlayer().finally(() => { if (alive) setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "USER_UPDATED") refreshPlayer();
      if (event === "SIGNED_OUT") { writeGuest(null); fanout(null); }
    });
    return () => { alive = false; listeners.delete(l); sub.subscription.unsubscribe(); };
  }, []);

  const signOut = useCallback(async () => {
    writeGuest(null);
    await supabase.auth.signOut();
    fanout(null);
  }, []);

  return { player, loading, signOut, refresh: refreshPlayer };
}

/** Given any email, return the first character as an initial (privacy). */
export function emailInitial(email: string | null | undefined): string {
  if (!email) return "?";
  return email.trim().charAt(0).toUpperCase() || "?";
}
