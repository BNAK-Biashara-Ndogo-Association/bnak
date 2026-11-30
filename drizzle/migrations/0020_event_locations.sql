CREATE TABLE public.event_locations (
  event_key text PRIMARY KEY,
  location text NOT NULL CHECK (length(trim(location)) BETWEEN 2 AND 200),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.event_locations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.event_locations TO authenticated;
GRANT ALL ON public.event_locations TO service_role;
ALTER TABLE public.event_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads event locations" ON public.event_locations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage event locations" ON public.event_locations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));