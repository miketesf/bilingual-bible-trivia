
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TYPE public.age_group AS ENUM ('5-7', '8-10', '11-13');
CREATE TYPE public.question_source AS ENUM ('ai_generated', 'manual');
CREATE TYPE public.question_status AS ENUM ('pending_review', 'approved', 'rejected');
CREATE TYPE public.room_status AS ENUM ('waiting', 'active', 'finished');

-- ============ USER ROLES (admin) ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users can read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- ============ QUIZ CATEGORIES ============
CREATE TABLE public.quiz_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_am TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '📖',
  age_group age_group NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.quiz_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.quiz_categories TO authenticated;
GRANT ALL ON public.quiz_categories TO service_role;
ALTER TABLE public.quiz_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read categories" ON public.quiz_categories
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage categories" ON public.quiz_categories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ QUESTIONS ============
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.quiz_categories(id) ON DELETE CASCADE,
  question_text_am TEXT NOT NULL,
  options_am TEXT[] NOT NULL CHECK (array_length(options_am, 1) = 4),
  correct_option SMALLINT NOT NULL CHECK (correct_option BETWEEN 0 AND 3),
  bible_reference TEXT,
  explanation_am TEXT,
  source question_source NOT NULL DEFAULT 'manual',
  status question_status NOT NULL DEFAULT 'pending_review',
  difficulty SMALLINT NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 5),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.questions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT ALL ON public.questions TO service_role;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- kids/anon only see approved questions
CREATE POLICY "Public reads approved questions" ON public.questions
  FOR SELECT TO anon USING (status = 'approved');
CREATE POLICY "Authenticated reads approved questions" ON public.questions
  FOR SELECT TO authenticated USING (status = 'approved' OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage questions" ON public.questions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX questions_category_status_idx ON public.questions(category_id, status);

-- ============ PLAYERS (nickname-based, no auth) ============
CREATE TABLE public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '🦁',
  total_score INT NOT NULL DEFAULT 0,
  badges TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.players TO anon, authenticated;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players are public" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone creates a player" ON public.players FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone updates a player" ON public.players FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- ============ GAME ROOMS ============
CREATE TABLE public.game_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT NOT NULL UNIQUE,
  host_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.quiz_categories(id),
  status room_status NOT NULL DEFAULT 'waiting',
  current_question_index INT NOT NULL DEFAULT 0,
  question_ids UUID[] NOT NULL DEFAULT '{}',
  question_started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_rooms TO anon, authenticated;
GRANT ALL ON public.game_rooms TO service_role;
ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Rooms public read" ON public.game_rooms FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Rooms public insert" ON public.game_rooms FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Rooms public update" ON public.game_rooms FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE INDEX game_rooms_code_idx ON public.game_rooms(room_code);

-- ============ ROOM PLAYERS ============
CREATE TABLE public.room_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  score INT NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_players TO anon, authenticated;
GRANT ALL ON public.room_players TO service_role;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Room players public read" ON public.room_players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Room players public insert" ON public.room_players FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Room players public update" ON public.room_players FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- ============ ROOM ANSWERS ============
CREATE TABLE public.room_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option SMALLINT NOT NULL CHECK (selected_option BETWEEN 0 AND 3),
  answer_time_ms INT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  points_earned INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, player_id, question_id)
);
GRANT SELECT, INSERT ON public.room_answers TO anon, authenticated;
GRANT ALL ON public.room_answers TO service_role;
ALTER TABLE public.room_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Room answers public read" ON public.room_answers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Room answers public insert" ON public.room_answers FOR INSERT TO anon, authenticated WITH CHECK (true);

-- ============ REALTIME ============
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_answers;

ALTER TABLE public.game_rooms REPLICA IDENTITY FULL;
ALTER TABLE public.room_players REPLICA IDENTITY FULL;
ALTER TABLE public.room_answers REPLICA IDENTITY FULL;

-- ============ HELPERS ============
CREATE OR REPLACE FUNCTION public.generate_room_code()
RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = public
AS $$
DECLARE
  code TEXT;
  attempts INT := 0;
BEGIN
  LOOP
    code := lpad((floor(random() * 10000))::int::text, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.game_rooms WHERE room_code = code);
    attempts := attempts + 1;
    IF attempts > 50 THEN
      RAISE EXCEPTION 'Could not generate unique room code';
    END IF;
  END LOOP;
  RETURN code;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER questions_updated_at BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
