CREATE OR REPLACE FUNCTION public.review_partner_directory(
  p_id uuid,
  p_status text,
  p_expires_at text,
  p_notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expires_at timestamptz;
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF p_status NOT IN ('pending','approved','inactive','withdrawn') THEN
    RAISE EXCEPTION 'Invalid partnership status';
  END IF;
  v_expires_at := NULLIF(p_expires_at, '')::timestamptz;
  IF p_status = 'approved' AND NOT EXISTS (
    SELECT 1 FROM public.partner_applications
    WHERE id = p_id AND payment_status = 'paid'
  ) THEN
    RAISE EXCEPTION 'A verified partnership payment is required before approval';
  END IF;
  IF p_status = 'approved' AND v_expires_at IS NOT NULL AND v_expires_at <= now() THEN
    RAISE EXCEPTION 'An approved partnership expiry must be in the future';
  END IF;

  UPDATE public.partner_applications
  SET partnership_status = p_status,
    partnership_expires_at = v_expires_at,
    partnership_review_notes = NULLIF(btrim(p_notes), ''),
    partnership_reviewed_by = (SELECT auth.uid()),
    partnership_reviewed_at = now()
  WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Partner registration not found'; END IF;
  RETURN p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_directory(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_partner_directory(uuid,text,text,text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.review_partner_directory(uuid,text,timestamptz,text) FROM PUBLIC, anon, authenticated, service_role;