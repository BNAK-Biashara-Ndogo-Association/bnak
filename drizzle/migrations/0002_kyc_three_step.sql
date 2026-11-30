ALTER TABLE public.membership_applications
  ADD COLUMN IF NOT EXISTS id_type text,
  ADD COLUMN IF NOT EXISTS id_front_path text,
  ADD COLUMN IF NOT EXISTS id_back_path text,
  ADD COLUMN IF NOT EXISTS premises text,
  ADD COLUMN IF NOT EXISTS interests text[];
ALTER TABLE public.membership_applications ALTER COLUMN business_name DROP NOT NULL;
ALTER TABLE public.membership_applications DROP CONSTRAINT IF EXISTS membership_applications_membership_type_check;
ALTER TABLE public.membership_applications ADD CONSTRAINT membership_applications_membership_type_check
  CHECK (membership_type IN ('individual','coordinator','business','sacco','partner','basic','growth','premium'));
CREATE POLICY "Visitors can upload KYC documents" ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'kyc-docs');
CREATE POLICY "Staff can view KYC documents" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'kyc-docs');