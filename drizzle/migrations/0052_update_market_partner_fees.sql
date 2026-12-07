DO $$
DECLARE
  old_fee_check name;
BEGIN
  SELECT conname INTO STRICT old_fee_check
  FROM pg_constraint
  WHERE conrelid = 'public.partner_applications'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%6000%'
    AND pg_get_constraintdef(oid) LIKE '%10000%';

  EXECUTE format('ALTER TABLE public.partner_applications DROP CONSTRAINT %I', old_fee_check);
END
$$;
--> statement-breakpoint
ALTER TABLE public.partner_applications
  ADD CONSTRAINT partner_applications_tier_fee_check CHECK (
    (tier = 'county' AND fee IN (6000, 15000))
    OR (tier = 'national' AND fee IN (10000, 20000))
  );
--> statement-breakpoint
ALTER POLICY "Owners create unpaid partner applications"
  ON public.partner_applications
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND payment_status = 'pending'
    AND payment_reference IS NULL
    AND paid_at IS NULL
    AND commission_status = CASE WHEN commission_requested THEN 'pending' ELSE 'not_requested' END
    AND commission_reviewed_by IS NULL
    AND commission_reviewed_at IS NULL
    AND commission_review_notes IS NULL
    AND ((tier = 'county' AND fee = 15000) OR (tier = 'national' AND fee = 20000))
  );
