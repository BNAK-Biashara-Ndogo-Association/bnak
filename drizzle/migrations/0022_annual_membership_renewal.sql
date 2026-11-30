ALTER TABLE public.membership_applications
  ADD COLUMN membership_started_at timestamptz,
  ADD COLUMN membership_expires_at timestamptz;

UPDATE public.membership_applications
SET membership_started_at = COALESCE(payment_recorded_at, created_at),
    membership_expires_at = COALESCE(payment_recorded_at, created_at) + interval '12 months'
WHERE payment_status = 'recorded' AND membership_expires_at IS NULL;

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(
  p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text,
  p_receipt text DEFAULT NULL, p_transaction_date timestamptz DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_payment public.mpesa_payments%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.mpesa_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.checkout_request_id IS DISTINCT FROM p_checkout_request_id THEN RETURN false; END IF;
  IF v_payment.status = 'paid' THEN RETURN true; END IF;
  IF p_result_code = 0 THEN
    IF p_receipt IS NULL OR length(trim(p_receipt)) < 3 THEN RAISE EXCEPTION 'A verified M-Pesa receipt is required'; END IF;
    UPDATE public.mpesa_payments SET status = 'paid', result_code = 0, result_description = p_result_description,
      mpesa_receipt_number = p_receipt, transaction_date = p_transaction_date, completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
    IF v_payment.purpose = 'membership' THEN
      UPDATE public.membership_applications SET payment_status = 'recorded', payment_amount = v_payment.amount,
        payment_method = 'mpesa', payment_reference = p_receipt, payment_recorded_by = NULL, payment_recorded_at = now(),
        membership_started_at = CASE WHEN membership_expires_at IS NULL OR membership_expires_at < now() THEN now() ELSE membership_started_at END,
        membership_expires_at = GREATEST(COALESCE(membership_expires_at, now()), now()) + interval '12 months'
      WHERE id = v_payment.membership_application_id;
    ELSIF v_payment.purpose = 'eac' THEN
      UPDATE public.eac_kyc_applications SET payment_status = 'recorded', payment_reference = p_receipt, updated_at = now()
      WHERE id = v_payment.eac_application_id;
    ELSIF v_payment.purpose = 'monday' THEN
      UPDATE public.biashara_monday_registrations SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now()
      WHERE id = v_payment.monday_registration_id;
    ELSE
      UPDATE public.event_registrations SET status = 'confirmed' WHERE id = v_payment.event_registration_id AND status = 'pending_payment';
    END IF;
  ELSE
    UPDATE public.mpesa_payments SET
      status = CASE WHEN p_result_code = 1032 THEN 'cancelled' WHEN p_result_code = 1037 THEN 'timeout' ELSE 'failed' END,
      result_code = p_result_code, result_description = p_result_description, completed_at = now(), updated_at = now()
    WHERE id = p_payment_id;
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_mpesa_payment(uuid, text, integer, text, text, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.membership_status_for(_application_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN a.payment_status <> 'recorded' OR a.membership_expires_at IS NULL THEN 'PENDING'
    WHEN a.membership_expires_at > now() + interval '30 days' THEN 'ACTIVE'
    WHEN EXISTS (SELECT 1 FROM public.mpesa_payments p WHERE p.membership_application_id = a.id
      AND p.status IN ('initiating','pending') AND p.created_at > now() - interval '1 day') THEN 'PENDING_RENEWAL'
    WHEN a.membership_expires_at > now() THEN 'EXPIRING_SOON'
    ELSE 'EXPIRED' END
  FROM public.membership_applications a WHERE a.id = _application_id;
$$;
REVOKE ALL ON FUNCTION public.membership_status_for(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.membership_status_for(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_buy_bnak_member_profile(_member_number text)
RETURNS TABLE (business_name text, member_number text, county text, constituency text, ward text, estate text, membership_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(NULLIF(BTRIM(ma.registered_business_name), ''), NULLIF(BTRIM(ma.business_name), ''), BTRIM(ma.full_name)),
    ma.bnak_member_number, ma.county, ma.constituency, ma.ward, ma.estate,
    public.membership_status_for(ma.id)
  FROM public.membership_applications ma
  WHERE ma.bnak_member_number = UPPER(BTRIM(_member_number)) AND ma.payment_status = 'recorded'
  ORDER BY ma.membership_expires_at DESC NULLS LAST, ma.created_at DESC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_buy_bnak_member_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_buy_bnak_member_profile(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_my_business_details(
  _business_name text, _business_type text, _county text, _constituency text, _ward text, _estate text, _phone text, _email text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF COALESCE(BTRIM(_business_name),'') = '' OR COALESCE(BTRIM(_business_type),'') = '' OR COALESCE(BTRIM(_county),'') = ''
     OR COALESCE(BTRIM(_phone),'') = '' OR COALESCE(BTRIM(_email),'') = '' THEN RAISE EXCEPTION 'Required business details are missing'; END IF;
  SELECT id INTO v_id FROM public.membership_applications WHERE user_id = auth.uid()
    ORDER BY (payment_status = 'recorded') DESC, membership_expires_at DESC NULLS LAST, created_at DESC LIMIT 1;
  IF v_id IS NULL THEN RAISE EXCEPTION 'No membership application found'; END IF;
  UPDATE public.membership_applications SET
    business_name = BTRIM(_business_name),
    registered_business_name = CASE WHEN registered_business_name IS NULL THEN NULL ELSE BTRIM(_business_name) END,
    business_type = BTRIM(_business_type), county = BTRIM(_county),
    constituency = NULLIF(BTRIM(_constituency),''), ward = NULLIF(BTRIM(_ward),''), estate = NULLIF(BTRIM(_estate),''),
    phone = BTRIM(_phone), email = BTRIM(_email)
  WHERE id = v_id;
  UPDATE public.profiles SET phone = BTRIM(_phone) WHERE id = auth.uid();
END; $$;
REVOKE ALL ON FUNCTION public.update_my_business_details(text,text,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_business_details(text,text,text,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.lock_verified_profile_name()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name AND EXISTS (
    SELECT 1 FROM public.membership_applications WHERE user_id = OLD.id AND payment_status = 'recorded') THEN
    RAISE EXCEPTION 'Your verified name is locked';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER lock_verified_profile_name BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.lock_verified_profile_name();

CREATE OR REPLACE FUNCTION public.lock_verified_member_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.payment_status = 'recorded' AND (NEW.full_name IS DISTINCT FROM OLD.full_name OR NEW.id_number IS DISTINCT FROM OLD.id_number) THEN
    RAISE EXCEPTION 'Verified name and ID number are locked';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER lock_verified_member_identity BEFORE UPDATE ON public.membership_applications
  FOR EACH ROW EXECUTE FUNCTION public.lock_verified_member_identity();