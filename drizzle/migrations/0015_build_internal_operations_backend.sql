ALTER TABLE public.membership_applications
  ADD COLUMN review_notes text,
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN payment_amount integer,
  ADD COLUMN payment_method text,
  ADD COLUMN payment_reference text,
  ADD COLUMN payment_recorded_by uuid,
  ADD COLUMN payment_recorded_at timestamptz;

ALTER TABLE public.loan_applications
  ADD COLUMN review_notes text,
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN reviewed_at timestamptz;

GRANT SELECT ON public.membership_applications TO authenticated;
GRANT UPDATE (status, review_notes, reviewed_by, reviewed_at, payment_status, payment_amount, payment_method, payment_reference, payment_recorded_by, payment_recorded_at) ON public.membership_applications TO authenticated;
GRANT ALL ON public.membership_applications TO service_role;

GRANT SELECT ON public.loan_applications TO authenticated;
GRANT UPDATE (status, review_notes, reviewed_by, reviewed_at) ON public.loan_applications TO authenticated;
GRANT ALL ON public.loan_applications TO service_role;

GRANT SELECT ON public.contact_messages TO authenticated;
GRANT UPDATE (status) ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;

GRANT SELECT ON public.event_registrations TO authenticated;
GRANT UPDATE (status) ON public.event_registrations TO authenticated;
GRANT ALL ON public.event_registrations TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.event_fee_settings TO authenticated;
GRANT ALL ON public.event_fee_settings TO service_role;

CREATE POLICY "Administrators read membership applications"
ON public.membership_applications FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators review membership applications"
ON public.membership_applications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators read loan applications"
ON public.loan_applications FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators review loan applications"
ON public.loan_applications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators read contact messages"
ON public.contact_messages FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators handle contact messages"
ON public.contact_messages FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators read event registrations"
ON public.event_registrations FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators update event registrations"
ON public.event_registrations FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators read all event fee settings"
ON public.event_fee_settings FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators publish event fee settings"
ON public.event_fee_settings FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators update event fee settings"
ON public.event_fee_settings FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Administrators read private KYC documents"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'kyc-docs' AND public.has_role(auth.uid(), 'admin'::public.app_role));