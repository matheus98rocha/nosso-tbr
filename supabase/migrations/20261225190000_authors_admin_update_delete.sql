DROP POLICY IF EXISTS authors_update_authenticated ON public.authors;
DROP POLICY IF EXISTS authors_delete_unused ON public.authors;
DROP POLICY IF EXISTS authors_update_admin ON public.authors;
DROP POLICY IF EXISTS authors_delete_admin ON public.authors;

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
    AND NOT EXISTS (
      SELECT 1
      FROM public.books b
      WHERE b.author_id = authors.id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.book_authors ba
      WHERE ba.author_id = authors.id
    )
  );
