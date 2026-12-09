CREATE OR REPLACE FUNCTION public.record_payment_referral_commission()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_referrer uuid;
  v_rate numeric;
  v_programme text;
  v_desc text;
  v_application public.membership_applications%ROWTYPE;
  v_applicant uuid := NEW.user_id;
BEGIN
  IF NEW.status <> 'paid' OR OLD.status = 'paid' THEN RETURN NEW; END IF;

  IF NEW.purpose = 'membership' THEN
    SELECT * INTO v_application
    FROM public.membership_applications
    WHERE id = NEW.membership_application_id
    FOR UPDATE;

    v_referrer := v_application.referrer_user_id;
    v_desc := 'Membership package (' || v_application.membership_type || ') for ' || v_application.full_name;
    v_rate := 20;
    v_programme := 'membership';

    IF v_application.registered_by IS NOT NULL THEN
      -- An assisted payment can belong to the helper. Check the applicant instead.
      IF NEW.membership_action IS DISTINCT FROM 'join'
        OR v_application.payment_status = 'recorded' THEN
        RETURN NEW;
      END IF;
      v_applicant := v_application.user_id;
      IF EXISTS (
        SELECT 1
        FROM public.membership_applications AS referrer_application
        WHERE referrer_application.user_id = v_referrer
          AND referrer_application.status = 'verified'
          AND NULLIF(btrim(v_application.id_number), '') IS NOT NULL
          AND referrer_application.id_type = v_application.id_type
          AND upper(btrim(referrer_application.id_number)) = upper(btrim(v_application.id_number))
      ) THEN
        RETURN NEW;
      END IF;
    END IF;
  ELSIF NEW.purpose = 'monday' THEN
    SELECT referrer_user_id, 'Biashara Monday registration for ' || full_name INTO v_referrer, v_desc
    FROM public.biashara_monday_registrations WHERE id = NEW.monday_registration_id;
    v_rate := 15;
    v_programme := 'monday';
  ELSIF NEW.purpose = 'event' THEN
    SELECT referrer_user_id, 'Event registration for ' || full_name INTO v_referrer, v_desc
    FROM public.event_registrations WHERE id = NEW.event_registration_id;
    v_rate := 15;
    v_programme := 'event';
  ELSE
    RETURN NEW;
  END IF;

  IF v_referrer IS NULL OR v_referrer = v_applicant OR NOT public.is_active_bnak_member(v_referrer) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.referral_commissions
    (programme, member_id, source_id, payment_id, description, base_amount, rate_percent, commission_amount)
  VALUES
    (v_programme, v_referrer, NEW.id, NEW.id, v_desc, NEW.amount, v_rate, round(NEW.amount * v_rate / 100, 2))
  ON CONFLICT (programme, source_id) DO NOTHING;
  RETURN NEW;
END;
$$;
