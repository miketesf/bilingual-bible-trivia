
-- 1) Grant admin role to micahtesf@gmail.com (if account exists), and auto-grant on signup
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE lower(email) = 'micahtesf@gmail.com'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.grant_admin_on_signup()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'micahtesf@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS on_auth_user_created_grant_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_grant_admin
AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.grant_admin_on_signup();

-- 2) Player profile customization + admin-updatable
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS nickname_customized BOOLEAN NOT NULL DEFAULT FALSE;

DROP POLICY IF EXISTS "Admins manage players" ON public.players;
CREATE POLICY "Admins manage players" ON public.players
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3) Lock down game_rooms: anyone auth can INSERT; only host or admin can UPDATE/DELETE
DROP POLICY IF EXISTS "Rooms public read" ON public.game_rooms;
DROP POLICY IF EXISTS "Rooms public insert" ON public.game_rooms;
DROP POLICY IF EXISTS "Rooms public update" ON public.game_rooms;

REVOKE INSERT, UPDATE, DELETE ON public.game_rooms FROM anon;

CREATE POLICY "Rooms readable" ON public.game_rooms
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Auth users create rooms" ON public.game_rooms
  FOR INSERT TO authenticated WITH CHECK (host_id = auth.uid());
CREATE POLICY "Host or admin update rooms" ON public.game_rooms
  FOR UPDATE TO authenticated
  USING (host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Host or admin delete rooms" ON public.game_rooms
  FOR DELETE TO authenticated
  USING (host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- 4) Lock down room_players
DROP POLICY IF EXISTS "Room players public read" ON public.room_players;
DROP POLICY IF EXISTS "Room players public insert" ON public.room_players;
DROP POLICY IF EXISTS "Room players public update" ON public.room_players;

REVOKE INSERT, UPDATE, DELETE ON public.room_players FROM anon;

CREATE POLICY "Room players readable" ON public.room_players
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users join as self" ON public.room_players
  FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
CREATE POLICY "Self or host or admin update" ON public.room_players
  FOR UPDATE TO authenticated
  USING (
    player_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.game_rooms r WHERE r.id = room_id AND r.host_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    player_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.game_rooms r WHERE r.id = room_id AND r.host_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "Self or host or admin delete" ON public.room_players
  FOR DELETE TO authenticated
  USING (
    player_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.game_rooms r WHERE r.id = room_id AND r.host_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

-- 5) Lock down room_answers: users can only insert their own answers
DROP POLICY IF EXISTS "Room answers public insert" ON public.room_answers;
REVOKE INSERT ON public.room_answers FROM anon;
CREATE POLICY "Users insert own answers" ON public.room_answers
  FOR INSERT TO authenticated WITH CHECK (player_id = auth.uid());
-- Admin can also delete/edit answers if needed
CREATE POLICY "Admins manage answers" ON public.room_answers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 6) Admin: reset a player's score (RPC callable from admin panel)
CREATE OR REPLACE FUNCTION public.admin_reset_player_score(_player_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;
  UPDATE public.players
    SET total_score = 0, current_streak = 0, longest_streak = 0, badges = '{}', last_played_date = NULL
    WHERE id = _player_id;
END; $$;
GRANT EXECUTE ON FUNCTION public.admin_reset_player_score(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_clear_all_scores()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;
  UPDATE public.players
    SET total_score = 0, current_streak = 0, longest_streak = 0, badges = '{}', last_played_date = NULL;
END; $$;
GRANT EXECUTE ON FUNCTION public.admin_clear_all_scores() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_player_score(_player_id UUID, _score INT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;
  UPDATE public.players SET total_score = GREATEST(_score, 0) WHERE id = _player_id;
END; $$;
GRANT EXECUTE ON FUNCTION public.admin_set_player_score(UUID, INT) TO authenticated;

-- 7) Enable pg_cron + pg_net for the daily AI job
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
