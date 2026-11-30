ALTER TABLE public.loan_applications
 ADD COLUMN user_id uuid,
 ADD COLUMN email text,
 ADD COLUMN business_type text,
 ADD COLUMN constituency text,
 ADD COLUMN ward text,
 ADD COLUMN estate text,
 ADD COLUMN years_operating numeric,
 ADD COLUMN monthly_expenses numeric,
 ADD COLUMN existing_monthly_repayments numeric,
 ADD COLUMN repayment_source text,
 ADD COLUMN supporting_documents jsonb NOT NULL DEFAULT '[]'::jsonb,
 ADD COLUMN consent boolean,
 ADD COLUMN declaration boolean,
 ADD COLUMN consent_at timestamptz,
 ADD COLUMN application_reference text GENERATED ALWAYS AS ('BNAK-L-' || upper(replace(id::text, '-', ''))) STORED;
CREATE UNIQUE INDEX loan_application_reference_unique ON public.loan_applications(application_reference);
GRANT SELECT, INSERT ON public.loan_applications TO authenticated;
GRANT ALL ON public.loan_applications TO service_role;
REVOKE INSERT ON public.loan_applications FROM anon;
DROP POLICY "Visitors can submit loan applications" ON public.loan_applications;
CREATE POLICY "Account owners submit loan applications" ON public.loan_applications FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'new' AND consent = true AND declaration = true AND consent_at IS NOT NULL);
CREATE POLICY "Account owners read loan applications" ON public.loan_applications FOR SELECT TO authenticated USING (user_id = auth.uid());
ALTER TABLE public.loan_applications ADD CONSTRAINT loan_owned_application_values CHECK (user_id IS NULL OR (
 length(trim(full_name)) BETWEEN 2 AND 100 AND length(email) BETWEEN 3 AND 255 AND length(business_name) BETWEEN 2 AND 120 AND length(business_type) BETWEEN 2 AND 60 AND length(constituency) BETWEEN 2 AND 80 AND length(ward) BETWEEN 2 AND 80 AND length(estate) BETWEEN 2 AND 120 AND amount BETWEEN 1000 AND 10000000 AND months BETWEEN 1 AND 60 AND monthly_sales BETWEEN 0 AND 100000000 AND monthly_expenses BETWEEN 0 AND 100000000 AND existing_monthly_repayments BETWEEN 0 AND 100000000 AND years_operating BETWEEN 0 AND 100 AND length(purpose) BETWEEN 10 AND 1000 AND length(repayment_source) BETWEEN 2 AND 120 AND consent = true AND declaration = true
)) NOT VALID;
CREATE FUNCTION public.validate_owned_loan_application() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE document jsonb;
BEGIN
 IF NEW.user_id IS NULL THEN RAISE EXCEPTION 'An owner account is required'; END IF;
 IF NEW.email IS NULL OR NEW.business_type IS NULL OR NEW.constituency IS NULL OR NEW.ward IS NULL OR NEW.estate IS NULL OR NEW.years_operating IS NULL OR NEW.monthly_expenses IS NULL OR NEW.existing_monthly_repayments IS NULL OR NEW.repayment_source IS NULL OR NEW.consent IS DISTINCT FROM true OR NEW.declaration IS DISTINCT FROM true THEN RAISE EXCEPTION 'Complete loan details and consent are required'; END IF;
 IF NEW.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR NEW.phone !~ '^(\+?254|0)(7|1)[0-9]{8}$' OR NEW.id_number !~ '^[0-9]{6,9}$' THEN RAISE EXCEPTION 'Invalid applicant contact or identity details'; END IF;
 IF jsonb_typeof(NEW.supporting_documents) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.supporting_documents) > 5 THEN RAISE EXCEPTION 'Invalid supporting documents'; END IF;
 FOR document IN SELECT value FROM jsonb_array_elements(NEW.supporting_documents) LOOP
  IF document->>'path' IS NULL OR document->>'path' NOT LIKE NEW.user_id::text || '/loans/%' OR document->>'path' ~ '\.\.' OR document->>'kind' NOT IN ('identity', 'statement', 'registration', 'other') OR document->>'kind' IS NULL OR document->>'name' IS NULL OR length(document->>'name') NOT BETWEEN 1 AND 150 THEN RAISE EXCEPTION 'Invalid account document'; END IF;
 END LOOP;
 NEW.consent_at := now();
 RETURN NEW;
END $$;
CREATE TRIGGER validate_owned_loan_application BEFORE INSERT ON public.loan_applications FOR EACH ROW EXECUTE FUNCTION public.validate_owned_loan_application();