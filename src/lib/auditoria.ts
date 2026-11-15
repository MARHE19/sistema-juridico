import "server-only";

import { headers } from "next/headers";

import type { AccionAuditoria, EntidadAuditada } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { obtenerIpCliente } from "@/lib/red";

/** Campos que nunca se guardan en el historial (ruido o datos sensibles). */
const CAMPOS_EXCLUIDOS = new Set(["createdAt", "updatedAt", "password", "token"]);

type Valor = string | number | boolean | null;
type Registro = Record<string, unknown>;

/** Convierte Decimal, Date y BigInt a valores JSON estables. */
function normalizar(valor: unknown): Valor {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === "bigint") return valor.toString();
  if (typeof valor === "object" && "toFixed" in valor && typeof valor.toFixed === "function") {
    return (valor as { toFixed: (d: number) => string }).toFixed(2); // Prisma.Decimal
  }
  if (typeof valor === "string" || typeof valor === "number" || typeof valor === "boolean") return valor;
  return JSON.stringify(valor);
}

function limpiar(registro: Registro): Record<string, Valor> {
  return Object.fromEntries(
    Object.entries(registro)
      .filter(([clave, valor]) => !CAMPOS_EXCLUIDOS.has(clave) && (typeof valor !== "object" || valor === null || valor instanceof Date || "toFixed" in valor))
      .map(([clave, valor]) => [clave, normalizar(valor)]),
  );
}

/** Solo los campos que cambiaron: { antes: {...}, despues: {...} }. */
export function diferencias(antes: Registro, despues: Registro) {
  const a = limpiar(antes);
  const d = limpiar(despues);
  const claves = [...new Set([...Object.keys(a), ...Object.keys(d)])].filter((k) => a[k] !== d[k]);
  return {
    antes: Object.fromEntries(claves.map((k) => [k, a[k] ?? null])),
    despues: Object.fromEntries(claves.map((k) => [k, d[k] ?? null])),
  };
}

/** Instantánea de un registro creado o eliminado. */
export function instantanea(registro: Registro) {
  return limpiar(registro);
}

/**
 * Registra una acción en la tabla de auditoría. Se llama DENTRO de la misma
 * transacción que el cambio: si la auditoría falla, el cambio se revierte.
 */
export async function registrarAuditoria(
  tx: Prisma.TransactionClient,
  datos: {
    usuarioId: string;
    accion: AccionAuditoria;
    entidad: EntidadAuditada;
    entidadId: string;
    cambios?: Prisma.InputJsonValue;
  },
): Promise<void> {
  const cabeceras = await headers();
  await tx.auditoria.create({
    data: {
      ...datos,
      ip: obtenerIpCliente(cabeceras),
      userAgent: cabeceras.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
}
