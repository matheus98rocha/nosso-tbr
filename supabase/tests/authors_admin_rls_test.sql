BEGIN;

SELECT plan(9);

INSERT INTO public.users (id, display_name, email)
VALUES
  ('00000000-0000-4000-8000-0000000000b1', 'Admin Autores', NULL),
  ('00000000-0000-4000-8000-0000000000b2', 'Leitor Comum', NULL);

UPDATE public.users
SET tier = 'admin'
WHERE id = '00000000-0000-4000-8000-0000000000b1';

INSERT INTO public.authors (id, name)
VALUES
  ('00000000-0000-4000-8000-0000000001b1', 'Autor Original'),
  ('00000000-0000-4000-8000-0000000001b2', 'Autor Sem Livro'),
  ('00000000-0000-4000-8000-0000000001b3', 'Autor de Livro Solo');

INSERT INTO public.books (
  id,
  title,
  author_id,
  chosen_by,
  pages,
  readers,
  status,
  user_id
)
VALUES (
  '00000000-0000-4000-8000-0000000002b3',
  'Livro solo oculto',
  '00000000-0000-4000-8000-0000000001b3',
  '00000000-0000-4000-8000-0000000000b2',
  180,
  ARRAY['00000000-0000-4000-8000-0000000000b2']::uuid[],
  'reading',
  '00000000-0000-4000-8000-0000000000b2'
);

INSERT INTO public.book_authors (book_id, author_id)
VALUES (
  '00000000-0000-4000-8000-0000000002b3',
  '00000000-0000-4000-8000-0000000001b3'
);

CREATE OR REPLACE FUNCTION pg_temp.authors_as(
  p_user uuid,
  p_sql text
)
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', p_user::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE p_sql;
  RESET ROLE;
  RETURN 'ok';
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RETURN SQLSTATE;
END;
$$;

SELECT is(
  pg_temp.authors_as(
    '00000000-0000-4000-8000-0000000000b2',
    $sql$
      UPDATE public.authors
      SET name = 'Autor Sequestrado'
      WHERE id = '00000000-0000-4000-8000-0000000001b1'
    $sql$
  ),
  'ok',
  'common user update does not raise'
);

RESET ROLE;

SELECT is(
  (
    SELECT name
    FROM public.authors
    WHERE id = '00000000-0000-4000-8000-0000000001b1'
  ),
  'Autor Original',
  'common user cannot rename an author'
);

SELECT is(
  pg_temp.authors_as(
    '00000000-0000-4000-8000-0000000000b2',
    $sql$
      DELETE FROM public.authors
      WHERE id = '00000000-0000-4000-8000-0000000001b2'
    $sql$
  ),
  'ok',
  'common user delete does not raise'
);

RESET ROLE;

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.authors
    WHERE id = '00000000-0000-4000-8000-0000000001b2'
  ),
  1,
  'common user cannot delete an unused author'
);

SELECT is(
  pg_temp.authors_as(
    '00000000-0000-4000-8000-0000000000b1',
    $sql$
      UPDATE public.authors
      SET name = 'Autor Revisado'
      WHERE id = '00000000-0000-4000-8000-0000000001b1'
    $sql$
  ),
  'ok',
  'admin can rename an author'
);

RESET ROLE;

SELECT is(
  (
    SELECT name
    FROM public.authors
    WHERE id = '00000000-0000-4000-8000-0000000001b1'
  ),
  'Autor Revisado',
  'admin rename is persisted'
);

SELECT is(
  pg_temp.authors_as(
    '00000000-0000-4000-8000-0000000000b1',
    $sql$
      DELETE FROM public.authors
      WHERE id = '00000000-0000-4000-8000-0000000001b3'
    $sql$
  ),
  'ok',
  'admin delete of author linked to a hidden solo book does not raise'
);

RESET ROLE;

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.authors
    WHERE id = '00000000-0000-4000-8000-0000000001b3'
  ),
  1,
  'admin cannot delete an author referenced only by a hidden solo book'
);

SELECT is(
  pg_temp.authors_as(
    '00000000-0000-4000-8000-0000000000b2',
    $sql$
      SELECT public.author_has_book_references(
        '00000000-0000-4000-8000-0000000001b3'
      )
    $sql$
  ),
  '42501',
  'common user cannot probe hidden author references'
);

SELECT * FROM finish();

ROLLBACK;
