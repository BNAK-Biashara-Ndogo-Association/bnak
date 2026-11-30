ALTER TABLE public.membership_applications ADD COLUMN registered_by uuid;
CREATE INDEX membership_applications_registered_by_idx ON public.membership_applications(registered_by);
CREATE POLICY "Helpers read applications they registered" ON public.membership_applications
  FOR SELECT TO authenticated USING (registered_by = auth.uid());

CREATE TABLE public.assisted_kyc_drafts (
  helper_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  application_id uuid NOT NULL,
  tier text NOT NULL,
  step smallint NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 2),
  values jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assisted_kyc_drafts TO authenticated;
GRANT ALL ON public.assisted_kyc_drafts TO service_role;
ALTER TABLE public.assisted_kyc_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Helpers read own assisted draft" ON public.assisted_kyc_drafts FOR SELECT TO authenticated USING (helper_id = auth.uid());
CREATE POLICY "Helpers create own assisted draft" ON public.assisted_kyc_drafts FOR INSERT TO authenticated WITH CHECK (helper_id = auth.uid());
CREATE POLICY "Helpers update own assisted draft" ON public.assisted_kyc_drafts FOR UPDATE TO authenticated USING (helper_id = auth.uid()) WITH CHECK (helper_id = auth.uid());
CREATE POLICY "Helpers delete own assisted draft" ON public.assisted_kyc_drafts FOR DELETE TO authenticated USING (helper_id = auth.uid());