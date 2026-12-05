-- ─────────────────────────────────────────────────────────────────────────────
--  Permisos por expediente: abogado responsable + accesos compartidos.
--
--  NO BORRA DATOS. Escrita a mano a partir de `prisma migrate diff`: Prisma
--  proponía DROP COLUMN "abogadoId" + ADD COLUMN "abogadoResponsableId", lo que
--  habría perdido el responsable de cada expediente. Aquí la columna se
--  RENOMBRA (conserva los valores) y se renombran su índice y su clave foránea
--  con los nombres que espera Prisma.
--
--  La asignación de datos a los expedientes existentes va en esta misma
--  migración (no en el seed) para que se aplique también en producción.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Nuevos tipos ─────────────────────────────────────────────────────────────
CREATE TYPE "NivelAcceso" AS ENUM ('LECTURA', 'COLABORADOR');

ALTER TYPE "EntidadAuditada" ADD VALUE 'ACCESO_EXPEDIENTE';

-- 2. Abogado responsable: renombrar sin perder datos ─────────────────────────
ALTER TABLE "expedientes" RENAME COLUMN "abogadoId" TO "abogadoResponsableId";
ALTER TABLE "expedientes" RENAME CONSTRAINT "expedientes_abogadoId_fkey" TO "expedientes_abogadoResponsableId_fkey";
ALTER INDEX "expedientes_abogadoId_idx" RENAME TO "expedientes_abogadoResponsableId_idx";

-- 3. Accesos compartidos ──────────────────────────────────────────────────────
CREATE TABLE "accesos_expediente" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "nivel" "NivelAcceso" NOT NULL,
    "verPagos" BOOLEAN NOT NULL DEFAULT false,
    "venceEl" DATE,
    "otorgadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accesos_expediente_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "accesos_expediente_usuarioId_idx" ON "accesos_expediente"("usuarioId");
CREATE UNIQUE INDEX "accesos_expediente_expedienteId_usuarioId_key" ON "accesos_expediente"("expedienteId", "usuarioId");

ALTER TABLE "accesos_expediente" ADD CONSTRAINT "accesos_expediente_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "accesos_expediente" ADD CONSTRAINT "accesos_expediente_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "accesos_expediente" ADD CONSTRAINT "accesos_expediente_otorgadoPorId_fkey" FOREIGN KEY ("otorgadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Misma protección frente a la Data API de Supabase que el resto de tablas.
ALTER TABLE "accesos_expediente" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "accesos_expediente" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "accesos_expediente" FROM authenticated;
  END IF;
END
$$;

-- 4. Datos existentes ─────────────────────────────────────────────────────────

-- 4.1. El responsable debe ser Admin o Abogado. Hasta ahora la aplicación ya lo
--      exigía, pero un usuario pudo cambiar de rol después. Esos expedientes
--      pasan al Administrador activo más antiguo, y la persona que estaba a
--      cargo conserva el acceso como colaboradora (sin ver pagos).
INSERT INTO "accesos_expediente" ("id", "expedienteId", "usuarioId", "nivel", "verPagos", "otorgadoPorId", "updatedAt")
SELECT gen_random_uuid()::text, e."id", e."abogadoResponsableId", 'COLABORADOR', false, admin."id", CURRENT_TIMESTAMP
  FROM "expedientes" e
  JOIN "usuarios" u ON u."id" = e."abogadoResponsableId"
 CROSS JOIN (SELECT "id" FROM "usuarios" WHERE "rol" = 'ADMIN' AND "activo" ORDER BY "createdAt" LIMIT 1) admin
 WHERE u."rol" NOT IN ('ADMIN', 'ABOGADO');

UPDATE "expedientes" e
   SET "abogadoResponsableId" = admin."id"
  FROM "usuarios" u,
       (SELECT "id" FROM "usuarios" WHERE "rol" = 'ADMIN' AND "activo" ORDER BY "createdAt" LIMIT 1) admin
 WHERE u."id" = e."abogadoResponsableId"
   AND u."rol" NOT IN ('ADMIN', 'ABOGADO');

-- 4.2. Una tarea con expediente solo puede asignarse a alguien con acceso a él.
--      A quien tiene tareas ABIERTAS (pendientes o en progreso) en un expediente
--      que no es suyo se le da acceso de colaborador, otorgado por el
--      responsable, para que no pierda de vista su trabajo. Los Administradores
--      no lo necesitan (ven todo).
INSERT INTO "accesos_expediente" ("id", "expedienteId", "usuarioId", "nivel", "verPagos", "otorgadoPorId", "updatedAt")
SELECT gen_random_uuid()::text, t."expedienteId", t."asignadoAId", 'COLABORADOR', false, e."abogadoResponsableId", CURRENT_TIMESTAMP
  FROM (SELECT DISTINCT "expedienteId", "asignadoAId"
          FROM "tareas"
         WHERE "expedienteId" IS NOT NULL
           AND "deletedAt" IS NULL
           AND "estado" IN ('PENDIENTE', 'EN_PROGRESO')) t
  JOIN "expedientes" e ON e."id" = t."expedienteId"
  JOIN "usuarios" u ON u."id" = t."asignadoAId"
 WHERE e."deletedAt" IS NULL
   AND u."rol" <> 'ADMIN'
   AND e."abogadoResponsableId" <> t."asignadoAId"
ON CONFLICT ("expedienteId", "usuarioId") DO NOTHING;
