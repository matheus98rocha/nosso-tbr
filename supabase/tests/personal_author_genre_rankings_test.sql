BEGIN;

SELECT plan(6);

INSERT INTO public.users (id, display_name, email)
VALUES
  ('00000000-0000-4000-8000-000000000031', 'Elena', NULL),
  ('00000000-0000-4000-8000-000000000032', 'Felipe', NULL);

INSERT INTO public.authors (id, name)
VALUES
  ('00000000-0000-4000-8000-000000000131', 'Autor Curto'),
  ('00000000-0000-4000-8000-000000000132', 'Autor Longo'),
  ('00000000-0000-4000-8000-000000000133', 'Autor Felipe');

INSERT INTO public.books (
  id,
  title,
  author_id,
  chosen_by,
  pages,
  readers,
  status,
  end_date,
  user_id,
  gender
)
VALUES
  (
    '00000000-0000-4000-8000-000000000331',
    'Curto 1',
    '00000000-0000-4000-8000-000000000131',
    '00000000-0000-4000-8000-000000000031',
    100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-01-10',
    '00000000-0000-4000-8000-000000000031',
    'romance'
  ),
  (
    '00000000-0000-4000-8000-000000000332',
    'Curto 2',
    '00000000-0000-4000-8000-000000000131',
    '00000000-0000-4000-8000-000000000031',
    100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-02-10',
    '00000000-0000-4000-8000-000000000031',
    'romance'
  ),
  (
    '00000000-0000-4000-8000-000000000333',
    'Curto 3',
    '00000000-0000-4000-8000-000000000131',
    '00000000-0000-4000-8000-000000000031',
    100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2025-12-10',
    '00000000-0000-4000-8000-000000000031',
    'romance'
  ),
  (
    '00000000-0000-4000-8000-000000000334',
    'Longo 1',
    '00000000-0000-4000-8000-000000000132',
    '00000000-0000-4000-8000-000000000031',
    900,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-11-10',
    '00000000-0000-4000-8000-000000000031',
    'fantasy'
  ),
  (
    '00000000-0000-4000-8000-000000000335',
    'Longo 2',
    '00000000-0000-4000-8000-000000000132',
    '00000000-0000-4000-8000-000000000031',
    1100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-12-10',
    '00000000-0000-4000-8000-000000000031',
    'fantasy'
  ),
  (
    '00000000-0000-4000-8000-000000000336',
    'Livro do Felipe',
    '00000000-0000-4000-8000-000000000133',
    '00000000-0000-4000-8000-000000000032',
    5000,
    ARRAY['00000000-0000-4000-8000-000000000032']::uuid[],
    'finished',
    DATE '2026-06-10',
    '00000000-0000-4000-8000-000000000032',
    'horror'
  );

INSERT INTO public.book_authors (book_id, author_id)
SELECT id, author_id
FROM public.books
WHERE id IN (
  '00000000-0000-4000-8000-000000000331',
  '00000000-0000-4000-8000-000000000332',
  '00000000-0000-4000-8000-000000000333',
  '00000000-0000-4000-8000-000000000334',
  '00000000-0000-4000-8000-000000000335',
  '00000000-0000-4000-8000-000000000336'
)
ON CONFLICT (book_id, author_id) DO NOTHING;

SELECT set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000031',
  true
);

SELECT is(
  (
    SELECT author_name
    FROM public.get_my_author_reading_ranking(NULL)
    LIMIT 1
  ),
  'Autor Longo',
  'author ranking leads with the higher page total'
);

SELECT is(
  (
    SELECT gender
    FROM public.get_my_genre_reading_ranking(NULL)
    LIMIT 1
  ),
  'fantasy',
  'genre ranking leads with the higher page total'
);

SELECT is(
  (
    SELECT author_name
    FROM public.get_my_author_reading_ranking(2026)
    LIMIT 1
  ),
  'Autor Longo',
  'year filter keeps the page leader of that year'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.get_my_author_reading_ranking(2025)
  ),
  1,
  'year filter drops books finished in other years'
);

SELECT set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000032',
  true
);

SELECT is(
  (
    SELECT author_name || ':' || books_read::text || ':' || total_pages::text
    FROM public.get_my_author_reading_ranking(NULL)
  ),
  'Autor Felipe:1:5000',
  'another signed-in reader only sees their own books'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.get_my_author_reading_ranking(NULL)
  ),
  1,
  'another signed-in reader ranking has a single author'
);

SELECT * FROM finish();
ROLLBACK;
