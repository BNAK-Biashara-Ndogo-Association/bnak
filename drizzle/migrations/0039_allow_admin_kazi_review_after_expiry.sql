CREATE OR REPLACE FUNCTION public.prepare_kazi_listing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tier text; v_county text;
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'UPDATE' AND public.has_role(auth.uid(), 'admin'::public.app_role) THEN RETURN NEW; END IF;
  SELECT s.tier, p.county INTO v_tier, v_county FROM public.kazi_subscriptions s JOIN public.partner_applications p ON p.id = s.partner_application_id
  WHERE s.partner_application_id = NEW.partner_application_id AND s.user_id = NEW.user_id AND p.user_id = NEW.user_id AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
  IF v_tier IS NULL THEN RAISE EXCEPTION 'An active paid KAZI subscription is required'; END IF;
  NEW.county := CASE WHEN v_tier = 'county' THEN v_county ELSE NULL END;
  RETURN NEW;
END;
$$;