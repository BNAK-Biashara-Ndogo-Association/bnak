CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Account holders read their own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Account holders update their own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE OR REPLACE FUNCTION public.create_account_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone) VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', ''), coalesce(NEW.raw_user_meta_data->>'phone', ''));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.create_account_profile() FROM PUBLIC;
CREATE TRIGGER bnak_create_account_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_account_profile();
INSERT INTO public.profiles (id, full_name, phone) SELECT id, coalesce(raw_user_meta_data->>'full_name', ''), coalesce(raw_user_meta_data->>'phone', '') FROM auth.users;
ALTER TABLE public.membership_applications ADD COLUMN user_id uuid REFERENCES public.profiles(id);
CREATE INDEX membership_applications_user_id_idx ON public.membership_applications(user_id);
ALTER POLICY "Anonymous visitors can submit member applications" ON public.membership_applications TO authenticated WITH CHECK (status = 'new' AND user_id = auth.uid());
ALTER POLICY "Signed-in staff can read member applications" ON public.membership_applications TO service_role;
ALTER POLICY "Signed-in staff can update member applications" ON public.membership_applications TO service_role;
CREATE POLICY "Members read own applications" ON public.membership_applications FOR SELECT TO authenticated USING (user_id = auth.uid());
ALTER POLICY "Signed-in staff can read contact messages" ON public.contact_messages TO service_role;
ALTER POLICY "Signed-in staff can update contact messages" ON public.contact_messages TO service_role;
ALTER POLICY "Staff can read loan applications" ON public.loan_applications TO service_role;
ALTER POLICY "Staff can update loan applications" ON public.loan_applications TO service_role;
ALTER POLICY "Staff can read agent applications" ON public.agent_applications TO service_role;
ALTER POLICY "Staff can update agent applications" ON public.agent_applications TO service_role;
ALTER POLICY "Visitors can upload KYC documents" ON storage.objects TO authenticated WITH CHECK (bucket_id = 'kyc-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
ALTER POLICY "Staff can view KYC documents" ON storage.objects TO authenticated USING (bucket_id = 'kyc-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE OR REPLACE FUNCTION public.member_number_for(_id uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path = 'public' AS $$ SELECT member_number FROM public.membership_applications WHERE id = _id AND user_id = auth.uid() $$;
REVOKE EXECUTE ON FUNCTION public.member_number_for(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_number_for(uuid) TO authenticated, service_role;