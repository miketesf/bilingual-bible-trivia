CREATE OR REPLACE FUNCTION public.admin_remove_player(_player_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden: admin only';
  END IF;
  DELETE FROM public.room_answers WHERE player_id = _player_id;
  DELETE FROM public.room_players WHERE player_id = _player_id;
  DELETE FROM public.user_roles WHERE user_id = _player_id;
  DELETE FROM public.players WHERE id = _player_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_remove_player(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_remove_player(uuid) TO authenticated;