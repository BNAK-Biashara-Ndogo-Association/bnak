ALTER TABLE public.event_registrations
  ADD COLUMN gender text, ADD COLUMN age_bracket text, ADD COLUMN county text, ADD COLUMN constituency text, ADD COLUMN ward text,
  ADD COLUMN business_type text, ADD COLUMN is_bnak_member boolean, ADD COLUMN member_number text,
  ADD COLUMN attendance_type text CHECK (attendance_type IS NULL OR attendance_type IN ('physical','online')),
  ADD COLUMN updates_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN terms_accepted boolean NOT NULL DEFAULT false;
ALTER TABLE public.event_registrations ADD CONSTRAINT event_registrations_age_bracket_check
  CHECK (age_bracket IS NULL OR age_bracket IN ('Under 18','18–24','25–34','35–44','45–54','55–64','65+'));

ALTER TABLE public.kazi_listings
  ADD COLUMN sales_verification text CHECK (sales_verification IS NULL OR length(sales_verification) <= 800),
  ADD COLUMN payment_terms text CHECK (payment_terms IS NULL OR length(payment_terms) <= 800),
  ADD COLUMN contact_channels jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(contact_channels) = 'array');

-- Key changes need BNAK re-approval; stock/availability-only edits keep current approval.
CREATE OR REPLACE FUNCTION public.kazi_listing_change_rules() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF (NEW.title, NEW.kind, NEW.description, NEW.price, NEW.commission_type, NEW.commission_value, NEW.image_path,
      COALESCE(NEW.sales_verification,''), COALESCE(NEW.payment_terms,''), COALESCE(NEW.service_details,''), COALESCE(NEW.price_unit,''), NEW.contact_channels)
     IS DISTINCT FROM
     (OLD.title, OLD.kind, OLD.description, OLD.price, OLD.commission_type, OLD.commission_value, OLD.image_path,
      COALESCE(OLD.sales_verification,''), COALESCE(OLD.payment_terms,''), COALESCE(OLD.service_details,''), COALESCE(OLD.price_unit,''), OLD.contact_channels) THEN
    NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL; NEW.admin_notes := NULL;
  ELSE
    NEW.status := OLD.status; NEW.reviewed_by := OLD.reviewed_by; NEW.reviewed_at := OLD.reviewed_at; NEW.admin_notes := OLD.admin_notes;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.kazi_listing_change_rules() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER kazi_listing_change_rules BEFORE UPDATE ON public.kazi_listings FOR EACH ROW EXECUTE FUNCTION public.kazi_listing_change_rules();

ALTER POLICY "Partners resubmit and admins review KAZI listings" ON public.kazi_listings
USING ((select public.has_role((select auth.uid()), 'admin')) OR user_id = (select auth.uid()))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) OR (user_id = (select auth.uid()) AND public.kazi_user_has_active_subscription((select auth.uid()))));

CREATE TABLE public.kazi_listing_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  owner_id uuid NOT NULL,
  changed_by uuid,
  action text NOT NULL,
  status text NOT NULL,
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kazi_listing_history_listing_idx ON public.kazi_listing_history(listing_id, created_at DESC);
CREATE INDEX kazi_listing_history_owner_idx ON public.kazi_listing_history(owner_id);
GRANT SELECT ON public.kazi_listing_history TO authenticated;
GRANT ALL ON public.kazi_listing_history TO service_role;
ALTER TABLE public.kazi_listing_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins read KAZI listing history" ON public.kazi_listing_history FOR SELECT TO authenticated
USING (owner_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.record_kazi_listing_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_changes jsonb := '{}'::jsonb; v_key text; v_old jsonb; v_new jsonb;
BEGIN
  v_new := to_jsonb(NEW) - 'updated_at';
  IF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD) - 'updated_at';
    FOR v_key IN SELECT jsonb_object_keys(v_new) LOOP
      IF v_new -> v_key IS DISTINCT FROM v_old -> v_key THEN
        v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('from', v_old -> v_key, 'to', v_new -> v_key));
      END IF;
    END LOOP;
    IF v_changes = '{}'::jsonb THEN RETURN NEW; END IF;
  ELSE
    v_changes := v_new;
  END IF;
  INSERT INTO public.kazi_listing_history (listing_id, owner_id, changed_by, action, status, changes)
  VALUES (NEW.id, NEW.user_id, auth.uid(), lower(TG_OP), NEW.status, v_changes);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_kazi_listing_history() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER record_kazi_listing_history AFTER INSERT OR UPDATE ON public.kazi_listings FOR EACH ROW EXECUTE FUNCTION public.record_kazi_listing_history();

