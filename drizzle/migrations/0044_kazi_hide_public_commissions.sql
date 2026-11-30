DROP FUNCTION public.get_public_kazi_listings();
CREATE FUNCTION public.get_public_kazi_listings() RETURNS TABLE (
  id uuid, title text, kind text, description text, price numeric,
  partner_name text, partner_tier text, county text, image_path text, created_at timestamptz,
  stock_quantity integer, price_unit text, availability text, service_details text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.title, l.kind, l.description, l.price,
    p.company_name, s.tier, l.county, l.image_path, l.created_at,
    l.stock_quantity, l.price_unit, l.availability, l.service_details
  FROM public.kazi_listings l
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  JOIN public.partner_applications p ON p.id = l.partner_application_id
  WHERE l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now()
  ORDER BY l.created_at DESC LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.get_public_kazi_listings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_kazi_listings() TO anon, authenticated, service_role;

CREATE FUNCTION public.get_member_kazi_commissions() RETURNS TABLE (listing_id uuid, commission_type text, commission_value numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_bnak_member(auth.uid()) THEN RETURN; END IF;
  RETURN QUERY SELECT l.id, l.commission_type, l.commission_value
  FROM public.kazi_listings l
  JOIN public.kazi_subscriptions s ON s.partner_application_id = l.partner_application_id
  JOIN public.partner_applications p ON p.id = l.partner_application_id
  WHERE l.status = 'approved' AND p.payment_status = 'paid' AND s.status = 'active' AND s.current_period_end > now();
END;
$$;
REVOKE ALL ON FUNCTION public.get_member_kazi_commissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_kazi_commissions() TO authenticated, service_role;