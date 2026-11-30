CREATE OR REPLACE FUNCTION public.get_buy_bnak_profile(_member_number TEXT)
RETURNS TABLE (business_name TEXT, member_number TEXT)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    COALESCE(
      NULLIF(BTRIM(ma.registered_business_name), ''),
      NULLIF(BTRIM(ma.business_name), ''),
      BTRIM(ma.full_name)
    ) AS business_name,
    ma.bnak_member_number AS member_number
  FROM public.membership_applications AS ma
  WHERE ma.bnak_member_number = UPPER(BTRIM(_member_number))
    AND ma.bnak_member_number IS NOT NULL
  ORDER BY ma.created_at DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_buy_bnak_profile(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_buy_bnak_profile(TEXT) TO anon, authenticated, service_role;