CREATE INDEX IF NOT EXISTS book_authors_author_id_idx
  ON public.book_authors (author_id);

CREATE OR REPLACE FUNCTION public.author_has_book_references(p_author_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND u.tier = 'admin'::public.user_tier
  ) THEN
    RAISE EXCEPTION 'Forbidden'
      USING ERRCODE = '42501';
  END IF;

  RETURN
    EXISTS (
      SELECT 1
      FROM public.books b
      WHERE b.author_id = p_author_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.book_authors ba
      WHERE ba.author_id = p_author_id
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_unused_author(p_author_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND u.tier = 'admin'::public.user_tier
  ) THEN
    RAISE EXCEPTION 'Forbidden'
      USING ERRCODE = '42501';
  END IF;

  IF public.author_has_book_references(p_author_id) THEN
    RETURN false;
  END IF;

  DELETE FROM public.authors
  WHERE id = p_author_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.author_has_book_references(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_unused_author(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_unused_author(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_unused_author(uuid) TO authenticated;

DROP POLICY IF EXISTS authors_delete_admin ON public.authors;

CREATE POLICY authors_delete_admin
  ON public.authors
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.tier = 'admin'::public.user_tier
    )
    AND NOT public.author_has_book_references(authors.id)
  );
