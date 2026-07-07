
-- Wipe dev data so we can rebind players.id to auth.users
DELETE FROM public.room_answers;
DELETE FROM public.room_players;
DELETE FROM public.game_rooms;
DELETE FROM public.players;

-- Drop old permissive player policies
DROP POLICY IF EXISTS "Anyone creates a player" ON public.players;
DROP POLICY IF EXISTS "Anyone updates a player" ON public.players;
DROP POLICY IF EXISTS "Players are public" ON public.players;

-- Convert age_group enum -> TEXT with CHECK so we can add '18+'
ALTER TABLE public.quiz_categories ALTER COLUMN age_group TYPE TEXT USING age_group::text;
ALTER TABLE public.quiz_categories
  ADD CONSTRAINT quiz_categories_age_group_check
  CHECK (age_group IN ('5-7','8-10','11-13','18+'));

-- English category names
ALTER TABLE public.quiz_categories ADD COLUMN IF NOT EXISTS name_en TEXT;
UPDATE public.quiz_categories SET name_en = CASE name_am
  WHEN 'ብሉይ ኪዳን'      THEN 'Old Testament'
  WHEN 'አዲስ ኪዳን'      THEN 'New Testament'
  WHEN 'ሐዲስ ኪዳን'      THEN 'New Testament'
  WHEN 'ሐዋርያት'        THEN 'The Apostles'
  WHEN 'ምሳሌዎች'        THEN 'Proverbs'
  WHEN 'መዝሙረ ዳዊት'    THEN 'Psalms of David'
  WHEN 'ነቢያት'         THEN 'The Prophets'
  WHEN 'ወንጌላት'        THEN 'The Gospels'
  WHEN 'ፍጥረት'         THEN 'Creation'
  WHEN 'የኢየሱስ ሕይወት'  THEN 'Life of Jesus'
  ELSE name_am
END;

-- English question fields
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS question_text_en TEXT,
  ADD COLUMN IF NOT EXISTS options_en       TEXT[],
  ADD COLUMN IF NOT EXISTS explanation_en   TEXT;

-- Insert 18+ adult versions of the 9 spec categories
INSERT INTO public.quiz_categories (name_am, name_en, icon, age_group, sort_order) VALUES
  ('ብሉይ ኪዳን','Old Testament','📜','18+',101),
  ('አዲስ ኪዳን','New Testament','✝️','18+',102),
  ('ሐዋርያት','The Apostles','🕊️','18+',103),
  ('ምሳሌዎች','Proverbs','🦁','18+',104),
  ('መዝሙረ ዳዊት','Psalms of David','🎵','18+',105),
  ('ነቢያት','The Prophets','🔥','18+',106),
  ('ወንጌላት','The Gospels','📖','18+',107),
  ('ፍጥረት','Creation','🌍','18+',108),
  ('የኢየሱስ ሕይወት','Life of Jesus','👑','18+',109);

-- Players linked to auth.users; add email/avatar/streak fields
ALTER TABLE public.players ALTER COLUMN id DROP DEFAULT;
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS email             TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url        TEXT,
  ADD COLUMN IF NOT EXISTS current_streak    INT  NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak    INT  NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_played_date  DATE;
ALTER TABLE public.players
  ADD CONSTRAINT players_id_auth_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- New player RLS
CREATE POLICY "Leaderboard select" ON public.players
  FOR SELECT USING (true);
CREATE POLICY "Users insert self" ON public.players
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update self" ON public.players
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Admin scoped to single email
DROP POLICY IF EXISTS "Admins manage questions" ON public.questions;
CREATE POLICY "Admin email manages questions" ON public.questions
  FOR ALL TO authenticated
  USING (auth.jwt() ->> 'email' = 'micahtesf@gmail.com')
  WITH CHECK (auth.jwt() ->> 'email' = 'micahtesf@gmail.com');

DROP POLICY IF EXISTS "Admins manage categories" ON public.quiz_categories;
CREATE POLICY "Admin email manages categories" ON public.quiz_categories
  FOR ALL TO authenticated
  USING (auth.jwt() ->> 'email' = 'micahtesf@gmail.com')
  WITH CHECK (auth.jwt() ->> 'email' = 'micahtesf@gmail.com');

-- Streak update helper (called after a completed single-player game)
CREATE OR REPLACE FUNCTION public.record_daily_play(_score INT)
RETURNS TABLE(current_streak INT, longest_streak INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  today DATE := current_date;
  last  DATE;
  cur   INT;
  best  INT;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Must be signed in'; END IF;
  SELECT last_played_date, players.current_streak, players.longest_streak
    INTO last, cur, best FROM public.players WHERE id = uid;

  IF last = today THEN
    NULL;
  ELSIF last = today - INTERVAL '1 day' THEN
    cur := cur + 1;
  ELSE
    cur := 1;
  END IF;

  IF cur > COALESCE(best,0) THEN best := cur; END IF;

  UPDATE public.players
    SET current_streak = cur,
        longest_streak = best,
        last_played_date = today,
        total_score = total_score + GREATEST(_score, 0)
    WHERE id = uid;

  RETURN QUERY SELECT cur, best;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_daily_play(INT) TO authenticated;
