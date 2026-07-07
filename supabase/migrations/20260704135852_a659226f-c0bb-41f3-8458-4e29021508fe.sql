CREATE OR REPLACE FUNCTION public.admin_clear_all_scores()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;
  UPDATE public.players
    SET total_score = 0, current_streak = 0, longest_streak = 0, badges = '{}', last_played_date = NULL
    WHERE id IS NOT NULL;
END;
$$;