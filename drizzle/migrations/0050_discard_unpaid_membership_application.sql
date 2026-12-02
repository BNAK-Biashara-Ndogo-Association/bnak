-- Keep discarded applications and their payment attempts for reconciliation.
CREATE POLICY "Hide discarded membership applications"
  ON public.membership_applications AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (payment_status <> 'discarded');
--> statement-breakpoint
CREATE FUNCTION public.guard_discarded_membership_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  application_status text;
BEGIN
  -- Serialize creation of a prompt with discard, before contacting Daraja.
  SELECT payment_status INTO application_status
  FROM public.membership_applications
  WHERE id = NEW.membership_application_id
  FOR UPDATE;

  IF application_status = 'discarded' THEN
    RAISE EXCEPTION 'This membership application was discarded';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.guard_discarded_membership_payment() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER guard_discarded_membership_payment
  BEFORE INSERT ON public.mpesa_payments
  FOR EACH ROW WHEN (NEW.membership_application_id IS NOT NULL)
  EXECUTE FUNCTION public.guard_discarded_membership_payment();
--> statement-breakpoint
CREATE FUNCTION public.discard_unpaid_membership_application(p_application_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  owner_id uuid := auth.uid();
  application public.membership_applications%ROWTYPE;
BEGIN
  SELECT * INTO application
  FROM public.membership_applications
  WHERE id = p_application_id AND user_id = owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'protected';
  END IF;
  IF application.payment_status = 'discarded' THEN
    RETURN 'discarded';
  END IF;
  IF application.payment_status <> 'pending'
      OR application.membership_expires_at IS NOT NULL
      OR application.payment_recorded_at IS NOT NULL
      OR application.payment_reference IS NOT NULL
      OR EXISTS (
        SELECT 1 FROM public.mpesa_payments
        WHERE membership_application_id = p_application_id
          AND (status = 'paid' OR mpesa_receipt_number IS NOT NULL)
      ) THEN
    RETURN 'protected';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.mpesa_payments
    WHERE membership_application_id = p_application_id
      AND status IN ('initiating', 'pending')
  ) THEN
    RETURN 'payment_open';
  END IF;

  UPDATE public.membership_applications
  SET payment_status = 'discarded'
  WHERE id = p_application_id;

  DELETE FROM public.kenya_kyc_drafts
  WHERE user_id = owner_id AND application_id = p_application_id;

  RETURN 'discarded';
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.discard_unpaid_membership_application(uuid) FROM PUBLIC, anon;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.discard_unpaid_membership_application(uuid) TO authenticated;
