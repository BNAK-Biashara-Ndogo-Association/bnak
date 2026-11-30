CREATE TABLE public.kenya_kyc_drafts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id uuid NOT NULL,
  tier text NOT NULL,
  step smallint NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 2),
  values jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kenya_kyc_drafts TO authenticated;
GRANT ALL ON public.kenya_kyc_drafts TO service_role;
ALTER TABLE public.kenya_kyc_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Applicants read their own Kenya KYC draft" ON public.kenya_kyc_drafts
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Applicants save their own Kenya KYC draft" ON public.kenya_kyc_drafts
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Applicants update their own Kenya KYC draft" ON public.kenya_kyc_drafts
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Applicants delete their own Kenya KYC draft" ON public.kenya_kyc_drafts
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE UNIQUE INDEX membership_one_pending_application_per_account
  ON public.membership_applications(user_id)
  WHERE payment_status = 'pending';

ALTER TABLE public.membership_applications DROP CONSTRAINT membership_applications_status_check;
ALTER TABLE public.membership_applications ADD CONSTRAINT membership_applications_status_check
  CHECK (status IN ('new','reviewed','approved','declined','under_review','info_requested','verified','rejected'));

CREATE OR REPLACE FUNCTION public.assign_bnak_member_number() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE assigned text;
BEGIN
  IF NEW.user_id IS NULL OR NEW.payment_status <> 'recorded' OR NEW.bnak_member_number IS NOT NULL THEN
    RETURN NEW;
  END IF;
  SELECT bnak_member_number INTO assigned FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
  IF assigned IS NULL THEN
    assigned := 'BNAK-M' || lpad(nextval('public.bnak_membership_seq')::text, 6, '0');
    UPDATE public.profiles SET bnak_member_number = assigned WHERE id = NEW.user_id;
  END IF;
  NEW.bnak_member_number := assigned;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_bnak_member_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_bnak_member_number() TO service_role;
CREATE TRIGGER assign_bnak_member_number_on_payment
  BEFORE UPDATE OF payment_status ON public.membership_applications
  FOR EACH ROW EXECUTE FUNCTION public.assign_bnak_member_number();

UPDATE public.membership_applications
SET status = 'verified',
    reviewed_at = COALESCE(reviewed_at, now()),
    review_notes = COALESCE(review_notes, 'Activated after complete KYC submission and verified Daraja payment.')
WHERE payment_status = 'recorded' AND status = 'new'
  AND id_front_path IS NOT NULL
  AND (id_back_path IS NOT NULL OR id_type = 'Passport');

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(
  p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text,
  p_receipt text DEFAULT NULL::text, p_transaction_date timestamp with time zone DEFAULT NULL::timestamp with time zone
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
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
    IF v_payment.purpose = 'membership' AND v_payment.membership_action = 'upgrade' THEN
      UPDATE public.membership_applications SET membership_type = v_payment.target_membership_type,
        payment_amount = COALESCE(payment_amount, 0) + v_payment.amount, payment_reference = p_receipt
      WHERE id = v_payment.membership_application_id
        AND public.membership_rank(v_payment.target_membership_type) > public.membership_rank(membership_type);
    ELSIF v_payment.purpose = 'membership' AND v_payment.membership_action = 'coordinator' THEN
      UPDATE public.membership_applications SET is_coordinator = true,
        coordinator_started_at = CASE WHEN coordinator_expires_at IS NULL OR coordinator_expires_at < now() THEN now() ELSE coordinator_started_at END,
        coordinator_expires_at = GREATEST(COALESCE(coordinator_expires_at, now()), now()) + interval '12 months'
      WHERE id = v_payment.membership_application_id;
    ELSIF v_payment.purpose = 'membership' THEN
      UPDATE public.membership_applications SET payment_status = 'recorded', payment_amount = v_payment.amount,
        payment_method = 'mpesa', payment_reference = p_receipt, payment_recorded_by = NULL, payment_recorded_at = now(),
        status = 'verified', reviewed_at = COALESCE(reviewed_at, now()),
        review_notes = COALESCE(review_notes, 'Activated after complete KYC submission and verified Daraja payment.'),
        membership_started_at = CASE WHEN membership_expires_at IS NULL OR membership_expires_at < now() THEN now() ELSE membership_started_at END,
        membership_expires_at = GREATEST(COALESCE(membership_expires_at, now()), now()) + interval '12 months'
      WHERE id = v_payment.membership_application_id
        AND id_front_path IS NOT NULL
        AND (id_back_path IS NOT NULL OR id_type = 'Passport');
    ELSIF v_payment.purpose = 'eac' THEN
      UPDATE public.eac_kyc_applications SET payment_status = 'recorded', payment_reference = p_receipt, updated_at = now()
      WHERE id = v_payment.eac_application_id;
    ELSIF v_payment.purpose = 'monday' THEN
      UPDATE public.biashara_monday_registrations SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now()
      WHERE id = v_payment.monday_registration_id;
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
END;
$$;
REVOKE ALL ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) TO service_role;
COMMENT ON TABLE public.kenya_kyc_drafts IS 'Private owner-scoped Kenya KYC work in progress. One stable application ID prevents duplicate submissions across retries and devices.';