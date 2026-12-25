DROP POLICY IF EXISTS authors_update_authenticated ON public.authors;
DROP POLICY IF EXISTS authors_delete_unused ON public.authors;
DROP POLICY IF EXISTS authors_update_admin ON public.authors;
DROP POLICY IF EXISTS authors_delete_admin ON public.authors;

CREATE OR REPLACE FUNCTION public.author_has_book_references(p_author_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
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
$$;

REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.author_has_book_references(uuid) TO authenticated;

CREATE POLICY authors_update_admin
  ON public.authors
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.tier = 'admin'::public.user_tier
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.users u
      WHERE u.id = auth.uid()
        AND u.tier = 'admin'::public.user_tier
    )
  );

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
