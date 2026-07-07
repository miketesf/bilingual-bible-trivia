-- Remove overly-broad public SELECT on players (was exposing email + avatar_url to anon).
DROP POLICY IF EXISTS "Leaderboard select" ON public.players;

-- Signed-in users can only read their own full row (email, avatar_url, streaks…).
-- Admin full access is preserved by the existing "Admins manage players" policy.
CREATE POLICY "Users read self"
  ON public.players
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Safe leaderboard view: no email, no avatar_url, no last_played_date.
CREATE OR REPLACE VIEW public.leaderboard AS
  SELECT
    id,
    nickname,
    avatar,
    total_score,
    current_streak,
    longest_streak,
    badges
  FROM public.players;

-- The view runs with the definer's privileges by default, which is what we want
-- for a curated public projection. Grant read access to everyone.
GRANT SELECT ON public.leaderboard TO anon, authenticated;