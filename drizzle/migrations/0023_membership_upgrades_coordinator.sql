ALTER TABLE public.membership_applications DROP CONSTRAINT membership_applications_membership_type_check;
ALTER TABLE public.membership_applications ADD CONSTRAINT membership_applications_membership_type_check CHECK (membership_type = ANY (ARRAY['micro','farmers','sme','growth','enterprise','coordinator','individual','business','sacco','partner','basic','premium']));
ALTER TABLE public.membership_applications ADD COLUMN is_coordinator boolean NOT NULL DEFAULT false,
  ADD COLUMN coordinator_started_at timestamptz, ADD COLUMN coordinator_expires_at timestamptz;
ALTER TABLE public.mpesa_payments ADD COLUMN membership_action text NOT NULL DEFAULT 'join',
  ADD COLUMN target_membership_type text;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_membership_action_check CHECK (membership_action IN ('join','upgrade','coordinator'));

CREATE OR REPLACE FUNCTION public.membership_rank(_type text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE _type WHEN 'micro' THEN 1 WHEN 'coordinator' THEN 1 WHEN 'farmers' THEN 2 WHEN 'sme' THEN 3 WHEN 'growth' THEN 4 WHEN 'enterprise' THEN 5 ELSE 0 END $$;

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
        membership_started_at = CASE WHEN membership_expires_at IS NULL OR membership_expires_at < now() THEN now() ELSE membership_started_at END,
        membership_expires_at = GREATEST(COALESCE(membership_expires_at, now()), now()) + interval '12 months'
      WHERE id = v_payment.membership_application_id;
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
END; $function$;

CREATE OR REPLACE FUNCTION public.membership_status_for(_application_id uuid)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN a.payment_status <> 'recorded' OR a.membership_expires_at IS NULL THEN 'PENDING'
    WHEN a.membership_expires_at > now() + interval '30 days' THEN 'ACTIVE'
    WHEN EXISTS (SELECT 1 FROM public.mpesa_payments p WHERE p.membership_application_id = a.id AND p.membership_action = 'join'
      AND p.status IN ('initiating','pending') AND p.created_at > now() - interval '1 day') THEN 'PENDING_RENEWAL'
    WHEN a.membership_expires_at > now() THEN 'EXPIRING_SOON'
    ELSE 'EXPIRED' END
  FROM public.membership_applications a WHERE a.id = _application_id;
$function$;