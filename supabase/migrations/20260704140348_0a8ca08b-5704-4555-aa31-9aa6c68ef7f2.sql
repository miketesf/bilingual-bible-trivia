-- Drop the previous view (flagged as SECURITY DEFINER view by the linter).
DROP VIEW IF EXISTS public.leaderboard;

-- Curated public leaderboard, exposing only safe columns.
CREATE OR REPLACE FUNCTION public.get_leaderboard(_limit int DEFAULT 20)
RETURNS TABLE (
  id uuid,
  nickname text,
  avatar text,
  total_score integer,
  current_streak integer,
  longest_streak integer,
  badges text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, nickname, avatar, total_score, current_streak, longest_streak, badges
  FROM public.players
  ORDER BY total_score DESC NULLS LAST
  LIMIT GREATEST(1, LEAST(_limit, 100));
$$;

REVOKE ALL ON FUNCTION public.get_leaderboard(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(int) TO anon, authenticated;