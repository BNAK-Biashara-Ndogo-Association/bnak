DO $migration$
DECLARE
  definition text;
  updated_definition text;
BEGIN
  SELECT pg_get_functiondef('public.finalize_mpesa_payment(uuid,text,integer,text,text,timestamp with time zone)'::regprocedure) INTO definition;
  updated_definition := regexp_replace(definition,
    $pattern$AND id_front_path IS NOT NULL\s+AND \(id_back_path IS NOT NULL OR id_type = 'Passport'\)$pattern$,
    $replacement$AND (
          (id_type = 'National ID' AND btrim(id_number) ~ '^[0-9]{6,9}$')
          OR (id_type = 'Alien ID' AND btrim(id_number) ~ '^[0-9]{1,40}$')
          OR (id_type = 'Passport' AND btrim(id_number) ~ '^[A-Za-z0-9]{1,40}$')
          OR (id_front_path IS NOT NULL AND (id_back_path IS NOT NULL OR id_type = 'Passport'))
        )$replacement$);
  IF updated_definition = definition THEN
    RAISE EXCEPTION 'Existing membership activation condition was not found; no change applied';
  END IF;
  EXECUTE updated_definition;
END;
$migration$;
COMMENT ON COLUMN public.membership_applications.id_front_path IS 'DEPRECATED for new Kenya registrations: collect id_number instead. Retained for private historical documents and legacy application activation.';
COMMENT ON COLUMN public.membership_applications.id_back_path IS 'DEPRECATED for new Kenya registrations: collect id_number instead. Retained for private historical documents and legacy application activation.';
COMMENT ON COLUMN public.membership_applications.id_number IS 'Identity number entered during Kenya self or assisted registration; preserved as text for leading zeros and passport letters. Locked after verified membership payment.';