CREATE OR REPLACE FUNCTION public.assign_bnak_member_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE assigned text; sequence_text text;
BEGIN
 IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
 SELECT bnak_member_number INTO assigned FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
 IF assigned IS NULL THEN
  sequence_text := nextval('public.bnak_membership_seq')::text;
  assigned := 'BNAK-M' || lpad(sequence_text, greatest(6,length(sequence_text)), '0');
  UPDATE public.profiles SET bnak_member_number = assigned WHERE id = NEW.user_id;
 END IF;
 NEW.bnak_member_number := assigned;
 RETURN NEW;
END; $$;