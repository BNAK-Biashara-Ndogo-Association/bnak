ALTER TABLE public.partner_applications
  ADD COLUMN organisation_type text,
  ADD COLUMN partnership_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN partnership_expires_at timestamptz,
  ADD COLUMN partnership_review_notes text,
  ADD COLUMN partnership_reviewed_by uuid,
  ADD COLUMN partnership_reviewed_at timestamptz;

ALTER TABLE public.partner_applications
  ADD CONSTRAINT partner_organisation_type_length CHECK (organisation_type IS NULL OR char_length(btrim(organisation_type)) BETWEEN 2 AND 120),
  ADD CONSTRAINT partner_directory_status_check CHECK (partnership_status IN ('pending','approved','inactive','withdrawn'));

CREATE INDEX partner_public_directory_idx ON public.partner_applications (partnership_status, payment_status, company_name);

CREATE OR REPLACE FUNCTION public.get_public_partners()
RETURNS TABLE (
  id uuid,
  partner_name text,
  partnership_level text,
  county text,
  area_of_partnership text,
  organisation_type text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.company_name, p.tier, p.county,
    array_to_string(p.partnership_areas, ' · '), p.organisation_type
  FROM public.partner_applications p
  WHERE p.payment_status = 'paid'
    AND p.partnership_status = 'approved'
    AND (p.partnership_expires_at IS NULL OR p.partnership_expires_at > now())
  ORDER BY p.company_name ASC
  LIMIT 500;
$$;

REVOKE ALL ON FUNCTION public.get_public_partners() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_partners() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_partner_directory(
  p_id uuid,
  p_status text,
  p_expires_at timestamptz,
  p_notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF p_status NOT IN ('pending','approved','inactive','withdrawn') THEN
    RAISE EXCEPTION 'Invalid partnership status';
  END IF;
  IF p_status = 'approved' AND NOT EXISTS (
    SELECT 1 FROM public.partner_applications
    WHERE id = p_id AND payment_status = 'paid'
  ) THEN
    RAISE EXCEPTION 'A verified partnership payment is required before approval';
  END IF;
  IF p_status = 'approved' AND p_expires_at IS NOT NULL AND p_expires_at <= now() THEN
    RAISE EXCEPTION 'An approved partnership expiry must be in the future';
  END IF;

  UPDATE public.partner_applications
  SET partnership_status = p_status,
    partnership_expires_at = p_expires_at,
    partnership_review_notes = NULLIF(btrim(p_notes), ''),
    partnership_reviewed_by = (SELECT auth.uid()),
    partnership_reviewed_at = now()
  WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Partner registration not found'; END IF;
  RETURN p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_directory(uuid,text,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_partner_directory(uuid,text,timestamptz,text) TO authenticated, service_role;