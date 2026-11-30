CREATE OR REPLACE FUNCTION public.validate_business_certificate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NEW.membership_type IN ('growth','enterprise') AND (nullif(trim(NEW.registered_business_name),'') IS NULL OR nullif(trim(NEW.registration_number),'') IS NULL) THEN RAISE EXCEPTION 'Registered business name and number are required'; END IF;
 IF NEW.certificate_path IS NOT NULL AND NEW.certificate_path <> '' AND (NEW.user_id IS NULL OR split_part(NEW.certificate_path,'/',1) <> NEW.user_id::text OR array_length(string_to_array(NEW.certificate_path,'/'),1) <> 2) THEN RAISE EXCEPTION 'Certificate must belong to this account'; END IF;
 RETURN NEW;
END; $$;
COMMENT ON COLUMN public.membership_applications.certificate_path IS 'DEPRECATED: uploads no longer required; registration_number is used for verification';