import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Configuración de la CLI de Prisma (migraciones, seed, studio).
 * Las migraciones usan la conexión directa (DIRECT_URL); la aplicación
 * usa el pooler (DATABASE_URL) a través del adaptador en src/lib/db.ts.
 * `prisma generate` no necesita conexión, por eso la URL no se exige aquí.
 */
function conTls(url: string | undefined): string {
  if (!url) return "";
  const u = new URL(url);
  // Supabase acepta TLS pero no lo exige: lo forzamos para no enviar datos en claro.
  if (!u.searchParams.has("sslmode")) u.searchParams.set("sslmode", "require");
  return u.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: conTls(process.env.DIRECT_URL),
  },
});
