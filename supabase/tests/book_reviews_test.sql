BEGIN;

SELECT plan(27);

INSERT INTO public.users (id, display_name, email)
VALUES
  ('00000000-0000-4000-8000-000000000081', 'Alice', NULL),
  ('00000000-0000-4000-8000-000000000082', 'Bruno', NULL),
  ('00000000-0000-4000-8000-000000000083', 'Carla', NULL);

INSERT INTO public.authors (id, name)
VALUES ('00000000-0000-4000-8000-000000000181', 'Autor');

INSERT INTO public.user_followers (follower_id, following_id)
VALUES (
  '00000000-0000-4000-8000-000000000082',
  '00000000-0000-4000-8000-000000000081'
);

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
VALUES
  (
    '00000000-0000-4000-8000-000000000281',
    'Diario solo',
    '00000000-0000-4000-8000-000000000181',
    '00000000-0000-4000-8000-000000000081',
    120,
    ARRAY['00000000-0000-4000-8000-000000000081']::uuid[],
    'reading',
    '00000000-0000-4000-8000-000000000081'
  ),
  (
    '00000000-0000-4000-8000-000000000282',
    'Sala coletiva',
    '00000000-0000-4000-8000-000000000181',
    '00000000-0000-4000-8000-000000000081',
    200,
    ARRAY[
      '00000000-0000-4000-8000-000000000081',
      '00000000-0000-4000-8000-000000000082'
    ]::uuid[],
    'finished',
    '00000000-0000-4000-8000-000000000081'
  ),
  (
    '00000000-0000-4000-8000-000000000283',
    'Livro abandonado',
    '00000000-0000-4000-8000-000000000181',
    '00000000-0000-4000-8000-000000000081',
    90,
    ARRAY['00000000-0000-4000-8000-000000000081']::uuid[],
    'abandoned',
    '00000000-0000-4000-8000-000000000081'
  ),
  (
    '00000000-0000-4000-8000-000000000284',
    'Sala abandonada',
    '00000000-0000-4000-8000-000000000181',
    '00000000-0000-4000-8000-000000000081',
    160,
    ARRAY[
      '00000000-0000-4000-8000-000000000081',
      '00000000-0000-4000-8000-000000000082'
    ]::uuid[],
    'abandoned',
    '00000000-0000-4000-8000-000000000081'
  );

CREATE OR REPLACE FUNCTION pg_temp.review_as(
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
    json_build_object('sub', p_user)::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE p_sql;
  RETURN 'ok';
EXCEPTION
  WHEN OTHERS THEN
    RETURN SQLSTATE;
END;
$$;

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000081',
        '00000000-0000-4000-8000-000000000281',
        5,
        'Ainda lendo'
      )
    $sql$
  ),
  'P0001',
  'a participant cannot publish a review while the book is still being read'
);

RESET ROLE;

UPDATE public.books
SET status = 'finished'
WHERE id = '00000000-0000-4000-8000-000000000281';

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000081',
        '00000000-0000-4000-8000-000000000281',
        5,
        '  Gostei do meio  '
      )
    $sql$
  ),
  'ok',
  'a participant can publish a review after finishing the book'
);

RESET ROLE;

SELECT is(
  (
    SELECT reading_status::text
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  ),
  'finished',
  'the stored status is the book status at write time'
);

SELECT is(
  (
    SELECT content
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  ),
  'Gostei do meio',
  'the review text is stored trimmed'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      UPDATE public.book_reviews
      SET content = '  Terminei e gostei  '
      WHERE user_id = '00000000-0000-4000-8000-000000000081'
        AND book_id = '00000000-0000-4000-8000-000000000281'
    $sql$
  ),
  'ok',
  'a participant can edit the review after finishing the book'
);

RESET ROLE;

SELECT is(
  (
    SELECT content
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  ),
  'Terminei e gostei',
  'the edited review text is stored'
);

