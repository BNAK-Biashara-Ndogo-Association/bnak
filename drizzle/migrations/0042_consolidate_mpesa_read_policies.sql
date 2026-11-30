DROP POLICY IF EXISTS "Members read own membership payments" ON public.mpesa_payments;
DROP POLICY IF EXISTS "Administrators read M-Pesa payments" ON public.mpesa_payments;
DROP POLICY IF EXISTS "Applicants read own EAC payments" ON public.mpesa_payments;
DROP POLICY IF EXISTS "Participants read own Monday payments" ON public.mpesa_payments;
CREATE POLICY "Members and administrators read M-Pesa payments" ON public.mpesa_payments FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) OR (user_id = (select auth.uid()) AND purpose IN ('membership','eac','monday','kazi')));