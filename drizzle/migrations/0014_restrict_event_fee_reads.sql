DROP POLICY IF EXISTS "Public can read event fees" ON public.event_fee_settings;
CREATE POLICY "Public can read published event fees" ON public.event_fee_settings
FOR SELECT TO anon, authenticated
USING (is_free = true OR individual_fee IS NOT NULL OR corporate_fee IS NOT NULL OR group_fee IS NOT NULL);