CREATE TABLE public.user_review_feed_reads (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now(),
  seen_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_review_feed_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_review_feed_reads FORCE ROW LEVEL SECURITY;

CREATE POLICY user_review_feed_reads_select_own
  ON public.user_review_feed_reads
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY user_review_feed_reads_insert_own
  ON public.user_review_feed_reads
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY user_review_feed_reads_update_own
  ON public.user_review_feed_reads
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

REVOKE ALL ON public.user_review_feed_reads FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.user_review_feed_reads TO authenticated;

INSERT INTO public.user_review_feed_reads (user_id, seen_at)
SELECT u.id, now()
FROM public.users AS u
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.seed_user_review_feed_read()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_review_feed_reads (user_id, seen_at)
  VALUES (NEW.id, now())
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_user_review_feed_read() FROM PUBLIC;

DROP TRIGGER IF EXISTS users_seed_review_feed_read ON public.users;
CREATE TRIGGER users_seed_review_feed_read
  AFTER INSERT ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_user_review_feed_read();

CREATE OR REPLACE FUNCTION public.get_unread_review_cursors(
  p_limit integer DEFAULT 30
)
RETURNS TABLE (
  id uuid,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_limit integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 30), 1), 30);

  RETURN QUERY
  SELECT
    r.id,
    r.created_at
  FROM public.book_reviews AS r
  LEFT JOIN public.user_review_feed_reads AS s
    ON s.user_id = auth.uid()
  WHERE r.user_id <> auth.uid()
    AND (
      s.user_id IS NULL
      OR r.created_at > s.seen_at
      OR (
        r.created_at = s.seen_at
        AND (s.seen_id IS NULL OR r.id > s.seen_id)
      )
    )
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT v_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_unread_reviews()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.get_unread_review_cursors(1)
  );
$$;

CREATE OR REPLACE FUNCTION public.mark_review_feed_seen()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_seen_at timestamptz;
  v_seen_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para marcar resenhas como lidas.'
      USING ERRCODE = '42501';
  END IF;

  SELECT r.created_at, r.id
  INTO v_seen_at, v_seen_id
  FROM public.book_reviews AS r
  WHERE r.user_id <> auth.uid()
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT 1;

  IF v_seen_at IS NULL THEN
    v_seen_at := now();
    v_seen_id := NULL;
  END IF;

  INSERT INTO public.user_review_feed_reads (
    user_id,
    seen_at,
    seen_id,
    updated_at
  )
  VALUES (
    auth.uid(),
    v_seen_at,
    v_seen_id,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    seen_at = EXCLUDED.seen_at,
    seen_id = EXCLUDED.seen_id,
    updated_at = now()
  WHERE
    public.user_review_feed_reads.seen_at < EXCLUDED.seen_at
    OR (
      public.user_review_feed_reads.seen_at = EXCLUDED.seen_at
      AND (
        public.user_review_feed_reads.seen_id IS NULL
        OR (
          EXCLUDED.seen_id IS NOT NULL
          AND public.user_review_feed_reads.seen_id < EXCLUDED.seen_id
        )
      )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_unread_reviews() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_review_feed_seen() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_unread_review_cursors(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_unread_reviews() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen() TO authenticated;
