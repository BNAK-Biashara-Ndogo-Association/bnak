ALTER TABLE public.parcel_agent_applications
 ADD COLUMN service_category text NOT NULL DEFAULT 'parcel' CHECK (service_category IN ('parcel','cash','both')),
 ADD COLUMN cash_service_type text CHECK (cash_service_type IN ('cash_in','cash_out','both')),
 ADD COLUMN cash_authorization_status text NOT NULL DEFAULT 'pending' CHECK (cash_authorization_status IN ('pending','authorized')),
 ADD COLUMN cash_provider_name text,
 ADD COLUMN cash_authorization_reference text,
 ADD COLUMN cash_authorized_by uuid,
 ADD COLUMN cash_authorized_at timestamptz;
COMMENT ON COLUMN public.parcel_agent_applications.service_type IS 'Parcel pickup/delivery choice; ignored for cash-only applications.';
ALTER TABLE public.parcel_agent_applications ADD CONSTRAINT agent_cash_selection CHECK ((service_category = 'parcel' AND cash_service_type IS NULL) OR (service_category IN ('cash','both') AND cash_service_type IS NOT NULL));
ALTER TABLE public.parcel_agent_applications ADD CONSTRAINT agent_cash_authorization CHECK (cash_authorization_status <> 'authorized' OR (service_category IN ('cash','both') AND status = 'approved' AND length(trim(cash_provider_name)) >= 2 AND cash_provider_name IS NOT NULL AND length(trim(cash_authorization_reference)) >= 3 AND cash_authorization_reference IS NOT NULL AND cash_authorized_by IS NOT NULL AND cash_authorized_at IS NOT NULL));
CREATE OR REPLACE FUNCTION public.reset_agent_cash_authorization() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status <> 'approved' THEN
   NEW.cash_authorization_status := 'pending';
   NEW.cash_provider_name := NULL;
   NEW.cash_authorization_reference := NULL;
   NEW.cash_authorized_by := NULL;
   NEW.cash_authorized_at := NULL;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER reset_agent_cash_authorization_before_review BEFORE UPDATE OF status ON public.parcel_agent_applications FOR EACH ROW EXECUTE FUNCTION public.reset_agent_cash_authorization();
DROP POLICY "Visitors submit parcel agent applications" ON public.parcel_agent_applications;
CREATE POLICY "Visitors submit parcel agent applications" ON public.parcel_agent_applications FOR INSERT TO anon, authenticated WITH CHECK (status = 'new' AND admin_notes IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND cash_authorization_status = 'pending' AND cash_provider_name IS NULL AND cash_authorization_reference IS NULL AND cash_authorized_by IS NULL AND cash_authorized_at IS NULL);
CREATE INDEX agent_applications_service_idx ON public.parcel_agent_applications(service_category, cash_service_type, service_type);