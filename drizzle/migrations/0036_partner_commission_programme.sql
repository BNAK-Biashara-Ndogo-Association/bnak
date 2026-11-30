ALTER TABLE public.partner_applications
ADD COLUMN commission_requested boolean NOT NULL DEFAULT false,
ADD COLUMN commission_products text,
ADD COLUMN commission_customers text,
ADD COLUMN commission_location text,
ADD COLUMN commission_type text,
ADD COLUMN commission_amount numeric,
ADD COLUMN commission_conditions text,
ADD COLUMN commission_verification text,
ADD COLUMN commission_payment_arrangements text,
ADD COLUMN commission_status text NOT NULL DEFAULT 'not_requested',
ADD COLUMN commission_review_notes text,
ADD COLUMN commission_reviewed_by uuid,
ADD COLUMN commission_reviewed_at timestamptz;
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_commission_valid CHECK (
(NOT commission_requested AND commission_status = 'not_requested' AND commission_products IS NULL AND commission_customers IS NULL AND commission_location IS NULL AND commission_type IS NULL AND commission_amount IS NULL AND commission_conditions IS NULL AND commission_verification IS NULL AND commission_payment_arrangements IS NULL)
OR (commission_requested AND commission_status IN ('pending','approved','rejected') AND length(trim(commission_products)) BETWEEN 1 AND 1000 AND commission_products IS NOT NULL AND length(trim(commission_customers)) BETWEEN 1 AND 1000 AND commission_customers IS NOT NULL AND length(trim(commission_location)) BETWEEN 1 AND 1000 AND commission_location IS NOT NULL AND commission_type IN ('percentage','fixed') AND commission_type IS NOT NULL AND commission_amount > 0 AND commission_amount IS NOT NULL AND (commission_type <> 'percentage' OR commission_amount <= 100) AND length(trim(commission_conditions)) BETWEEN 1 AND 1000 AND commission_conditions IS NOT NULL AND length(trim(commission_verification)) BETWEEN 1 AND 1000 AND commission_verification IS NOT NULL AND length(trim(commission_payment_arrangements)) BETWEEN 1 AND 1000 AND commission_payment_arrangements IS NOT NULL));
ALTER TABLE public.partner_applications ADD CONSTRAINT partner_commission_review_audit CHECK (commission_status NOT IN ('approved','rejected') OR (commission_reviewed_by IS NOT NULL AND commission_reviewed_at IS NOT NULL));
ALTER POLICY "Owners create unpaid partner applications" ON public.partner_applications WITH CHECK ((select auth.uid()) = user_id AND payment_status = 'pending' AND payment_reference IS NULL AND paid_at IS NULL AND commission_status = CASE WHEN commission_requested THEN 'pending' ELSE 'not_requested' END AND commission_reviewed_by IS NULL AND commission_reviewed_at IS NULL AND commission_review_notes IS NULL);
CREATE OR REPLACE FUNCTION public.review_partner_commission(p_id uuid, p_status text, p_notes text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE reviewed_id uuid;
BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501'; END IF;
IF p_status IS NULL OR p_status NOT IN ('pending','approved','rejected') OR length(p_notes) > 2000 THEN RAISE EXCEPTION 'Invalid review'; END IF;
UPDATE public.partner_applications SET commission_status = p_status, commission_review_notes = nullif(trim(p_notes), ''), commission_reviewed_by = auth.uid(), commission_reviewed_at = now() WHERE id = p_id AND commission_requested RETURNING id INTO reviewed_id;
IF reviewed_id IS NULL THEN RAISE EXCEPTION 'Commission proposal not found'; END IF;
RETURN reviewed_id;
END; $$;
REVOKE ALL ON FUNCTION public.review_partner_commission(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_partner_commission(uuid,text,text) TO authenticated;
COMMENT ON FUNCTION public.review_partner_commission(uuid,text,text) IS 'Admin-only audited commission approval; independent from partner payment confirmation.';