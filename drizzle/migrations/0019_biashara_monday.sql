CREATE TABLE public.biashara_monday_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_date date NOT NULL UNIQUE,
  topic text NOT NULL,
  summary text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biashara_monday_is_monday CHECK (extract(isodow FROM session_date) = 1)
);
GRANT SELECT ON public.biashara_monday_sessions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.biashara_monday_sessions TO authenticated;
GRANT ALL ON public.biashara_monday_sessions TO service_role;
ALTER TABLE public.biashara_monday_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads published Monday sessions" ON public.biashara_monday_sessions FOR SELECT TO anon, authenticated USING (published OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins manage Monday sessions" ON public.biashara_monday_sessions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TABLE public.biashara_monday_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id uuid NOT NULL REFERENCES public.biashara_monday_sessions(id) ON DELETE RESTRICT,
  reference text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  fee integer NOT NULL DEFAULT 1000 CHECK (fee = 1000),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid')),
  payment_reference text,
  paid_at timestamptz,
  attended boolean NOT NULL DEFAULT false,
  attended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, session_id)
);
GRANT SELECT, INSERT ON public.biashara_monday_registrations TO authenticated;
GRANT UPDATE (attended, attended_at) ON public.biashara_monday_registrations TO authenticated;
GRANT ALL ON public.biashara_monday_registrations TO service_role;
ALTER TABLE public.biashara_monday_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read own Monday registrations" ON public.biashara_monday_registrations FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Participants register for Monday" ON public.biashara_monday_registrations FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND payment_status = 'pending' AND payment_reference IS NULL AND paid_at IS NULL AND attended = false AND attended_at IS NULL);
CREATE POLICY "Admins mark Monday attendance" ON public.biashara_monday_registrations FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TABLE public.biashara_monday_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.biashara_monday_sessions(id) ON DELETE CASCADE,
  title text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('notes','guide','template','exercise')),
  storage_path text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.biashara_monday_materials TO authenticated;
GRANT ALL ON public.biashara_monday_materials TO service_role;
ALTER TABLE public.biashara_monday_materials ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_paid_monday_session(_user_id uuid, _session_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.biashara_monday_registrations WHERE user_id = _user_id AND session_id = _session_id AND payment_status = 'paid')
$$;
REVOKE ALL ON FUNCTION public.has_paid_monday_session(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_paid_monday_session(uuid, uuid) TO authenticated, service_role;

CREATE POLICY "Paid participants read Monday materials" ON public.biashara_monday_materials FOR SELECT TO authenticated
  USING (public.has_paid_monday_session(auth.uid(), session_id) OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins add Monday materials" ON public.biashara_monday_materials FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins remove Monday materials" ON public.biashara_monday_materials FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Paid participants download Monday files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'biashara-monday' AND (public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.biashara_monday_materials m WHERE m.storage_path = storage.objects.name AND public.has_paid_monday_session(auth.uid(), m.session_id))));
CREATE POLICY "Admins upload Monday files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'biashara-monday' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins delete Monday files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'biashara-monday' AND public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER TABLE public.mpesa_payments ADD COLUMN monday_registration_id uuid REFERENCES public.biashara_monday_registrations(id) ON DELETE CASCADE;
ALTER TABLE public.mpesa_payments DROP CONSTRAINT IF EXISTS mpesa_payments_purpose_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_purpose_check CHECK (purpose IN ('membership','event','eac','monday'));
ALTER TABLE public.mpesa_payments DROP CONSTRAINT mpesa_payments_target_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_target_check CHECK (
  (purpose = 'membership' AND membership_application_id IS NOT NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'event' AND event_registration_id IS NOT NULL AND membership_application_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND user_id IS NULL)
  OR (purpose = 'eac' AND eac_application_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND monday_registration_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'monday' AND monday_registration_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND user_id IS NOT NULL)
);
CREATE INDEX mpesa_payments_monday_idx ON public.mpesa_payments(monday_registration_id, created_at DESC);
CREATE POLICY "Participants read own Monday payments" ON public.mpesa_payments FOR SELECT TO authenticated USING (purpose = 'monday' AND user_id = auth.uid());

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
END; $$;
REVOKE ALL ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) TO service_role;

INSERT INTO public.biashara_monday_sessions (session_date, topic, summary) VALUES
 ('2026-11-30','Choosing the right business','Match a business to your skills, market and capital.'),
 ('2026-12-07','Starting with little capital','Practical ways to launch and grow on a small budget.'),
 ('2026-12-14','Marketing and pricing','Find customers and set prices that make profit.'),
 ('2026-12-21','Finance and record keeping','Track money, separate business cash and prepare for loans.'),
 ('2027-01-04','Digital business','Sell with WhatsApp, M-Pesa and social media.'),
 ('2027-01-11','Growth, skills and future careers','Plan your next move: skills, education and career choices.');