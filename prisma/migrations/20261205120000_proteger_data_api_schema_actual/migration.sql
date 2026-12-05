-- ─────────────────────────────────────────────────────────────────────────────
--  Protección frente a la Data API de Supabase, para el schema ACTUAL.
--
--  La migración 20261115010307_proteger_data_api_supabase quedó escrita para el
--  schema "public" (producción). Desde que existe el schema "desarrollo"
--  (entorno local, mismo proyecto de Supabase) se necesita la misma protección
--  en el schema donde se aplican las migraciones, que la CLI de Prisma fija con
--  el parámetro ?schema= de DIRECT_URL (current_schema()).
--
--  Hace lo mismo que la anterior: RLS activo sin políticas en todas las tablas
--  (= se niega todo a los roles sujetos a RLS) y sin permisos para "anon" ni
--  "authenticated". Es idempotente: en "public" no cambia nada.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  esquema text := current_schema();
  tabla record;
BEGIN
  FOR tabla IN
    SELECT tablename FROM pg_tables WHERE schemaname = esquema
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', esquema, tabla.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM anon', esquema);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM anon', esquema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE ALL ON TABLES FROM anon', esquema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE ALL ON SEQUENCES FROM anon', esquema);
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM authenticated', esquema);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM authenticated', esquema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE ALL ON TABLES FROM authenticated', esquema);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I REVOKE ALL ON SEQUENCES FROM authenticated', esquema);
  END IF;
END
$$;
