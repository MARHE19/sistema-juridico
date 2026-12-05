import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ConnectionOptions } from "node:tls";

import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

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
 * Schema de PostgreSQL donde viven las tablas, tomado del parámetro
 * `schema` de DATABASE_URL (igual que hace la CLI de Prisma con DIRECT_URL):
 *   - "public"     → producción (Vercel);
 *   - "desarrollo" → entorno local.
 * El adaptador de pg NO lee ese parámetro por sí solo: hay que pasárselo.
 */
function leerConexion(): { connectionString: string; schema: string } {
  const texto = process.env.DATABASE_URL;
  if (!texto) {
    throw new Error("Falta la variable de entorno DATABASE_URL (ver .env.example).");
  }
  const url = new URL(texto);
  const schema = url.searchParams.get("schema") ?? "public";
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new Error(`Nombre de schema inválido en DATABASE_URL: ${schema}`);
  }
  url.searchParams.delete("schema");
  return { connectionString: url.toString(), schema };
}

const conexion = leerConexion();

/** Schema activo ("public" en producción, "desarrollo" en local). */
export const SCHEMA_BD = conexion.schema;

/**
 * Nombre de tabla calificado con el schema activo, para consultas SQL
 * escritas a mano ($queryRaw). Sin esto irían siempre al schema "public".
 */
export function tablaSql(tabla: string): Prisma.Sql {
  if (!/^[a-z_][a-z0-9_]*$/.test(tabla)) throw new Error(`Nombre de tabla inválido: ${tabla}`);
  return Prisma.raw(`"${SCHEMA_BD}"."${tabla}"`);
}

/**
 * Cliente Prisma único para toda la aplicación.
 * En desarrollo se reutiliza entre recargas en caliente para no abrir
 * una conexión nueva cada vez que Next.js recompila.
 */
function crearCliente(): PrismaClient {
  const { connectionString, schema } = conexion;
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, ssl: opcionesTls() }, { schema }),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalParaPrisma.prisma ?? crearCliente();

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prisma = prisma;
}
