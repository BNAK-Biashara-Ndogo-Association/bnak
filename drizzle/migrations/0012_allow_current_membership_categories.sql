ALTER TABLE public.membership_applications
  DROP CONSTRAINT membership_applications_membership_type_check;

ALTER TABLE public.membership_applications
  ADD CONSTRAINT membership_applications_membership_type_check
  CHECK (membership_type = ANY (ARRAY['micro'::text, 'sme'::text, 'growth'::text, 'enterprise'::text, 'coordinator'::text, 'individual'::text, 'business'::text, 'sacco'::text, 'partner'::text, 'basic'::text, 'premium'::text]));