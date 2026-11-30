CREATE TABLE public.eac_kyc_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reference text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  nationality_country text NOT NULL,
  region text NOT NULL,
  town text NOT NULL,
  id_type text NOT NULL,
  id_number text,
  business_name text NOT NULL,
  business_type text NOT NULL,
  kenya_county text NOT NULL,
  kenya_location text NOT NULL,
  branches integer NOT NULL DEFAULT 1 CHECK (branches BETWEEN 1 AND 500),
  years_operating numeric,
  documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  documents_missing boolean NOT NULL DEFAULT false,
  documents_note text,
  recommended_package text NOT NULL CHECK (recommended_package IN ('basic','standard','above_standard')),
  package text NOT NULL CHECK (package IN ('basic','standard','above_standard')),
  fee integer NOT NULL CHECK (fee > 0),
  disclaimer_accepted boolean NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  payment_status text NOT NULL DEFAULT 'pending',
  payment_reference text,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.eac_kyc_applications TO authenticated;
GRANT UPDATE (status, admin_notes, updated_at) ON public.eac_kyc_applications TO authenticated;
GRANT ALL ON public.eac_kyc_applications TO service_role;
ALTER TABLE public.eac_kyc_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Applicants read own EAC applications" ON public.eac_kyc_applications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Applicants submit EAC applications" ON public.eac_kyc_applications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'submitted' AND payment_status = 'pending' AND payment_reference IS NULL AND admin_notes IS NULL AND disclaimer_accepted = true);
CREATE POLICY "Administrators read EAC applications" ON public.eac_kyc_applications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Administrators review EAC applications" ON public.eac_kyc_applications FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX eac_kyc_applications_user_idx ON public.eac_kyc_applications(user_id, created_at DESC);

ALTER TABLE public.mpesa_payments ADD COLUMN eac_application_id uuid REFERENCES public.eac_kyc_applications(id) ON DELETE CASCADE;
ALTER TABLE public.mpesa_payments DROP CONSTRAINT IF EXISTS mpesa_payments_purpose_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_purpose_check CHECK (purpose IN ('membership','event','eac'));
ALTER TABLE public.mpesa_payments DROP CONSTRAINT mpesa_payments_target_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_target_check CHECK (
  (purpose = 'membership' AND membership_application_id IS NOT NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'event' AND event_registration_id IS NOT NULL AND membership_application_id IS NULL AND eac_application_id IS NULL AND user_id IS NULL)
  OR (purpose = 'eac' AND eac_application_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND user_id IS NOT NULL)
);
CREATE INDEX mpesa_payments_eac_idx ON public.mpesa_payments(eac_application_id, created_at DESC);
CREATE POLICY "Applicants read own EAC payments" ON public.mpesa_payments FOR SELECT TO authenticated USING (purpose = 'eac' AND user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(
  p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text,
  p_receipt text DEFAULT NULL, p_transaction_date timestamptz DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_payment public.mpesa_payments%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.mpesa_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.checkout_request_id IS DISTINCT FROM p_checkout_request_id THEN RETURN false; END IF;
  IF v_payment.status = 'paid' THEN RETURN true; END IF;
  IF p_result_code = 0 THEN
    IF p_receipt IS NULL OR length(trim(p_receipt)) < 3 THEN RAISE EXCEPTION 'A verified M-Pesa receipt is required'; END IF;
    UPDATE public.mpesa_payments SET status = 'paid', result_code = 0, result_description = p_result_description,
      mpesa_receipt_number = p_receipt, transaction_date = p_transaction_date, completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
    IF v_payment.purpose = 'membership' THEN
      UPDATE public.membership_applications SET payment_status = 'recorded', payment_amount = v_payment.amount,
        payment_method = 'mpesa', payment_reference = p_receipt, payment_recorded_by = NULL, payment_recorded_at = now()
      WHERE id = v_payment.membership_application_id;
    ELSIF v_payment.purpose = 'eac' THEN
      UPDATE public.eac_kyc_applications SET payment_status = 'recorded', payment_reference = p_receipt, updated_at = now()
      WHERE id = v_payment.eac_application_id;
    ELSE
      UPDATE public.event_registrations SET status = 'confirmed' WHERE id = v_payment.event_registration_id AND status = 'pending_payment';
    END IF;
  ELSE
    UPDATE public.mpesa_payments SET
      status = CASE WHEN p_result_code = 1032 THEN 'cancelled' WHEN p_result_code = 1037 THEN 'timeout' ELSE 'failed' END,
      result_code = p_result_code, result_description = p_result_description, completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) TO service_role;