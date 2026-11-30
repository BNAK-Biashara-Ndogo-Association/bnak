CREATE TABLE public.event_fee_settings (
 event_key text PRIMARY KEY,
 is_free boolean NOT NULL DEFAULT false,
 individual_fee integer CHECK (individual_fee >= 0),
 corporate_fee integer CHECK (corporate_fee >= 0),
 group_fee integer CHECK (group_fee >= 0)
);
GRANT SELECT ON public.event_fee_settings TO anon, authenticated;
GRANT ALL ON public.event_fee_settings TO service_role;
ALTER TABLE public.event_fee_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read event fees" ON public.event_fee_settings FOR SELECT TO anon, authenticated USING (true);
CREATE TABLE public.event_registrations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_key text NOT NULL REFERENCES public.event_fee_settings(event_key),
 full_name text NOT NULL,
 email text NOT NULL,
 phone text NOT NULL,
 category text NOT NULL CHECK (category IN ('individual','corporate','group')),
 organisation text,
 attendees integer NOT NULL DEFAULT 1 CHECK (attendees BETWEEN 1 AND 1000),
 fee integer NOT NULL DEFAULT 0 CHECK (fee >= 0),
 status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending_payment','confirmed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.event_registrations TO anon, authenticated;
GRANT ALL ON public.event_registrations TO service_role;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors register for approved free events" ON public.event_registrations FOR INSERT TO anon, authenticated WITH CHECK (fee = 0 AND status = 'confirmed' AND EXISTS (SELECT 1 FROM public.event_fee_settings fees WHERE fees.event_key = event_registrations.event_key AND fees.is_free = true));
CREATE INDEX event_registrations_event_key_idx ON public.event_registrations(event_key);
COMMENT ON TABLE public.event_fee_settings IS 'Fee settings keyed by existing website event date; no universal fee. No row means fee not yet announced.';
COMMENT ON COLUMN public.event_fee_settings.group_fee IS 'Total registration fee for a group, not per attendee.';