CREATE SEQUENCE IF NOT EXISTS public.member_number_seq START 500001;
ALTER TABLE public.membership_applications
  ADD COLUMN IF NOT EXISTS member_number bigint UNIQUE DEFAULT nextval('public.member_number_seq'),
  ADD COLUMN IF NOT EXISTS id_number text,
  ADD COLUMN IF NOT EXISTS constituency text,
  ADD COLUMN IF NOT EXISTS ward text,
  ADD COLUMN IF NOT EXISTS estate text,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS age_group text;
ALTER TABLE public.membership_applications DROP CONSTRAINT IF EXISTS membership_applications_membership_type_check;
ALTER TABLE public.membership_applications ADD CONSTRAINT membership_applications_membership_type_check
  CHECK (membership_type IN ('individual','coordinator','business','sacco','partner'));
GRANT USAGE ON SEQUENCE public.member_number_seq TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.member_number_for(_id uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT member_number FROM public.membership_applications
  WHERE id = _id AND created_at > now() - interval '10 minutes'
$$;
GRANT EXECUTE ON FUNCTION public.member_number_for(uuid) TO anon, authenticated;

CREATE TABLE public.loan_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  member_number text,
  id_number text NOT NULL,
  phone text NOT NULL,
  county text NOT NULL,
  business_name text NOT NULL,
  monthly_sales numeric NOT NULL,
  amount numeric NOT NULL,
  months int NOT NULL,
  purpose text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.loan_applications TO anon;
GRANT SELECT, INSERT, UPDATE ON public.loan_applications TO authenticated;
GRANT ALL ON public.loan_applications TO service_role;
ALTER TABLE public.loan_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can submit loan applications" ON public.loan_applications FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
CREATE POLICY "Staff can read loan applications" ON public.loan_applications FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff can update loan applications" ON public.loan_applications FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.agent_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  id_number text NOT NULL,
  phone text NOT NULL,
  county text NOT NULL,
  location text NOT NULL,
  shop_type text NOT NULL,
  float_amount text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.agent_applications TO anon;
GRANT SELECT, INSERT, UPDATE ON public.agent_applications TO authenticated;
GRANT ALL ON public.agent_applications TO service_role;
ALTER TABLE public.agent_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can submit agent applications" ON public.agent_applications FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
CREATE POLICY "Staff can read agent applications" ON public.agent_applications FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff can update agent applications" ON public.agent_applications FOR UPDATE TO authenticated USING (true) WITH CHECK (true);