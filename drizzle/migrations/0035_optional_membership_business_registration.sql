CREATE OR REPLACE FUNCTION public.validate_business_certificate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NEW.certificate_path IS NOT NULL AND NEW.certificate_path <> '' AND (NEW.user_id IS NULL OR split_part(NEW.certificate_path,'/',1) <> NEW.user_id::text OR array_length(string_to_array(NEW.certificate_path,'/'),1) <> 2) THEN RAISE EXCEPTION 'Certificate must belong to this account'; END IF;
 RETURN NEW;
END; $$;
COMMENT ON COLUMN public.membership_applications.registered_business_name IS 'Optional for every membership package';
COMMENT ON COLUMN public.membership_applications.registration_number IS 'Optional for every membership package; may be used for verification when provided';
COMMENT ON COLUMN public.membership_applications.certificate_path IS 'DEPRECATED: uploads no longer required; optional registration_number may be used for verification when provided';