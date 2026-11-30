CREATE TABLE public.mpesa_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL CHECK (purpose IN ('membership', 'event')),
  membership_application_id uuid REFERENCES public.membership_applications(id) ON DELETE CASCADE,
  event_registration_id uuid REFERENCES public.event_registrations(id) ON DELETE CASCADE,
  user_id uuid,
  amount integer NOT NULL CHECK (amount > 0),
  phone text NOT NULL,
  account_reference text NOT NULL,
  provider_environment text NOT NULL CHECK (provider_environment IN ('sandbox', 'production')),
  status text NOT NULL DEFAULT 'initiating' CHECK (status IN ('initiating', 'pending', 'paid', 'failed', 'cancelled', 'timeout')),
  callback_token_hash text NOT NULL,
  status_token_hash text NOT NULL,
  merchant_request_id text,
  checkout_request_id text UNIQUE,
  mpesa_receipt_number text UNIQUE,
  transaction_date timestamptz,
  result_code integer,
  result_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT mpesa_payments_target_check CHECK (
    (purpose = 'membership' AND membership_application_id IS NOT NULL AND event_registration_id IS NULL AND user_id IS NOT NULL)
    OR
    (purpose = 'event' AND event_registration_id IS NOT NULL AND membership_application_id IS NULL AND user_id IS NULL)
  )
);
GRANT SELECT ON public.mpesa_payments TO authenticated;
GRANT ALL ON public.mpesa_payments TO service_role;
ALTER TABLE public.mpesa_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own membership payments" ON public.mpesa_payments
  FOR SELECT TO authenticated
  USING (purpose = 'membership' AND user_id = auth.uid());
CREATE POLICY "Administrators read M-Pesa payments" ON public.mpesa_payments
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE INDEX mpesa_payments_membership_idx ON public.mpesa_payments(membership_application_id, created_at DESC);
CREATE INDEX mpesa_payments_event_idx ON public.mpesa_payments(event_registration_id, created_at DESC);
CREATE INDEX mpesa_payments_status_idx ON public.mpesa_payments(status, created_at);

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(
  p_payment_id uuid,
  p_checkout_request_id text,
  p_result_code integer,
  p_result_description text,
  p_receipt text DEFAULT NULL,
  p_transaction_date timestamptz DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.mpesa_payments%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.mpesa_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.checkout_request_id IS DISTINCT FROM p_checkout_request_id THEN
    RETURN false;
  END IF;
  IF v_payment.status = 'paid' THEN
    RETURN true;
  END IF;

  IF p_result_code = 0 THEN
    IF p_receipt IS NULL OR length(trim(p_receipt)) < 3 THEN
      RAISE EXCEPTION 'A verified M-Pesa receipt is required';
    END IF;
    UPDATE public.mpesa_payments SET
      status = 'paid', result_code = 0, result_description = p_result_description,
      mpesa_receipt_number = p_receipt, transaction_date = p_transaction_date,
      completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
    IF v_payment.purpose = 'membership' THEN
      UPDATE public.membership_applications SET
        payment_status = 'recorded', payment_amount = v_payment.amount,
        payment_method = 'mpesa', payment_reference = p_receipt,
        payment_recorded_by = NULL, payment_recorded_at = now()
      WHERE id = v_payment.membership_application_id;
    ELSE
      UPDATE public.event_registrations SET status = 'confirmed'
      WHERE id = v_payment.event_registration_id AND status = 'pending_payment';
    END IF;
  ELSE
    UPDATE public.mpesa_payments SET
      status = CASE WHEN p_result_code = 1032 THEN 'cancelled' WHEN p_result_code = 1037 THEN 'timeout' ELSE 'failed' END,
      result_code = p_result_code, result_description = p_result_description,
      completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) TO service_role;
COMMENT ON TABLE public.mpesa_payments IS 'Private Daraja STK Push attempts. Only verified backend processing changes payment or registration status.';