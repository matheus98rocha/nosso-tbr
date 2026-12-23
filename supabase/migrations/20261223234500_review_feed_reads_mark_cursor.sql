DROP FUNCTION IF EXISTS public.mark_review_feed_seen();

CREATE OR REPLACE FUNCTION public.get_unread_review_cursors(
  p_limit integer DEFAULT 200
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

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 200);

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

CREATE OR REPLACE FUNCTION public.mark_review_feed_seen(
  p_seen_at timestamptz,
  p_seen_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória para marcar resenhas como lidas.'
      USING ERRCODE = '42501';
  END IF;

  IF p_seen_at IS NULL OR p_seen_id IS NULL THEN
    RAISE EXCEPTION 'Cursor de leitura de resenhas inválido.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.book_reviews AS r
    WHERE r.id = p_seen_id
      AND r.created_at = p_seen_at
      AND r.user_id <> auth.uid()
  ) THEN
    RAISE EXCEPTION 'Resenha inválida para marcar o feed como lido.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.user_review_feed_reads (
    user_id,
    seen_at,
    seen_id,
    updated_at
  )
  VALUES (
    auth.uid(),
    p_seen_at,
    p_seen_id,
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
        OR public.user_review_feed_reads.seen_id < EXCLUDED.seen_id
      )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_review_feed_seen(timestamptz, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_unread_review_cursors(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen(timestamptz, uuid) TO authenticated;
