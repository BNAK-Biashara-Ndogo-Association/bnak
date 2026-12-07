CREATE OR REPLACE FUNCTION public.membership_rank(_type text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE _type
    WHEN 'micro' THEN 1
    WHEN 'coordinator' THEN 2
    WHEN 'farmers' THEN 2
    WHEN 'sme' THEN 3
    WHEN 'growth' THEN 4
    WHEN 'enterprise' THEN 5
    WHEN 'startup' THEN 6
    ELSE 0
  END
$$;
