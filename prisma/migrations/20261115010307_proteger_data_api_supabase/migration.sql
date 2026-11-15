-- ─────────────────────────────────────────────────────────────────────────────
--  Protección frente a la Data API de Supabase (PostgREST).
--
--  La aplicación accede a la base solo mediante Prisma, conectándose como el
--  dueño de las tablas (que no está sujeto a RLS). Supabase, además, publica
--  el esquema "public" por HTTP con los roles "anon" y "authenticated".
--  Para que nadie pueda leer ni escribir datos por esa vía:
--    1. Se activa RLS en todas las tablas, sin políticas (= se niega todo).
--    2. Se retiran los permisos de los roles públicos de Supabase.
--  Es idempotente y funciona también en un PostgreSQL que no sea Supabase.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  tabla record;
BEGIN
  FOR tabla IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabla.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated;
  END IF;
END
$$;
