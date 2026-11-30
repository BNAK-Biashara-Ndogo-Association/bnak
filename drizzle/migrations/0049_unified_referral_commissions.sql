-- Referral capture columns
ALTER TABLE public.membership_applications
  ADD COLUMN referral_input text,
  ADD COLUMN referrer_user_id uuid,
  ADD COLUMN referrer_member_number text,
  ADD COLUMN registered_by_member_number text;
ALTER TABLE public.event_registrations
  ADD COLUMN referral_input text,
  ADD COLUMN referrer_user_id uuid,
  ADD COLUMN referrer_member_number text;
ALTER TABLE public.biashara_monday_registrations
  ADD COLUMN referral_input text,
  ADD COLUMN referrer_user_id uuid,
  ADD COLUMN referrer_member_number text;
CREATE INDEX membership_applications_referrer_idx ON public.membership_applications (referrer_user_id);
CREATE INDEX event_registrations_referrer_idx ON public.event_registrations (referrer_user_id);
CREATE INDEX biashara_monday_registrations_referrer_idx ON public.biashara_monday_registrations (referrer_user_id);

-- Resolve a membership number / referral code to an active member
CREATE OR REPLACE FUNCTION public.resolve_bnak_referrer(p_input text)
RETURNS TABLE(user_id uuid, member_number text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.bnak_member_number FROM public.profiles p
  WHERE p_input IS NOT NULL AND btrim(p_input) <> ''
    AND upper(regexp_replace(p.bnak_member_number, '[^A-Za-z0-9]', '', 'g')) = upper(regexp_replace(p_input, '[^A-Za-z0-9]', '', 'g'))
    AND public.is_active_bnak_member(p.id)
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.resolve_bnak_referrer(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_bnak_referrer(text) TO service_role;

CREATE OR REPLACE FUNCTION public.is_valid_bnak_referrer(p_input text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.resolve_bnak_referrer(p_input) r WHERE r.user_id IS DISTINCT FROM auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.is_valid_bnak_referrer(text) FROM public;
GRANT EXECUTE ON FUNCTION public.is_valid_bnak_referrer(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.apply_bnak_referral()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid; v_number text; v_self uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.referral_input := OLD.referral_input; NEW.referrer_user_id := OLD.referrer_user_id; NEW.referrer_member_number := OLD.referrer_member_number;
    IF TG_TABLE_NAME = 'membership_applications' THEN NEW.registered_by_member_number := OLD.registered_by_member_number; END IF;
    RETURN NEW;
  END IF;
  NEW.referrer_user_id := NULL; NEW.referrer_member_number := NULL;
  IF TG_TABLE_NAME = 'membership_applications' THEN
    NEW.registered_by_member_number := CASE WHEN NEW.registered_by IS NULL THEN NULL ELSE (SELECT bnak_member_number FROM public.profiles WHERE id = NEW.registered_by) END;
    v_self := NEW.user_id;
  ELSIF TG_TABLE_NAME = 'biashara_monday_registrations' THEN
    v_self := NEW.user_id;
  END IF;
  NEW.referral_input := NULLIF(btrim(COALESCE(NEW.referral_input, '')), '');
  IF NEW.referral_input IS NOT NULL THEN
    SELECT r.user_id, r.member_number INTO v_user, v_number FROM public.resolve_bnak_referrer(NEW.referral_input) r;
    IF v_user IS NULL OR v_user = v_self THEN
      RAISE EXCEPTION 'REFERRER_INVALID' USING ERRCODE = 'P0001';
    END IF;
    NEW.referrer_user_id := v_user; NEW.referrer_member_number := v_number;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER membership_applications_referral BEFORE INSERT OR UPDATE ON public.membership_applications FOR EACH ROW EXECUTE FUNCTION public.apply_bnak_referral();
CREATE TRIGGER event_registrations_referral BEFORE INSERT OR UPDATE ON public.event_registrations FOR EACH ROW EXECUTE FUNCTION public.apply_bnak_referral();
CREATE TRIGGER biashara_monday_registrations_referral BEFORE INSERT OR UPDATE ON public.biashara_monday_registrations FOR EACH ROW EXECUTE FUNCTION public.apply_bnak_referral();

-- Commission ledger, one row per paid payment / verified sale
CREATE TABLE public.referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme text NOT NULL CHECK (programme IN ('membership','monday','event','kazi')),
  member_id uuid NOT NULL,
  source_id uuid NOT NULL,
  payment_id uuid,
  kazi_sale_id uuid,
  description text NOT NULL,
  base_amount numeric(14,2) NOT NULL CHECK (base_amount > 0),
  rate_percent numeric(6,2),
  commission_amount numeric(14,2) NOT NULL CHECK (commission_amount > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','approved','paid')),
  verified_at timestamptz, approved_at timestamptz, paid_at timestamptz,
  payout_reference text, admin_notes text, reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (programme, source_id)
);
GRANT SELECT ON public.referral_commissions TO authenticated;
GRANT ALL ON public.referral_commissions TO service_role;
ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own commissions, admins read all" ON public.referral_commissions FOR SELECT TO authenticated
  USING (member_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE INDEX referral_commissions_member_idx ON public.referral_commissions (member_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.record_payment_referral_commission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_referrer uuid; v_rate numeric; v_programme text; v_desc text;
BEGIN
  IF NEW.status <> 'paid' OR OLD.status = 'paid' THEN RETURN NEW; END IF;
  IF NEW.purpose = 'membership' THEN
    SELECT referrer_user_id, 'Membership package (' || membership_type || ') for ' || full_name INTO v_referrer, v_desc FROM public.membership_applications WHERE id = NEW.membership_application_id;
    v_rate := 20; v_programme := 'membership';
  ELSIF NEW.purpose = 'monday' THEN
    SELECT referrer_user_id, 'Biashara Monday registration for ' || full_name INTO v_referrer, v_desc FROM public.biashara_monday_registrations WHERE id = NEW.monday_registration_id;
    v_rate := 15; v_programme := 'monday';
  ELSIF NEW.purpose = 'event' THEN
    SELECT referrer_user_id, 'Event registration for ' || full_name INTO v_referrer, v_desc FROM public.event_registrations WHERE id = NEW.event_registration_id;
    v_rate := 15; v_programme := 'event';
  ELSE RETURN NEW; END IF;
  IF v_referrer IS NULL OR v_referrer = NEW.user_id OR NOT public.is_active_bnak_member(v_referrer) THEN RETURN NEW; END IF;
  INSERT INTO public.referral_commissions (programme, member_id, source_id, payment_id, description, base_amount, rate_percent, commission_amount)
  VALUES (v_programme, v_referrer, NEW.id, NEW.id, v_desc, NEW.amount, v_rate, round(NEW.amount * v_rate / 100, 2))
  ON CONFLICT (programme, source_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER mpesa_payments_referral_commission AFTER UPDATE OF status ON public.mpesa_payments FOR EACH ROW EXECUTE FUNCTION public.record_payment_referral_commission();

CREATE OR REPLACE FUNCTION public.record_kazi_sale_commission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.commission_amount > 0 AND public.is_active_bnak_member(NEW.member_id) THEN
    INSERT INTO public.referral_commissions (programme, member_id, source_id, kazi_sale_id, description, base_amount, commission_amount, status, verified_at, reviewed_by)
    VALUES ('kazi', NEW.member_id, NEW.id, NEW.id, 'KAZI sale: ' || NEW.listing_title || ' (ref ' || NEW.sale_reference || ')', NEW.sale_amount, NEW.commission_amount, 'verified', NEW.verified_at, NEW.verified_by)
    ON CONFLICT (programme, source_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER kazi_sales_commission AFTER INSERT ON public.kazi_sales FOR EACH ROW EXECUTE FUNCTION public.record_kazi_sale_commission();

CREATE OR REPLACE FUNCTION public.advance_referral_commission(p_id uuid, p_status text, p_reference text DEFAULT NULL, p_notes text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.referral_commissions%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_row FROM public.referral_commissions WHERE id = p_id FOR UPDATE;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'Commission not found'; END IF;
  IF NOT ((v_row.status = 'pending' AND p_status = 'verified') OR (v_row.status = 'verified' AND p_status = 'approved') OR (v_row.status = 'approved' AND p_status = 'paid')) THEN
    RAISE EXCEPTION 'Commissions move forward one step: Pending → Verified → Approved → Paid';
  END IF;
  IF p_status = 'paid' AND length(btrim(COALESCE(p_reference, ''))) < 3 THEN RAISE EXCEPTION 'Enter the payout reference'; END IF;
  UPDATE public.referral_commissions SET status = p_status, reviewed_by = auth.uid(), updated_at = now(),
    verified_at = CASE WHEN p_status = 'verified' THEN now() ELSE verified_at END,
    approved_at = CASE WHEN p_status = 'approved' THEN now() ELSE approved_at END,
    paid_at = CASE WHEN p_status = 'paid' THEN now() ELSE paid_at END,
    payout_reference = CASE WHEN p_status = 'paid' THEN btrim(p_reference) ELSE payout_reference END,
    admin_notes = COALESCE(NULLIF(btrim(COALESCE(p_notes, '')), ''), admin_notes)
  WHERE id = p_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.advance_referral_commission(uuid, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.advance_referral_commission(uuid, text, text, text) TO authenticated, service_role;

-- KAZI: optional commission per listing
ALTER TABLE public.kazi_listings ADD COLUMN offers_commission boolean NOT NULL DEFAULT true;
ALTER TABLE public.kazi_listings DROP CONSTRAINT kazi_listings_check;
ALTER TABLE public.kazi_listings ADD CONSTRAINT kazi_listings_commission_check CHECK (
  (offers_commission AND commission_value > 0 AND (commission_type <> 'percentage' OR commission_value <= 100))
  OR (NOT offers_commission AND commission_value = 0));

-- KAZI: members refer customers to partner listings
CREATE TABLE public.kazi_customer_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid NOT NULL REFERENCES public.kazi_opportunities(id),
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  member_id uuid NOT NULL,
  partner_user_id uuid NOT NULL,
  customer_name text NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 2 AND 120),
  customer_phone text NOT NULL CHECK (length(btrim(customer_phone)) BETWEEN 9 AND 20),
  note text CHECK (note IS NULL OR length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, customer_phone)
);
GRANT SELECT ON public.kazi_customer_referrals TO authenticated;
GRANT ALL ON public.kazi_customer_referrals TO service_role;
ALTER TABLE public.kazi_customer_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Member and partner read customer referrals" ON public.kazi_customer_referrals FOR SELECT TO authenticated
  USING (member_id = (select auth.uid()) OR partner_user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE INDEX kazi_customer_referrals_member_idx ON public.kazi_customer_referrals (member_id, created_at DESC);
CREATE INDEX kazi_customer_referrals_partner_idx ON public.kazi_customer_referrals (partner_user_id, created_at DESC);
CREATE INDEX kazi_customer_referrals_opportunity_idx ON public.kazi_customer_referrals (opportunity_id);

CREATE OR REPLACE FUNCTION public.refer_kazi_customer(p_listing_id uuid, p_name text, p_phone text, p_note text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_opp public.kazi_opportunities%ROWTYPE; v_partner uuid; v_phone text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RAISE EXCEPTION 'Active BNAK membership required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_opp FROM public.kazi_opportunities WHERE listing_id = p_listing_id AND member_id = auth.uid();
  IF v_opp.id IS NULL THEN RAISE EXCEPTION 'Join this opportunity before referring a customer'; END IF;
  SELECT user_id INTO v_partner FROM public.kazi_listings WHERE id = p_listing_id AND status = 'approved';
  IF v_partner IS NULL THEN RAISE EXCEPTION 'This KAZI opportunity is unavailable'; END IF;
  IF v_partner = auth.uid() THEN RAISE EXCEPTION 'You cannot refer customers to your own listing'; END IF;
  v_phone := regexp_replace(btrim(p_phone), '[^0-9+]', '', 'g');
  INSERT INTO public.kazi_customer_referrals (opportunity_id, listing_id, member_id, partner_user_id, customer_name, customer_phone, note)
  VALUES (v_opp.id, p_listing_id, auth.uid(), v_partner, btrim(p_name), v_phone, NULLIF(btrim(COALESCE(p_note, '')), ''));
  RETURN v_opp.referral_code;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'This customer has already been referred for this offer';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.refer_kazi_customer(uuid, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.refer_kazi_customer(uuid, text, text, text) TO authenticated, service_role;