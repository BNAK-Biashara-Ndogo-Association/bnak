-- Claim IDs at account creation while allowing repeat KYC applications for the same ID.
CREATE TABLE public.signup_identity_claims (
  id_number text PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED
);
ALTER TABLE public.signup_identity_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.signup_identity_claims FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE FUNCTION public.find_signup_duplicate(p_id_number text DEFAULT NULL, p_email text DEFAULT NULL)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN p_id_number IS NOT NULL AND (
      EXISTS (SELECT 1 FROM public.signup_identity_claims WHERE id_number = upper(btrim(p_id_number)))
      OR EXISTS (SELECT 1 FROM public.membership_applications
        WHERE status NOT IN ('declined', 'rejected') AND upper(btrim(id_number)) = upper(btrim(p_id_number)))
      OR EXISTS (SELECT 1 FROM public.eac_kyc_applications
        WHERE status NOT IN ('declined', 'rejected') AND upper(btrim(id_number)) = upper(btrim(p_id_number)))
    ) THEN 'id'
    WHEN p_email IS NOT NULL AND (
      EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = lower(btrim(p_email)))
      OR EXISTS (SELECT 1 FROM public.membership_applications
        WHERE status NOT IN ('declined', 'rejected') AND lower(btrim(email)) = lower(btrim(p_email)))
      OR EXISTS (SELECT 1 FROM public.eac_kyc_applications
        WHERE status NOT IN ('declined', 'rejected') AND lower(btrim(email)) = lower(btrim(p_email)))
    ) THEN 'email'
  END;
$$;
REVOKE ALL ON FUNCTION public.find_signup_duplicate(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_signup_duplicate(text, text) TO service_role;
--> statement-breakpoint
CREATE FUNCTION public.claim_signup_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  signup_id text := upper(btrim(NEW.raw_user_meta_data->>'bnak_signup_id_number'));
BEGIN
  IF signup_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF length(signup_id) > 40 OR signup_id !~ '^[A-Z0-9]+([ -][A-Z0-9]+)*$' THEN
    RAISE EXCEPTION 'Invalid signup identity';
  END IF;
  IF public.find_signup_duplicate(signup_id) IS NOT NULL THEN
    RAISE unique_violation USING MESSAGE = 'Duplicate signup identity';
  END IF;
  INSERT INTO public.signup_identity_claims (id_number, user_id) VALUES (signup_id, NEW.id);
  -- Keep signup IDs out of Auth user metadata and tokens.
  NEW.raw_user_meta_data := NEW.raw_user_meta_data - 'bnak_signup_id_number';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_signup_identity() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER bnak_claim_signup_identity BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.claim_signup_identity();