UPDATE public.books
SET status = 'abandoned'
WHERE id = '00000000-0000-4000-8000-000000000281';

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      UPDATE public.book_reviews
      SET stars = 3
      WHERE user_id = '00000000-0000-4000-8000-000000000081'
        AND book_id = '00000000-0000-4000-8000-000000000281'
    $sql$
  ),
  'ok',
  'a participant can edit only the stars after abandoning the book'
);

RESET ROLE;

SELECT is(
  (
    SELECT reading_status::text || ':' || stars::text
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  ),
  'abandoned:3',
  'editing only the stars stores the current book status'
);

UPDATE public.books
SET status = 'paused'
WHERE id = '00000000-0000-4000-8000-000000000281';

SELECT is(
  (
    SELECT reading_status::text
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  ),
  'abandoned',
  'a later book status change does not rewrite the review'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      UPDATE public.book_reviews
      SET content = 'Pausado de novo'
      WHERE user_id = '00000000-0000-4000-8000-000000000081'
        AND book_id = '00000000-0000-4000-8000-000000000281'
    $sql$
  ),
  'P0001',
  'a participant cannot edit the review after the book leaves finished or abandoned'
);

RESET ROLE;

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000083',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000083',
        '00000000-0000-4000-8000-000000000282',
        3,
        'Não participo'
      )
    $sql$
  ),
  '42501',
  'someone who does not participate cannot publish'
);

RESET ROLE;

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000081',
        '00000000-0000-4000-8000-000000000282',
        4,
        'Leitura em grupo'
      )
    $sql$
  ),
  'ok',
  'a participant can publish on a collective book'
);

RESET ROLE;

SELECT is(
  (
    SELECT stars
    FROM public.book_reading_ratings
    WHERE user_id = '00000000-0000-4000-8000-000000000081'
      AND book_id = '00000000-0000-4000-8000-000000000282'
  ),
  4::smallint,
  'publishing a finished review with stars writes the private rating'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000083',
    $sql$
      INSERT INTO public.book_review_comments (review_id, user_id, content)
      SELECT id, '00000000-0000-4000-8000-000000000083', 'Vi a sala'
      FROM public.book_reviews
      WHERE book_id = '00000000-0000-4000-8000-000000000282'
    $sql$
  ),
  'ok',
  'a collective review is visible to someone who does not follow the author'
);

RESET ROLE;

SELECT pg_temp.review_as(
  '00000000-0000-4000-8000-000000000083',
  $sql$
    INSERT INTO public.book_review_comments (review_id, user_id, content)
    SELECT id, '00000000-0000-4000-8000-000000000083', 'Não deveria ver'
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000281'
  $sql$
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.book_review_comments AS c
    JOIN public.book_reviews AS r ON r.id = c.review_id
    WHERE r.book_id = '00000000-0000-4000-8000-000000000281'
      AND c.user_id = '00000000-0000-4000-8000-000000000083'
  ),
  0,
  'a solo review stays hidden from someone who does not follow the author'
);

RESET ROLE;

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000082',
    $sql$
      INSERT INTO public.book_review_reactions (review_id, user_id, reaction)
      SELECT id, '00000000-0000-4000-8000-000000000082', 'like'
      FROM public.book_reviews
      WHERE book_id = '00000000-0000-4000-8000-000000000281'
    $sql$
  ),
  'ok',
  'a follower can react to a solo review'
);

RESET ROLE;

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_review_reactions (review_id, user_id, reaction)
      SELECT id, '00000000-0000-4000-8000-000000000081', 'like'
      FROM public.book_reviews
      WHERE book_id = '00000000-0000-4000-8000-000000000281'
    $sql$
  ) <> 'ok',
  true,
  'the author cannot react to their own review'
);

RESET ROLE;

INSERT INTO public.book_reading_ratings (user_id, book_id, stars)
VALUES (
  '00000000-0000-4000-8000-000000000081',
  '00000000-0000-4000-8000-000000000282',
  2
)
ON CONFLICT (user_id, book_id)
DO UPDATE SET stars = EXCLUDED.stars;

