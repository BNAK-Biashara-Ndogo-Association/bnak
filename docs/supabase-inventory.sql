-- Run in the source and destination SQL Editors and compare the results.
-- Catalog and bucket configuration only. No application records or secrets.
BEGIN READ ONLY;

SELECT n.nspname AS schema, c.relname AS relation, c.relkind,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'auth', 'storage') AND c.relkind IN ('r', 'p', 'v', 'm', 'S')
ORDER BY 1, 2;

SELECT n.nspname AS schema, p.proname AS function,
       pg_get_function_identity_arguments(p.oid) AS arguments,
       p.prosecdef AS security_definer,
       md5(pg_get_functiondef(p.oid)) AS definition_hash
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname IN ('public', 'auth', 'storage') AND p.prokind IN ('f', 'p')
ORDER BY 1, 2, 3;

SELECT n.nspname AS schema, c.relname AS relation, t.tgname AS trigger,
       t.tgenabled, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'auth', 'storage') AND NOT t.tgisinternal
ORDER BY 1, 2, 3;

SELECT schemaname, tablename, indexname, indexdef FROM pg_indexes
WHERE schemaname IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3;

SELECT n.nspname AS schema, c.relname AS relation, con.conname AS constraint_name,
       pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3;

SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3;

SELECT table_schema, table_name, grantee, privilege_type FROM information_schema.table_privileges
WHERE table_schema IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3, 4;

SELECT table_schema, table_name, column_name, grantee, privilege_type FROM information_schema.column_privileges
WHERE table_schema IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3, 4, 5;

SELECT routine_schema, routine_name, specific_name, grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema IN ('public', 'auth', 'storage') ORDER BY 1, 2, 3, 4, 5;

SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY id;

COMMIT;
