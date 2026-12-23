DROP FUNCTION IF EXISTS public.get_unread_review_cursors(integer);

CREATE OR REPLACE FUNCTION public.get_unread_review_cursors(
  p_limit integer DEFAULT 200,
  p_before_created_at timestamptz DEFAULT NULL,
  p_before_id uuid DEFAULT NULL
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
    AND (
      p_before_created_at IS NULL
      OR r.created_at < p_before_created_at
      OR (
        r.created_at = p_before_created_at
        AND p_before_id IS NOT NULL
        AND r.id < p_before_id
      )
    )
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) TO authenticated;
