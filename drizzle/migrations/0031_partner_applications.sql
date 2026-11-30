CREATE TABLE public.partner_applications (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  reference text NOT NULL UNIQUE,
  company_name text NOT NULL,
  registration_number text NOT NULL,
  contact_person text NOT NULL,
  contact_position text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  partnership_areas text[] NOT NULL CHECK (cardinality(partnership_areas) > 0),
  tier text NOT NULL CHECK (tier IN ('county','national')),
  county text,
  fee integer NOT NULL CHECK ((tier = 'county' AND fee = 6000) OR (tier = 'national' AND fee = 10000)),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid')),
  payment_reference text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (tier = 'national' OR county IS NOT NULL)
);
CREATE INDEX partner_applications_user_idx ON public.partner_applications(user_id);
GRANT SELECT, INSERT ON public.partner_applications TO authenticated;
GRANT ALL ON public.partner_applications TO service_role;
ALTER TABLE public.partner_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read partner applications" ON public.partner_applications FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR public.has_role((select auth.uid()), 'admin'::public.app_role));
CREATE POLICY "Owners create unpaid partner applications" ON public.partner_applications FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id AND payment_status = 'pending' AND payment_reference IS NULL AND paid_at IS NULL);

ALTER TABLE public.mpesa_payments ADD COLUMN partner_application_id uuid REFERENCES public.partner_applications(id);
ALTER TABLE public.mpesa_payments DROP CONSTRAINT IF EXISTS mpesa_payments_purpose_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_purpose_check CHECK (purpose IN ('membership','event','eac','monday','partner'));
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_partner_target_check CHECK (purpose <> 'partner' OR (partner_application_id IS NOT NULL AND user_id IS NOT NULL));
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_partner_only_check CHECK (purpose = 'partner' OR partner_application_id IS NULL);

DO $$ DECLARE c text; BEGIN
  SELECT conname INTO c FROM pg_constraint WHERE conrelid='public.mpesa_payments'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%monday_registration_id IS NOT NULL%';
  IF c IS NOT NULL THEN EXECUTE format('ALTER TABLE public.mpesa_payments DROP CONSTRAINT %I', c); END IF;
END $$;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_target_check CHECK (
  ((purpose = 'membership') AND (membership_application_id IS NOT NULL) AND (event_registration_id IS NULL) AND (eac_application_id IS NULL) AND (monday_registration_id IS NULL) AND (user_id IS NOT NULL))
  OR ((purpose = 'event') AND (event_registration_id IS NOT NULL) AND (membership_application_id IS NULL) AND (eac_application_id IS NULL) AND (monday_registration_id IS NULL) AND (user_id IS NULL))
  OR ((purpose = 'eac') AND (eac_application_id IS NOT NULL) AND (membership_application_id IS NULL) AND (event_registration_id IS NULL) AND (monday_registration_id IS NULL) AND (user_id IS NOT NULL))
  OR ((purpose = 'monday') AND (monday_registration_id IS NOT NULL) AND (membership_application_id IS NULL) AND (event_registration_id IS NULL) AND (eac_application_id IS NULL) AND (user_id IS NOT NULL))
  OR ((purpose = 'partner') AND (partner_application_id IS NOT NULL) AND (membership_application_id IS NULL) AND (event_registration_id IS NULL) AND (eac_application_id IS NULL) AND (monday_registration_id IS NULL) AND (user_id IS NOT NULL))
);

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text, p_receipt text DEFAULT NULL::text, p_transaction_date timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
        AND (
          (id_type = 'National ID' AND btrim(id_number) ~ '^[0-9]{6,9}$')
          OR (id_type = 'Alien ID' AND btrim(id_number) ~ '^[0-9]{1,40}$')
          OR (id_type = 'Passport' AND btrim(id_number) ~ '^[A-Za-z0-9]{1,40}$')
          OR (id_front_path IS NOT NULL AND (id_back_path IS NOT NULL OR id_type = 'Passport'))
        );
    ELSIF v_payment.purpose = 'eac' THEN
      UPDATE public.eac_kyc_applications SET payment_status = 'recorded', payment_reference = p_receipt, updated_at = now()
      WHERE id = v_payment.eac_application_id;
    ELSIF v_payment.purpose = 'monday' THEN
      UPDATE public.biashara_monday_registrations SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now()
      WHERE id = v_payment.monday_registration_id;
    ELSIF v_payment.purpose = 'partner' THEN
      UPDATE public.partner_applications SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now()
      WHERE id = v_payment.partner_application_id AND fee = v_payment.amount;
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
$function$;