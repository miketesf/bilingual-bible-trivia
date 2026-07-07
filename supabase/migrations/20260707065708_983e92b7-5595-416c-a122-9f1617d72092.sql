
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE lower(email) = 'micahtesf@gmail.com'
ON CONFLICT DO NOTHING;

DROP TRIGGER IF EXISTS grant_admin_on_signup ON auth.users;
CREATE TRIGGER grant_admin_on_signup
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_admin_on_signup();

-- Deduplicate: keep the earliest question per (category_id, question_text_am)
DELETE FROM public.questions q
USING public.questions q2
WHERE q.category_id = q2.category_id
  AND q.question_text_am = q2.question_text_am
  AND q.created_at > q2.created_at;

-- Handle exact-tie created_at duplicates
DELETE FROM public.questions q
WHERE q.ctid <> (
  SELECT min(q2.ctid) FROM public.questions q2
  WHERE q2.category_id = q.category_id AND q2.question_text_am = q.question_text_am
);

CREATE UNIQUE INDEX IF NOT EXISTS questions_unique_am_per_category
  ON public.questions (category_id, question_text_am);
