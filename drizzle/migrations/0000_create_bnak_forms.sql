CREATE TABLE public.membership_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  county TEXT NOT NULL,
  business_type TEXT NOT NULL,
  membership_type TEXT NOT NULL DEFAULT 'individual',
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT membership_applications_status_check CHECK (status IN ('new','reviewed','approved','declined')),
  CONSTRAINT membership_applications_membership_check CHECK (membership_type IN ('individual','business','sacco','partner'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.membership_applications TO authenticated;
GRANT INSERT ON public.membership_applications TO anon;
GRANT ALL ON public.membership_applications TO service_role;

ALTER TABLE public.membership_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anonymous visitors can submit member applications"
ON public.membership_applications
FOR INSERT
TO anon, authenticated
WITH CHECK (status = 'new');

CREATE POLICY "Signed-in staff can read member applications"
ON public.membership_applications
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Signed-in staff can update member applications"
ON public.membership_applications
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE TABLE public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contact_messages_status_check CHECK (status IN ('new','read','replied','closed'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_messages TO authenticated;
GRANT INSERT ON public.contact_messages TO anon;
GRANT ALL ON public.contact_messages TO service_role;

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anonymous visitors can send contact messages"
ON public.contact_messages
FOR INSERT
TO anon, authenticated
WITH CHECK (status = 'new');

CREATE POLICY "Signed-in staff can read contact messages"
ON public.contact_messages
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Signed-in staff can update contact messages"
ON public.contact_messages
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);