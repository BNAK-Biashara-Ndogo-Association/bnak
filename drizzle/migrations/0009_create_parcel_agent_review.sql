CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Account holders read their own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

CREATE TABLE public.parcel_agent_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  county text NOT NULL,
  constituency text NOT NULL,
  ward text NOT NULL,
  location text NOT NULL,
  business_name text,
  premises_type text NOT NULL,
  service_type text NOT NULL CHECK (service_type IN ('pickup', 'delivery', 'both')),
  operating_hours text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'approved', 'rejected', 'info_requested')),
  admin_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.parcel_agent_applications TO anon;
GRANT SELECT, INSERT, UPDATE ON public.parcel_agent_applications TO authenticated;
GRANT ALL ON public.parcel_agent_applications TO service_role;
ALTER TABLE public.parcel_agent_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors submit parcel agent applications"
ON public.parcel_agent_applications FOR INSERT TO anon, authenticated
WITH CHECK (status = 'new' AND admin_notes IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL);
CREATE POLICY "Administrators read parcel agent applications"
ON public.parcel_agent_applications FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Administrators review parcel agent applications"
ON public.parcel_agent_applications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX parcel_agent_applications_location_idx ON public.parcel_agent_applications (county, constituency, ward);
CREATE INDEX parcel_agent_applications_status_idx ON public.parcel_agent_applications (status, created_at DESC);

CREATE TABLE public.parcel_agent_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.parcel_agent_applications(id) ON DELETE CASCADE,
  recipient_phone text NOT NULL,
  template_name text NOT NULL DEFAULT 'bnak_parcel_agent_approved',
  provider_message_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'sent', 'delivered', 'read', 'failed')),
  error text,
  delivery_errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  accepted_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.parcel_agent_notifications TO authenticated;
GRANT ALL ON public.parcel_agent_notifications TO service_role;
ALTER TABLE public.parcel_agent_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read parcel agent notifications"
ON public.parcel_agent_notifications FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX parcel_agent_notifications_application_idx ON public.parcel_agent_notifications (application_id, created_at DESC);

CREATE TABLE public.whatsapp_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id text NOT NULL UNIQUE,
  event text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processing_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.whatsapp_webhook_events TO service_role;
ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX whatsapp_webhook_events_retry_idx ON public.whatsapp_webhook_events (next_attempt_at, received_at) WHERE processed_at IS NULL;
