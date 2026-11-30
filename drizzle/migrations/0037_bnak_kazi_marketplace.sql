CREATE TABLE public.kazi_subscriptions (
  id uuid PRIMARY KEY,
  partner_application_id uuid NOT NULL UNIQUE REFERENCES public.partner_applications(id),
  user_id uuid NOT NULL,
  tier text NOT NULL CHECK (tier IN ('county','national')),
  county text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  payment_reference text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((tier = 'county' AND county IS NOT NULL) OR (tier = 'national' AND county IS NULL)),
  CHECK ((status = 'active' AND current_period_start IS NOT NULL AND current_period_end IS NOT NULL) OR status <> 'active')
);
CREATE INDEX kazi_subscriptions_user_idx ON public.kazi_subscriptions(user_id);
CREATE INDEX kazi_subscriptions_period_idx ON public.kazi_subscriptions(status, current_period_end);
GRANT SELECT, INSERT, UPDATE ON public.kazi_subscriptions TO authenticated;
GRANT ALL ON public.kazi_subscriptions TO service_role;
ALTER TABLE public.kazi_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read KAZI subscriptions" ON public.kazi_subscriptions FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Approved partners create pending KAZI subscriptions" ON public.kazi_subscriptions FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()) AND status = 'pending' AND current_period_start IS NULL AND current_period_end IS NULL AND payment_reference IS NULL AND paid_at IS NULL AND EXISTS (SELECT 1 FROM public.partner_applications p WHERE p.id = partner_application_id AND p.user_id = (select auth.uid()) AND p.payment_status = 'paid' AND p.tier = kazi_subscriptions.tier));

CREATE TABLE public.kazi_listings (
  id uuid PRIMARY KEY,
  partner_application_id uuid NOT NULL REFERENCES public.partner_applications(id),
  user_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 140),
  kind text NOT NULL CHECK (kind IN ('product','service')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 1600),
  price numeric(14,2) NOT NULL CHECK (price > 0),
  commission_type text NOT NULL CHECK (commission_type IN ('percentage','fixed')),
  commission_value numeric(14,2) NOT NULL CHECK (commission_value > 0 AND (commission_type <> 'percentage' OR commission_value <= 100)),
  county text,
  image_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
  admin_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kazi_listings_partner_idx ON public.kazi_listings(partner_application_id, created_at DESC);
CREATE INDEX kazi_listings_user_idx ON public.kazi_listings(user_id, created_at DESC);
CREATE INDEX kazi_listings_public_idx ON public.kazi_listings(status, county);
GRANT SELECT, INSERT, UPDATE ON public.kazi_listings TO authenticated;
GRANT ALL ON public.kazi_listings TO service_role;
ALTER TABLE public.kazi_listings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.kazi_user_has_active_subscription(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.kazi_subscriptions s JOIN public.partner_applications p ON p.id = s.partner_application_id WHERE s.user_id = _user_id AND p.user_id = _user_id AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now());
$$;
REVOKE ALL ON FUNCTION public.kazi_user_has_active_subscription(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kazi_user_has_active_subscription(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.kazi_listing_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.partner_application_id::text));
    IF (SELECT count(*) FROM public.kazi_listings WHERE partner_application_id = NEW.partner_application_id) >= 5 THEN
      RAISE EXCEPTION 'A partner can have at most 5 KAZI listings';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER kazi_listing_limit BEFORE INSERT ON public.kazi_listings FOR EACH ROW EXECUTE FUNCTION public.kazi_listing_limit();

CREATE OR REPLACE FUNCTION public.prepare_kazi_listing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tier text; v_county text;
BEGIN
  SELECT s.tier, p.county INTO v_tier, v_county FROM public.kazi_subscriptions s JOIN public.partner_applications p ON p.id = s.partner_application_id
  WHERE s.partner_application_id = NEW.partner_application_id AND s.user_id = NEW.user_id AND p.user_id = NEW.user_id AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
  IF v_tier IS NULL THEN RAISE EXCEPTION 'An active paid KAZI subscription is required'; END IF;
  NEW.county := CASE WHEN v_tier = 'county' THEN v_county ELSE NULL END;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER prepare_kazi_listing BEFORE INSERT OR UPDATE ON public.kazi_listings FOR EACH ROW EXECUTE FUNCTION public.prepare_kazi_listing();

