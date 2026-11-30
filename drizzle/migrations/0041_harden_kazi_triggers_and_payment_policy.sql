REVOKE ALL ON FUNCTION public.kazi_listing_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_kazi_listing() FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Partners read own KAZI payments" ON public.mpesa_payments;
ALTER POLICY "Administrators read M-Pesa payments" ON public.mpesa_payments
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) OR (purpose = 'kazi' AND user_id = (select auth.uid())));
COMMENT ON FUNCTION public.get_public_kazi_listings() IS 'Intentionally public: returns only approved active listing fields and never partner contacts.';
COMMENT ON FUNCTION public.record_kazi_referral(text) IS 'Intentionally public: validates an active referral code and records an anonymous visit only.';
COMMENT ON FUNCTION public.get_kazi_partner_contact(uuid) IS 'Intentionally authenticated: returns contacts only after active BNAK membership verification.';
COMMENT ON FUNCTION public.join_kazi_opportunity(uuid) IS 'Intentionally authenticated: creates or returns the active member’s unique listing referral code.';
COMMENT ON FUNCTION public.verify_kazi_sale(uuid,text,text,numeric) IS 'Intentionally authenticated: listing owner verifies a sale and the database calculates commission.';