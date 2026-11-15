import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ConnectionOptions } from "node:tls";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/** Certificado público de la autoridad de Supabase (Database Settings → SSL Configuration). */
const RUTA_CA_SUPABASE = path.join(process.cwd(), "certs", "supabase-ca.crt");

/**
 * La conexión siempre va cifrada con TLS. Si existe el certificado de la
 * autoridad de Supabase, además se verifica la identidad del servidor
 * (evita ataques de intermediario). En producción la verificación es obligatoria.
 */
function opcionesTls(): ConnectionOptions {
  if (existsSync(RUTA_CA_SUPABASE)) {
    return { ca: readFileSync(RUTA_CA_SUPABASE, "utf8"), rejectUnauthorized: true };
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(`Falta el certificado ${RUTA_CA_SUPABASE}: no se permite TLS sin verificar en producción.`);
  }
  console.warn("[db] Sin certs/supabase-ca.crt: TLS activo pero sin verificar el servidor (solo desarrollo).");
  return { rejectUnauthorized: false };
}

/**
 * Cliente Prisma único para toda la aplicación.
 * En desarrollo se reutiliza entre recargas en caliente para no abrir
 * una conexión nueva cada vez que Next.js recompila.
 */
function crearCliente(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, ssl: opcionesTls() }),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalParaPrisma.prisma ?? crearCliente();

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prisma = prisma;
}
