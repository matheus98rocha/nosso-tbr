CREATE OR REPLACE FUNCTION public.get_my_author_reading_ranking(year_input integer DEFAULT NULL)
RETURNS TABLE (
  author_name text,
  books_read bigint,
  total_pages bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    a.name AS author_name,
    COUNT(*)::bigint AS books_read,
    SUM(COALESCE(b.pages, 0))::bigint AS total_pages
  FROM public.books b
  JOIN public.book_authors ba ON ba.book_id = b.id
  JOIN public.authors a ON a.id = ba.author_id
  WHERE auth.uid() = ANY (b.readers)
    AND b.end_date IS NOT NULL
    AND (
      year_input IS NULL
      OR EXTRACT(YEAR FROM b.end_date)::integer = year_input
    )
  GROUP BY a.name
  ORDER BY SUM(COALESCE(b.pages, 0)) DESC, COUNT(*) DESC, a.name ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_genre_reading_ranking(year_input integer DEFAULT NULL)
RETURNS TABLE (
  gender text,
  books_read bigint,
  total_pages bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    b.gender,
    COUNT(*)::bigint AS books_read,
    SUM(COALESCE(b.pages, 0))::bigint AS total_pages
  FROM public.books b
  WHERE auth.uid() = ANY (b.readers)
    AND b.end_date IS NOT NULL
    AND b.gender IS NOT NULL
    AND btrim(b.gender) <> ''
    AND (
      year_input IS NULL
      OR EXTRACT(YEAR FROM b.end_date)::integer = year_input
    )
  GROUP BY b.gender
  ORDER BY SUM(COALESCE(b.pages, 0)) DESC, COUNT(*) DESC, b.gender ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_author_reading_ranking(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_author_reading_ranking(integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_author_reading_ranking(integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_genre_reading_ranking(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_genre_reading_ranking(integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_genre_reading_ranking(integer) TO authenticated;
