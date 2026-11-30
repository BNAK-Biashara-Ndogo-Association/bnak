ALTER TABLE public.kazi_listings
  ADD COLUMN stock_quantity integer CHECK (stock_quantity IS NULL OR stock_quantity BETWEEN 0 AND 10000000),
  ADD COLUMN price_unit text CHECK (price_unit IS NULL OR length(btrim(price_unit)) BETWEEN 1 AND 60),
  ADD COLUMN availability text CHECK (availability IS NULL OR length(btrim(availability)) BETWEEN 2 AND 200),
  ADD COLUMN service_details text CHECK (service_details IS NULL OR length(btrim(service_details)) BETWEEN 2 AND 400);
ALTER TABLE public.kazi_listings ADD CONSTRAINT kazi_listings_kind_fields CHECK (
  (kind = 'product' AND stock_quantity IS NOT NULL AND price_unit IS NOT NULL) OR
  (kind = 'service' AND availability IS NOT NULL AND service_details IS NOT NULL)
) NOT VALID;
DROP FUNCTION public.get_public_kazi_listings();
CREATE FUNCTION public.get_public_kazi_listings() RETURNS TABLE (
  id uuid, title text, kind text, description text, price numeric, commission_type text, commission_value numeric,
  partner_name text, partner_tier text, county text, image_path text, created_at timestamptz,
  stock_quantity integer, price_unit text, availability text, service_details text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.id, l.title, l.kind, l.description, l.price, l.commission_type, l.commission_value,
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