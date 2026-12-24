ALTER TABLE public.book_reviews
  ALTER COLUMN stars DROP NOT NULL;

ALTER TABLE public.book_reviews
  DROP CONSTRAINT IF EXISTS book_reviews_stars_check;

ALTER TABLE public.book_reviews
  ADD CONSTRAINT book_reviews_stars_check CHECK (
    stars IS NULL OR (stars >= 1 AND stars <= 5)
  );

CREATE OR REPLACE FUNCTION public.book_reviews_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_status public.book_status;
BEGIN
  SELECT b.status
  INTO v_status
  FROM public.books AS b
  WHERE b.id = NEW.book_id;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Livro não encontrado para a resenha.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_status IS DISTINCT FROM 'finished' AND v_status IS DISTINCT FROM 'abandoned' THEN
    RAISE EXCEPTION 'A resenha fica disponível quando a leitura está finalizada ou abandonada.'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.content := btrim(NEW.content);

  IF TG_OP = 'UPDATE'
    AND current_setting('nosso.review_stars_from_rating', true) = '1' THEN
    NEW.reading_status := OLD.reading_status;
    NEW.updated_at := OLD.updated_at;
    RETURN NEW;
  END IF;

  NEW.reading_status := v_status;

  IF TG_OP = 'UPDATE' AND (
    NEW.content IS DISTINCT FROM OLD.content
    OR NEW.stars IS DISTINCT FROM OLD.stars
  ) THEN
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.book_reading_ratings_sync_review_stars()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('nosso.review_stars_from_rating', '1', true);

  UPDATE public.book_reviews
  SET stars = NEW.stars
  WHERE user_id = NEW.user_id
    AND book_id = NEW.book_id
    AND stars IS NOT NULL
    AND stars IS DISTINCT FROM NEW.stars;

  PERFORM set_config('nosso.review_stars_from_rating', '0', true);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.book_reviews_sync_rating_stars()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_status public.book_status;
BEGIN
  SELECT b.status
  INTO v_status
  FROM public.books AS b
  WHERE b.id = NEW.book_id;

  IF v_status IS DISTINCT FROM 'finished' OR NEW.stars IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.book_reading_ratings (user_id, book_id, stars)
  VALUES (NEW.user_id, NEW.book_id, NEW.stars)
  ON CONFLICT (user_id, book_id)
  DO UPDATE SET stars = EXCLUDED.stars
  WHERE public.book_reading_ratings.stars IS DISTINCT FROM EXCLUDED.stars;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS book_reviews_sync_rating_stars ON public.book_reviews;

CREATE TRIGGER book_reviews_sync_rating_stars
  AFTER INSERT OR UPDATE OF stars ON public.book_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.book_reviews_sync_rating_stars();

CREATE OR REPLACE FUNCTION public.books_sync_review_rating_on_finish()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'finished' OR OLD.status IS NOT DISTINCT FROM 'finished' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.book_reading_ratings (user_id, book_id, stars)
  SELECT r.user_id, r.book_id, r.stars
  FROM public.book_reviews AS r
  WHERE r.book_id = NEW.id
    AND r.stars IS NOT NULL
  ON CONFLICT (user_id, book_id)
  DO UPDATE SET stars = EXCLUDED.stars
  WHERE public.book_reading_ratings.stars IS DISTINCT FROM EXCLUDED.stars;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.books_sync_review_rating_on_finish() FROM PUBLIC;

DROP TRIGGER IF EXISTS books_sync_review_rating_on_finish ON public.books;

CREATE TRIGGER books_sync_review_rating_on_finish
  AFTER UPDATE OF status ON public.books
  FOR EACH ROW
  EXECUTE FUNCTION public.books_sync_review_rating_on_finish();
