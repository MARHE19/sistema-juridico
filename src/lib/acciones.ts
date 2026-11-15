import "server-only";

import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { ErrorDeAutorizacion, type EstadoFormulario } from "@/lib/errores";

/** Error de negocio con un mensaje apto para mostrar al usuario. */
export class ErrorDeNegocio extends Error {
  constructor(
    mensaje: string,
    public readonly campo?: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeNegocio";
  }
}

/** Convierte un error de validación de Zod en errores por campo. */
export function erroresDeValidacion<C extends string>(error: z.ZodError): EstadoFormulario<C> {
  return {
    mensaje: "Revisa los campos marcados.",
    errores: z.flattenError(error).fieldErrors as EstadoFormulario<C>["errores"],
  };
}

/**
 * Conflicto entre dos transacciones serializables simultáneas (PostgreSQL
 * 40001): una se revierte. Prisma lo informa como P2034 si ocurre durante una
 * consulta, o como error del adaptador si ocurre al confirmar (COMMIT).
 */
function esConflictoDeTransaccion(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code === "P2034";
  const causa = error instanceof Error ? (error.cause as { kind?: string; originalCode?: string } | undefined) : undefined;
  return causa?.kind === "TransactionWriteConflict" || causa?.originalCode === "40001";
}

/**
 * Traduce cualquier error de una server action a una respuesta segura:
 * nunca se envían al navegador mensajes internos ni trazas.
 */
export function respuestaDeError<C extends string>(error: unknown): EstadoFormulario<C> {
  if (error instanceof ErrorDeAutorizacion) return { mensaje: error.message };
  if (error instanceof ErrorDeNegocio) {
    return error.campo
      ? { mensaje: error.message, errores: { [error.campo]: [error.message] } as EstadoFormulario<C>["errores"] }
      : { mensaje: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return { mensaje: "Ya existe un registro con esos datos." };
    if (error.code === "P2025") return { mensaje: "El registro ya no existe o fue eliminado." };
  }
  if (esConflictoDeTransaccion(error)) {
    return { mensaje: "Otro usuario modificó estos datos al mismo tiempo. Intenta de nuevo." };
  }
  console.error("[accion]", error);
  return { mensaje: "Ocurrió un error inesperado. Intenta de nuevo." };
}
