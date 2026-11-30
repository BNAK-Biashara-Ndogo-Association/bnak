ALTER TABLE public.membership_applications ADD COLUMN IF NOT EXISTS coordinator_area text, ADD COLUMN IF NOT EXISTS coordinator_role text;
CREATE OR REPLACE FUNCTION public.membership_rank(_type text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
SELECT CASE _type WHEN 'micro' THEN 1 WHEN 'coordinator' THEN 2 WHEN 'farmers' THEN 2 WHEN 'sme' THEN 3 WHEN 'startup' THEN 4 WHEN 'growth' THEN 4 WHEN 'enterprise' THEN 5 ELSE 0 END $$;
CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text, p_receipt text DEFAULT NULL::text, p_transaction_date timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
        membership_expires_at = GREATEST(COALESCE(membership_expires_at, now()), now()) + interval '12 months',
        is_coordinator = (is_coordinator OR membership_type = 'coordinator'),
        coordinator_started_at = CASE WHEN membership_type = 'coordinator' AND (coordinator_expires_at IS NULL OR coordinator_expires_at < now()) THEN now() ELSE coordinator_started_at END,
        coordinator_expires_at = CASE WHEN membership_type = 'coordinator' THEN GREATEST(COALESCE(coordinator_expires_at, now()), now()) + interval '12 months' ELSE coordinator_expires_at END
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