CREATE TABLE public.kazi_listing_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.kazi_listings(id),
  member_id uuid NOT NULL,
  partner_user_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kazi_listing_messages_member_idx ON public.kazi_listing_messages(member_id, created_at DESC);
CREATE INDEX kazi_listing_messages_partner_idx ON public.kazi_listing_messages(partner_user_id, created_at DESC);
CREATE INDEX kazi_listing_messages_listing_idx ON public.kazi_listing_messages(listing_id, member_id, created_at);
GRANT SELECT ON public.kazi_listing_messages TO authenticated;
GRANT ALL ON public.kazi_listing_messages TO service_role;
ALTER TABLE public.kazi_listing_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Chat participants and admins read KAZI messages" ON public.kazi_listing_messages FOR SELECT TO authenticated
USING (member_id = (select auth.uid()) OR partner_user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.send_kazi_message(p_listing_id uuid, p_member_id uuid, p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid; v_member uuid; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT l.user_id INTO v_owner FROM public.kazi_listings l WHERE l.id = p_listing_id AND l.status = 'approved';
  IF v_owner IS NULL THEN RAISE EXCEPTION 'This KAZI listing is unavailable'; END IF;
  IF auth.uid() = v_owner THEN
    v_member := p_member_id;
    IF v_member IS NULL OR NOT EXISTS (SELECT 1 FROM public.kazi_listing_messages WHERE listing_id = p_listing_id AND member_id = v_member) THEN
      RAISE EXCEPTION 'Reply only to an existing member chat';
    END IF;
  ELSE
    IF NOT public.is_active_bnak_member(auth.uid()) THEN RAISE EXCEPTION 'Active BNAK membership required' USING ERRCODE = '42501'; END IF;
    v_member := auth.uid();
  END IF;
  INSERT INTO public.kazi_listing_messages (listing_id, member_id, partner_user_id, sender_id, body)
  VALUES (p_listing_id, v_member, v_owner, auth.uid(), btrim(p_body)) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.send_kazi_message(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_kazi_message(uuid, uuid, text) TO authenticated, service_role;

DROP FUNCTION public.get_kazi_partner_contact(uuid);
CREATE FUNCTION public.get_kazi_partner_contact(p_listing_id uuid) RETURNS TABLE (
  company_name text, contact_person text, contact_position text, phone text, email text, contact_channels jsonb
) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RAISE EXCEPTION 'Active BNAK membership required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT p.company_name, p.contact_person, p.contact_position, p.phone, p.email, l.contact_channels
  FROM public.kazi_listings l JOIN public.partner_applications p ON p.id = l.partner_application_id
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  WHERE l.id = p_listing_id AND l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
END;
$$;
REVOKE ALL ON FUNCTION public.get_kazi_partner_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_kazi_partner_contact(uuid) TO authenticated, service_role;

DROP FUNCTION public.get_member_kazi_commissions();
CREATE FUNCTION public.get_member_kazi_commissions() RETURNS TABLE (listing_id uuid, commission_type text, commission_value numeric, sales_verification text, payment_terms text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RETURN; END IF;
  RETURN QUERY SELECT l.id, l.commission_type, l.commission_value, l.sales_verification, l.payment_terms
  FROM public.kazi_listings l
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  JOIN public.partner_applications p ON p.id = l.partner_application_id
  WHERE l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
END;
$$;
REVOKE ALL ON FUNCTION public.get_member_kazi_commissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_kazi_commissions() TO authenticated, service_role;