ALTER TABLE public.profiles ADD COLUMN bnak_member_number text UNIQUE;
CREATE SEQUENCE public.bnak_membership_seq START 1;
ALTER TABLE public.membership_applications ADD COLUMN registered_business_name text, ADD COLUMN registration_number text, ADD COLUMN certificate_path text, ADD COLUMN bnak_member_number text;
ALTER TABLE public.membership_applications ALTER COLUMN membership_type SET DEFAULT 'micro';
CREATE OR REPLACE FUNCTION public.assign_bnak_member_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE assigned text;
BEGIN
 IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
 SELECT bnak_member_number INTO assigned FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
 IF assigned IS NULL THEN
  assigned := 'BNAK-M' || lpad(nextval('public.bnak_membership_seq')::text, 6, '0');
  UPDATE public.profiles SET bnak_member_number = assigned WHERE id = NEW.user_id;
 END IF;
 NEW.bnak_member_number := assigned;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.assign_bnak_member_number() FROM PUBLIC;
CREATE TRIGGER assign_bnak_member_number BEFORE INSERT ON public.membership_applications FOR EACH ROW EXECUTE FUNCTION public.assign_bnak_member_number();
WITH numbered AS (SELECT id, 'BNAK-M' || lpad(nextval('public.bnak_membership_seq')::text,6,'0') AS num FROM public.profiles WHERE EXISTS (SELECT 1 FROM public.membership_applications a WHERE a.user_id = profiles.id) ORDER BY created_at,id)
UPDATE public.profiles p SET bnak_member_number = n.num FROM numbered n WHERE p.id=n.id;
UPDATE public.membership_applications a SET bnak_member_number=p.bnak_member_number FROM public.profiles p WHERE a.user_id=p.id;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE(full_name,phone) ON public.profiles TO authenticated;
CREATE OR REPLACE FUNCTION public.validate_business_certificate() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF NEW.membership_type IN ('growth','enterprise') AND (nullif(trim(NEW.registered_business_name),'') IS NULL OR nullif(trim(NEW.registration_number),'') IS NULL OR nullif(NEW.certificate_path,'') IS NULL) THEN RAISE EXCEPTION 'Registered business name, number and certificate are required'; END IF;
 IF NEW.certificate_path IS NOT NULL AND NEW.certificate_path <> '' AND (NEW.user_id IS NULL OR split_part(NEW.certificate_path,'/',1) <> NEW.user_id::text OR array_length(string_to_array(NEW.certificate_path,'/'),1) <> 2) THEN RAISE EXCEPTION 'Certificate must belong to this account'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_business_certificate BEFORE INSERT OR UPDATE ON public.membership_applications FOR EACH ROW EXECUTE FUNCTION public.validate_business_certificate();
COMMENT ON COLUMN public.membership_applications.member_number IS 'Legacy numeric reference retained for historical records; new member display uses bnak_member_number.';