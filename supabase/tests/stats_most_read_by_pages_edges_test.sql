BEGIN;

SELECT plan(8);

INSERT INTO public.users (id, display_name, email)
VALUES
  ('00000000-0000-4000-8000-000000000031', 'Elena', NULL),
  ('00000000-0000-4000-8000-000000000032', 'Outro', NULL);

INSERT INTO public.authors (id, name)
VALUES
  ('00000000-0000-4000-8000-000000000131', 'Autor Curto'),
  ('00000000-0000-4000-8000-000000000132', 'Autor Longo'),
  ('00000000-0000-4000-8000-000000000133', 'Ana'),
  ('00000000-0000-4000-8000-000000000134', 'Bruno'),
  ('00000000-0000-4000-8000-000000000135', 'Carla'),
  ('00000000-0000-4000-8000-000000000136', 'Diego');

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
    'Curto concluido',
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
    'Longo concluido',
    '00000000-0000-4000-8000-000000000132',
    '00000000-0000-4000-8000-000000000031',
    400,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-02-10',
    '00000000-0000-4000-8000-000000000031',
    'fantasy'
  ),
  (
    '00000000-0000-4000-8000-000000000333',
    'Longo em leitura',
    '00000000-0000-4000-8000-000000000131',
    '00000000-0000-4000-8000-000000000031',
    5000,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'reading',
    NULL,
    '00000000-0000-4000-8000-000000000031',
    'horror'
  ),
  (
    '00000000-0000-4000-8000-000000000334',
    'Sem genero',
    '00000000-0000-4000-8000-000000000132',
    '00000000-0000-4000-8000-000000000031',
    50,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2026-03-10',
    '00000000-0000-4000-8000-000000000031',
    '   '
  ),
  (
    '00000000-0000-4000-8000-000000000335',
    'Livro do outro leitor',
    '00000000-0000-4000-8000-000000000131',
    '00000000-0000-4000-8000-000000000032',
    9000,
    ARRAY['00000000-0000-4000-8000-000000000032']::uuid[],
    'finished',
    DATE '2026-04-10',
    '00000000-0000-4000-8000-000000000032',
    'horror'
  ),
  (
    '00000000-0000-4000-8000-000000000336',
    'Empate Ana',
    '00000000-0000-4000-8000-000000000133',
    '00000000-0000-4000-8000-000000000031',
    200,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2025-01-10',
    '00000000-0000-4000-8000-000000000031',
    'mystery'
  ),
  (
    '00000000-0000-4000-8000-000000000337',
    'Empate Bruno 1',
    '00000000-0000-4000-8000-000000000134',
    '00000000-0000-4000-8000-000000000031',
    100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2025-02-10',
    '00000000-0000-4000-8000-000000000031',
    'mystery'
  ),
  (
    '00000000-0000-4000-8000-000000000338',
    'Empate Bruno 2',
    '00000000-0000-4000-8000-000000000134',
    '00000000-0000-4000-8000-000000000031',
    100,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2025-03-10',
    '00000000-0000-4000-8000-000000000031',
    'mystery'
  ),
  (
    '00000000-0000-4000-8000-000000000339',
    'Alfa Carla',
    '00000000-0000-4000-8000-000000000135',
    '00000000-0000-4000-8000-000000000031',
    80,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2024-01-10',
    '00000000-0000-4000-8000-000000000031',
    'poetry'
  ),
  (
    '00000000-0000-4000-8000-000000000340',
    'Alfa Diego',
    '00000000-0000-4000-8000-000000000136',
    '00000000-0000-4000-8000-000000000031',
    80,
    ARRAY['00000000-0000-4000-8000-000000000031']::uuid[],
    'finished',
    DATE '2024-02-10',
    '00000000-0000-4000-8000-000000000031',
    'drama'
  );

INSERT INTO public.book_authors (book_id, author_id)
SELECT id, author_id
FROM public.books
WHERE chosen_by IN (
  '00000000-0000-4000-8000-000000000031',
  '00000000-0000-4000-8000-000000000032'
);

SELECT set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000031',
  true
);

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated"}',
  true
);

SELECT is(
  (
    SELECT most_read_author
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
    LIMIT 1
  ),
  'Autor Longo',
  'unfinished and other readers books do not change the page winner'
);

SELECT is(
  (
    SELECT most_read_genre
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
    WHERE year = 2026
  ),
  'fantasy',
  'blank genre and unfinished books do not win the yearly genre'
);

SELECT is(
  (
    SELECT total_books
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
    WHERE year = 2026
  ),
  3::bigint,
  'unfinished books stay out of yearly totals'
);

SELECT is(
  (
    SELECT most_read_author
    FROM public.get_reading_stats_by_reader('Elena')
    LIMIT 1
  ),
  'Autor Longo',
  'display name still resolves the signed-in reader'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000032')
  ),
  0,
  'another reader id does not expose page-ranked stats'
);

SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '', true);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
  ),
  0,
  'signed-out callers receive no stats'
);

SELECT set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000031',
  true
);

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000031","role":"authenticated"}',
  true
);

DELETE FROM public.book_authors
WHERE book_id IN (
  '00000000-0000-4000-8000-000000000331',
  '00000000-0000-4000-8000-000000000332',
  '00000000-0000-4000-8000-000000000333',
  '00000000-0000-4000-8000-000000000334',
  '00000000-0000-4000-8000-000000000335'
);

DELETE FROM public.books
WHERE id IN (
  '00000000-0000-4000-8000-000000000331',
  '00000000-0000-4000-8000-000000000332',
  '00000000-0000-4000-8000-000000000333',
  '00000000-0000-4000-8000-000000000334',
  '00000000-0000-4000-8000-000000000335'
);

SELECT is(
  (
    SELECT most_read_author
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
    LIMIT 1
  ),
  'Bruno',
  'equal pages prefer the author with more books'
);

DELETE FROM public.book_authors
WHERE book_id IN (
  '00000000-0000-4000-8000-000000000336',
  '00000000-0000-4000-8000-000000000337',
  '00000000-0000-4000-8000-000000000338'
);

DELETE FROM public.books
WHERE id IN (
  '00000000-0000-4000-8000-000000000336',
  '00000000-0000-4000-8000-000000000337',
  '00000000-0000-4000-8000-000000000338'
);

SELECT is(
  (
    SELECT most_read_author
    FROM public.get_reading_stats_by_reader('00000000-0000-4000-8000-000000000031')
    LIMIT 1
  ),
  'Carla',
  'equal pages and book counts prefer the alphabetical author'
);

SELECT * FROM finish();
ROLLBACK;
