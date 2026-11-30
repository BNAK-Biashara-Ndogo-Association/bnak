CREATE OR REPLACE FUNCTION public.kazi_listing_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));
    IF (SELECT count(*) FROM public.kazi_listings WHERE user_id = NEW.user_id) >= 5 THEN
      RAISE EXCEPTION 'A partner can have at most 5 KAZI listings';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;