CREATE POLICY "Owners and admins read KAZI listings" ON public.kazi_listings FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Subscribed partners create pending KAZI listings" ON public.kazi_listings FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()) AND status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND admin_notes IS NULL AND image_path LIKE ((select auth.uid())::text || '/' || id::text || '/%') AND public.kazi_user_has_active_subscription((select auth.uid())) AND EXISTS (SELECT 1 FROM public.kazi_subscriptions s WHERE s.partner_application_id = kazi_listings.partner_application_id AND s.user_id = (select auth.uid()) AND s.status = 'active' AND s.current_period_end > now()));
CREATE POLICY "Partners resubmit and admins review KAZI listings" ON public.kazi_listings FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (user_id = (select auth.uid()) AND status IN ('pending','approved','rejected','suspended')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (user_id = (select auth.uid()) AND status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND admin_notes IS NULL AND public.kazi_user_has_active_subscription((select auth.uid()))));

CREATE OR REPLACE FUNCTION public.is_active_bnak_member(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.membership_applications m WHERE m.user_id = _user_id AND m.payment_status = 'recorded' AND m.membership_expires_at > now());
$$;
REVOKE ALL ON FUNCTION public.is_active_bnak_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_bnak_member(uuid) TO authenticated, service_role;

CREATE TABLE public.kazi_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  listing_title text NOT NULL,
  member_id uuid NOT NULL,
  referral_code text NOT NULL UNIQUE CHECK (referral_code ~ '^KAZI-[A-Z0-9]{10}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, member_id)
);
CREATE INDEX kazi_opportunities_member_idx ON public.kazi_opportunities(member_id, created_at DESC);
CREATE INDEX kazi_opportunities_listing_idx ON public.kazi_opportunities(listing_id);
GRANT SELECT ON public.kazi_opportunities TO authenticated;
GRANT ALL ON public.kazi_opportunities TO service_role;
ALTER TABLE public.kazi_opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members partners and admins read KAZI opportunities" ON public.kazi_opportunities FOR SELECT TO authenticated
USING (member_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')) OR EXISTS (SELECT 1 FROM public.kazi_listings l WHERE l.id = listing_id AND l.user_id = (select auth.uid())));

CREATE TABLE public.kazi_referral_visits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  opportunity_id uuid NOT NULL REFERENCES public.kazi_opportunities(id),
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kazi_referral_visits_opportunity_idx ON public.kazi_referral_visits(opportunity_id, created_at DESC);
GRANT SELECT ON public.kazi_referral_visits TO authenticated;
GRANT ALL ON public.kazi_referral_visits TO service_role;
ALTER TABLE public.kazi_referral_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members partners and admins read KAZI referral visits" ON public.kazi_referral_visits FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR EXISTS (SELECT 1 FROM public.kazi_opportunities o WHERE o.id = opportunity_id AND o.member_id = (select auth.uid())) OR EXISTS (SELECT 1 FROM public.kazi_listings l WHERE l.id = listing_id AND l.user_id = (select auth.uid())));

CREATE TABLE public.kazi_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  listing_title text NOT NULL,
  opportunity_id uuid NOT NULL REFERENCES public.kazi_opportunities(id),
  member_id uuid NOT NULL,
  partner_id uuid NOT NULL,
  sale_reference text NOT NULL CHECK (length(btrim(sale_reference)) BETWEEN 3 AND 120),
  sale_amount numeric(14,2) NOT NULL CHECK (sale_amount > 0),
  commission_amount numeric(14,2) NOT NULL CHECK (commission_amount >= 0),
  status text NOT NULL DEFAULT 'verified' CHECK (status = 'verified'),
  verified_by uuid NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, sale_reference)
);
CREATE INDEX kazi_sales_member_idx ON public.kazi_sales(member_id, created_at DESC);
CREATE INDEX kazi_sales_partner_idx ON public.kazi_sales(partner_id, created_at DESC);
CREATE INDEX kazi_sales_opportunity_idx ON public.kazi_sales(opportunity_id);
GRANT SELECT ON public.kazi_sales TO authenticated;
GRANT ALL ON public.kazi_sales TO service_role;
ALTER TABLE public.kazi_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members partners and admins read verified KAZI sales" ON public.kazi_sales FOR SELECT TO authenticated
USING (member_id = (select auth.uid()) OR partner_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.get_public_kazi_listings() RETURNS TABLE (
  id uuid, title text, kind text, description text, price numeric, commission_type text, commission_value numeric,
  partner_name text, partner_tier text, county text, image_path text, created_at timestamptz
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.title, l.kind, l.description, l.price, l.commission_type, l.commission_value,
    p.company_name, s.tier, l.county, l.image_path, l.created_at
  FROM public.kazi_listings l
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  JOIN public.partner_applications p ON p.id = l.partner_application_id
  WHERE l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now()
  ORDER BY l.created_at DESC LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.get_public_kazi_listings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_kazi_listings() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_kazi_partner_contact(p_listing_id uuid) RETURNS TABLE (
  company_name text, contact_person text, contact_position text, phone text, email text
) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RAISE EXCEPTION 'Active BNAK membership required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT p.company_name, p.contact_person, p.contact_position, p.phone, p.email
  FROM public.kazi_listings l JOIN public.partner_applications p ON p.id = l.partner_application_id
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  WHERE l.id = p_listing_id AND l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
END;
$$;
REVOKE ALL ON FUNCTION public.get_kazi_partner_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_kazi_partner_contact(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.join_kazi_opportunity(p_listing_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_title text; v_code text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RAISE EXCEPTION 'Active BNAK membership required' USING ERRCODE = '42501'; END IF;
  SELECT l.title INTO v_title FROM public.kazi_listings l JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  WHERE l.id = p_listing_id AND l.status = 'approved' AND s.status = 'active' AND s.current_period_end > now();
  IF v_title IS NULL THEN RAISE EXCEPTION 'This KAZI opportunity is unavailable'; END IF;
  SELECT referral_code INTO v_code FROM public.kazi_opportunities WHERE listing_id = p_listing_id AND member_id = auth.uid();
  IF v_code IS NOT NULL THEN RETURN v_code; END IF;
  INSERT INTO public.kazi_opportunities (listing_id, listing_title, member_id, referral_code)
  VALUES (p_listing_id, v_title, auth.uid(), 'KAZI-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
  ON CONFLICT (listing_id, member_id) DO NOTHING RETURNING referral_code INTO v_code;
  IF v_code IS NULL THEN SELECT referral_code INTO v_code FROM public.kazi_opportunities WHERE listing_id = p_listing_id AND member_id = auth.uid(); END IF;
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION public.join_kazi_opportunity(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_kazi_opportunity(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_kazi_referral(p_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_opportunity public.kazi_opportunities%ROWTYPE;
BEGIN
  SELECT o.* INTO v_opportunity FROM public.kazi_opportunities o JOIN public.kazi_listings l ON l.id = o.listing_id
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  WHERE o.referral_code = upper(btrim(p_code)) AND l.status = 'approved' AND s.status = 'active' AND s.current_period_end > now();
  IF v_opportunity.id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.kazi_referral_visits (opportunity_id, listing_id) VALUES (v_opportunity.id, v_opportunity.listing_id);
  RETURN v_opportunity.listing_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_kazi_referral(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_kazi_referral(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.verify_kazi_sale(p_listing_id uuid, p_referral_code text, p_sale_reference text, p_sale_amount numeric) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_listing public.kazi_listings%ROWTYPE; v_opportunity public.kazi_opportunities%ROWTYPE; v_commission numeric(14,2); v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR p_sale_amount <= 0 OR p_sale_amount > 100000000 OR length(btrim(p_sale_reference)) NOT BETWEEN 3 AND 120 THEN RAISE EXCEPTION 'Invalid sale details'; END IF;
  SELECT l.* INTO v_listing FROM public.kazi_listings l JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  WHERE l.id = p_listing_id AND l.user_id = auth.uid() AND l.status = 'approved' AND s.status = 'active' AND s.current_period_end > now();
  IF v_listing.id IS NULL THEN RAISE EXCEPTION 'An approved listing and active KAZI subscription are required'; END IF;
  SELECT * INTO v_opportunity FROM public.kazi_opportunities WHERE listing_id = p_listing_id AND referral_code = upper(btrim(p_referral_code));
  IF v_opportunity.id IS NULL THEN RAISE EXCEPTION 'Referral code does not belong to this listing'; END IF;
  v_commission := round(CASE WHEN v_listing.commission_type = 'percentage' THEN p_sale_amount * v_listing.commission_value / 100 ELSE v_listing.commission_value END, 2);
  INSERT INTO public.kazi_sales (listing_id, listing_title, opportunity_id, member_id, partner_id, sale_reference, sale_amount, commission_amount, verified_by)
  VALUES (v_listing.id, v_listing.title, v_opportunity.id, v_opportunity.member_id, auth.uid(), btrim(p_sale_reference), p_sale_amount, v_commission, auth.uid()) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.verify_kazi_sale(uuid,text,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_kazi_sale(uuid,text,text,numeric) TO authenticated, service_role;

ALTER TABLE public.mpesa_payments ADD COLUMN kazi_subscription_id uuid REFERENCES public.kazi_subscriptions(id), ADD COLUMN kazi_target_tier text;
ALTER TABLE public.mpesa_payments DROP CONSTRAINT IF EXISTS mpesa_payments_purpose_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_purpose_check CHECK (purpose IN ('membership','event','eac','monday','partner','kazi'));
ALTER TABLE public.mpesa_payments DROP CONSTRAINT IF EXISTS mpesa_payments_target_check;
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_target_check CHECK (
  (purpose = 'membership' AND membership_application_id IS NOT NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND partner_application_id IS NULL AND kazi_subscription_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'event' AND event_registration_id IS NOT NULL AND membership_application_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND partner_application_id IS NULL AND kazi_subscription_id IS NULL AND user_id IS NULL)
  OR (purpose = 'eac' AND eac_application_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND monday_registration_id IS NULL AND partner_application_id IS NULL AND kazi_subscription_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'monday' AND monday_registration_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND partner_application_id IS NULL AND kazi_subscription_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'partner' AND partner_application_id IS NOT NULL AND membership_application_id IS NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND kazi_subscription_id IS NULL AND user_id IS NOT NULL)
  OR (purpose = 'kazi' AND kazi_subscription_id IS NOT NULL AND kazi_target_tier IN ('county','national') AND membership_application_id IS NULL AND event_registration_id IS NULL AND eac_application_id IS NULL AND monday_registration_id IS NULL AND partner_application_id IS NULL AND user_id IS NOT NULL)
);
ALTER TABLE public.mpesa_payments ADD CONSTRAINT mpesa_payments_kazi_target_only_check CHECK (purpose = 'kazi' OR (kazi_subscription_id IS NULL AND kazi_target_tier IS NULL));
CREATE INDEX mpesa_payments_kazi_subscription_idx ON public.mpesa_payments(kazi_subscription_id, created_at DESC);
CREATE POLICY "Partners read own KAZI payments" ON public.mpesa_payments FOR SELECT TO authenticated USING (purpose = 'kazi' AND user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.finalize_mpesa_payment(p_payment_id uuid, p_checkout_request_id text, p_result_code integer, p_result_description text, p_receipt text DEFAULT NULL::text, p_transaction_date timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_payment public.mpesa_payments%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.mpesa_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND OR v_payment.checkout_request_id IS DISTINCT FROM p_checkout_request_id THEN RETURN false; END IF;
  IF v_payment.status = 'paid' THEN RETURN true; END IF;
  IF p_result_code = 0 THEN
    IF p_receipt IS NULL OR length(trim(p_receipt)) < 3 THEN RAISE EXCEPTION 'A verified M-Pesa receipt is required'; END IF;
    UPDATE public.mpesa_payments SET status = 'paid', result_code = 0, result_description = p_result_description,
      mpesa_receipt_number = p_receipt, transaction_date = p_transaction_date, completed_at = now(), updated_at = now() WHERE id = p_payment_id;
    IF v_payment.purpose = 'membership' AND v_payment.membership_action = 'upgrade' THEN
      UPDATE public.membership_applications SET membership_type = v_payment.target_membership_type,
        payment_amount = COALESCE(payment_amount, 0) + v_payment.amount, payment_reference = p_receipt
      WHERE id = v_payment.membership_application_id AND public.membership_rank(v_payment.target_membership_type) > public.membership_rank(membership_type);
    ELSIF v_payment.purpose = 'membership' AND v_payment.membership_action = 'coordinator' THEN
      UPDATE public.membership_applications SET is_coordinator = true,
        coordinator_started_at = CASE WHEN coordinator_expires_at IS NULL OR coordinator_expires_at < now() THEN now() ELSE coordinator_started_at END,
        coordinator_expires_at = GREATEST(COALESCE(coordinator_expires_at, now()), now()) + interval '12 months' WHERE id = v_payment.membership_application_id;
    ELSIF v_payment.purpose = 'membership' THEN
      UPDATE public.membership_applications SET payment_status = 'recorded', payment_amount = v_payment.amount,
        payment_method = 'mpesa', payment_reference = p_receipt, payment_recorded_by = NULL, payment_recorded_at = now(),
        status = 'verified', reviewed_at = COALESCE(reviewed_at, now()),
        review_notes = COALESCE(review_notes, 'Activated after complete KYC submission and verified Daraja payment.'),
        membership_started_at = CASE WHEN membership_expires_at IS NULL OR membership_expires_at < now() THEN now() ELSE membership_started_at END,
        membership_expires_at = GREATEST(COALESCE(membership_expires_at, now()), now()) + interval '12 months',
        is_coordinator = (is_coordinator OR membership_type = 'coordinator'),
        coordinator_started_at = CASE WHEN membership_type = 'coordinator' AND (coordinator_expires_at IS NULL OR coordinator_expires_at < now()) THEN now() ELSE coordinator_started_at END,
        coordinator_expires_at = CASE WHEN membership_type = 'coordinator' THEN GREATEST(COALESCE(coordinator_expires_at, now()), now()) + interval '12 months' ELSE coordinator_expires_at END
      WHERE id = v_payment.membership_application_id AND ((id_type = 'National ID' AND btrim(id_number) ~ '^[0-9]{6,9}$') OR (id_type = 'Alien ID' AND btrim(id_number) ~ '^[0-9]{1,40}$') OR (id_type = 'Passport' AND btrim(id_number) ~ '^[A-Za-z0-9]{1,40}$') OR (id_front_path IS NOT NULL AND (id_back_path IS NOT NULL OR id_type = 'Passport')));
    ELSIF v_payment.purpose = 'eac' THEN
      UPDATE public.eac_kyc_applications SET payment_status = 'recorded', payment_reference = p_receipt, updated_at = now() WHERE id = v_payment.eac_application_id;
    ELSIF v_payment.purpose = 'monday' THEN
      UPDATE public.biashara_monday_registrations SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now() WHERE id = v_payment.monday_registration_id;
    ELSIF v_payment.purpose = 'partner' THEN
      UPDATE public.partner_applications SET payment_status = 'paid', payment_reference = p_receipt, paid_at = now() WHERE id = v_payment.partner_application_id AND fee = v_payment.amount;
    ELSIF v_payment.purpose = 'kazi' THEN
      UPDATE public.kazi_subscriptions SET
        current_period_start = CASE WHEN tier = v_payment.kazi_target_tier AND status = 'active' AND current_period_end > now() THEN current_period_start ELSE now() END,
        current_period_end = CASE WHEN tier = v_payment.kazi_target_tier AND status = 'active' AND current_period_end > now() THEN current_period_end + interval '1 month' ELSE now() + interval '1 month' END,
        tier = v_payment.kazi_target_tier, county = CASE WHEN v_payment.kazi_target_tier = 'national' THEN NULL ELSE county END,
        status = 'active', payment_reference = p_receipt, paid_at = now(), updated_at = now()
      WHERE id = v_payment.kazi_subscription_id AND user_id = v_payment.user_id
        AND (tier = v_payment.kazi_target_tier OR (tier = 'county' AND v_payment.kazi_target_tier = 'national'))
        AND v_payment.amount = CASE v_payment.kazi_target_tier WHEN 'county' THEN 1000 WHEN 'national' THEN 2000 ELSE 0 END;
      IF NOT FOUND THEN RAISE EXCEPTION 'KAZI subscription target or amount mismatch'; END IF;
    ELSE
      UPDATE public.event_registrations SET status = 'confirmed' WHERE id = v_payment.event_registration_id AND status = 'pending_payment';
    END IF;
  ELSE
    UPDATE public.mpesa_payments SET status = CASE WHEN p_result_code = 1032 THEN 'cancelled' WHEN p_result_code = 1037 THEN 'timeout' ELSE 'failed' END,
      result_code = p_result_code, result_description = p_result_description, completed_at = now(), updated_at = now() WHERE id = p_payment_id;
  END IF;
  RETURN true;
END;
$function$;

CREATE POLICY "KAZI partners upload product images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'bnak-kazi-images' AND (storage.foldername(name))[1] = (select auth.uid())::text AND public.kazi_user_has_active_subscription((select auth.uid())));
CREATE POLICY "KAZI partners update product images" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'bnak-kazi-images' AND owner_id = (select auth.uid())::text AND public.kazi_user_has_active_subscription((select auth.uid())))
WITH CHECK (bucket_id = 'bnak-kazi-images' AND (storage.foldername(name))[1] = (select auth.uid())::text AND public.kazi_user_has_active_subscription((select auth.uid())));
CREATE POLICY "KAZI partners delete product images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'bnak-kazi-images' AND owner_id = (select auth.uid())::text AND public.kazi_user_has_active_subscription((select auth.uid())));

COMMENT ON TABLE public.kazi_subscriptions IS 'Separate monthly BNAK KAZI partner subscriptions; never a membership package.';
COMMENT ON TABLE public.kazi_listings IS 'Maximum five partner listings; public only after admin approval and during an active paid KAZI period.';
COMMENT ON TABLE public.kazi_sales IS 'Immutable partner-verified sales with server-calculated member commissions.';