SELECT is(
  (
    SELECT stars
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000282'
      AND user_id = '00000000-0000-4000-8000-000000000081'
  ),
  2::smallint,
  'saving the private rating updates the review stars'
);

SELECT is(
  (
    SELECT reading_status::text
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000282'
      AND user_id = '00000000-0000-4000-8000-000000000081'
  ),
  'finished',
  'saving the private rating keeps the stored review status'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000082',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000082',
        '00000000-0000-4000-8000-000000000282',
        NULL,
        'Li junto'
      )
    $sql$
  ),
  'ok',
  'a participant can publish a finished review without stars'
);

RESET ROLE;

INSERT INTO public.book_reading_ratings (user_id, book_id, stars)
VALUES (
  '00000000-0000-4000-8000-000000000082',
  '00000000-0000-4000-8000-000000000282',
  5
);

SELECT is(
  (
    SELECT stars
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000282'
      AND user_id = '00000000-0000-4000-8000-000000000082'
  ),
  NULL,
  'saving the private rating leaves a starless review without stars'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000081',
        '00000000-0000-4000-8000-000000000284',
        4,
        'Paramos juntos'
      )
    $sql$
  ),
  'ok',
  'a participant can publish a starred review while the shared book is abandoned'
);

RESET ROLE;

SELECT pg_temp.review_as(
  '00000000-0000-4000-8000-000000000082',
  $sql$
    UPDATE public.books
    SET status = 'finished'
    WHERE id = '00000000-0000-4000-8000-000000000284'
  $sql$
);

RESET ROLE;

SELECT is(
  (
    SELECT stars
    FROM public.book_reading_ratings
    WHERE user_id = '00000000-0000-4000-8000-000000000081'
      AND book_id = '00000000-0000-4000-8000-000000000284'
  ),
  4::smallint,
  'finishing a shared book copies the other reviewer stars into the private rating'
);

SELECT is(
  pg_temp.review_as(
    '00000000-0000-4000-8000-000000000081',
    $sql$
      INSERT INTO public.book_reviews (user_id, book_id, stars, content)
      VALUES (
        '00000000-0000-4000-8000-000000000081',
        '00000000-0000-4000-8000-000000000283',
        NULL,
        'Parei no meio'
      )
    $sql$
  ),
  'ok',
  'a participant can publish an abandoned review without stars'
);

RESET ROLE;

SELECT is(
  (
    SELECT stars IS NULL AND reading_status::text = 'abandoned'
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000283'
  ),
  true,
  'an abandoned review can be stored without stars'
);

SELECT is(
  (
    SELECT count(*)::integer
    FROM public.book_reading_ratings
    WHERE book_id = '00000000-0000-4000-8000-000000000283'
  ),
  0,
  'an abandoned review does not write a private rating'
);

DO $$
DECLARE
  v_rejected boolean := false;
BEGIN
  BEGIN
  WITH root AS (
    INSERT INTO public.book_review_comments (review_id, user_id, content)
    SELECT id, '00000000-0000-4000-8000-000000000082', 'Comentário'
    FROM public.book_reviews
    WHERE book_id = '00000000-0000-4000-8000-000000000282'
    RETURNING id, review_id
  ),
  reply AS (
    INSERT INTO public.book_review_comments (review_id, user_id, parent_id, content)
    SELECT review_id, '00000000-0000-4000-8000-000000000082', id, 'Resposta'
    FROM root
    RETURNING id, review_id
  )
  INSERT INTO public.book_review_comments (review_id, user_id, parent_id, content)
  SELECT review_id, '00000000-0000-4000-8000-000000000082', id, 'Resposta da resposta'
  FROM reply;
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      v_rejected := true;
  END;

  IF NOT v_rejected THEN
    RAISE EXCEPTION 'nested reply was accepted' USING ERRCODE = 'P0002';
  END IF;
END $$;

SELECT pass('a reply to a reply is rejected');

ROLLBACK;
