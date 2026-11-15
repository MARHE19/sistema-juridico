"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput } from "@/lib/formato";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaParte, esquemaResolucion } from "./esquemas";

/** Partes y resoluciones de un expediente (se gestionan desde su ficha). */

async function expedienteVigente(tx: Prisma.TransactionClient, expedienteId: string) {
  const e = await tx.expediente.findFirst({ where: { id: expedienteId, deletedAt: null }, select: { id: true } });
  if (!e) throw new ErrorDeNegocio("El expediente ya no existe o fue eliminado.");
}

const refrescar = (expedienteId: string) => revalidatePath(`/expedientes/${expedienteId}`);

// ── Partes ───────────────────────────────────────────────────────────────────

export async function crearParte(expedienteId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:editar");
    const r = esquemaParte.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      await expedienteVigente(tx, expedienteId);
      const parte = await tx.parte.create({
        data: {
          expedienteId,
          tipo: r.data.tipo,
          nombre: r.data.nombre,
          tipoDocumento: r.data.tipoDocumento ?? null,
          numeroDocumento: r.data.numeroDocumento ?? null,
          abogado: r.data.abogado ?? null,
        },
      });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "CREAR", entidad: "PARTE", entidadId: parte.id,
        cambios: { despues: instantanea(parte) },
      });
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Parte agregada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarParte(parteId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:editar");
    const r = esquemaParte.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.parte.findFirst({ where: { id: parteId, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("La parte ya no existe o fue eliminada.");

      // Los datos del cliente se mantienen en el módulo Clientes: aquí solo cambia su rol.
      const datos = actual.esCliente
        ? { tipo: r.data.tipo }
        : {
            tipo: r.data.tipo,
            nombre: r.data.nombre,
            tipoDocumento: r.data.tipoDocumento ?? null,
            numeroDocumento: r.data.numeroDocumento ?? null,
            abogado: r.data.abogado ?? null,
          };
      const actualizada = await tx.parte.update({ where: { id: parteId }, data: datos });
      const cambios = diferencias(actual, actualizada);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "PARTE", entidadId: parteId, cambios });
      }
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Parte actualizada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarParte(parteId: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:eliminarDetalle");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.parte.findFirst({ where: { id: parteId, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("La parte ya no existe o fue eliminada.");
      if (actual.esCliente) throw new ErrorDeNegocio("No se puede quitar al cliente del expediente.");
      await tx.parte.update({ where: { id: parteId }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "ELIMINAR", entidad: "PARTE", entidadId: parteId,
        cambios: { antes: instantanea(actual) },
      });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Parte eliminada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Resoluciones ─────────────────────────────────────────────────────────────

function datosResolucion(d: ReturnType<typeof esquemaResolucion.parse>) {
  return {
    numero: d.numero,
    tipo: d.tipo,
    fechaEmision: fechaDesdeInput(d.fechaEmision),
    fechaNotificacion: d.fechaNotificacion ? fechaDesdeInput(d.fechaNotificacion) : null,
    sumilla: d.sumilla,
  };
}

export async function crearResolucion(expedienteId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:editar");
    const r = esquemaResolucion.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      await expedienteVigente(tx, expedienteId);
      const res = await tx.resolucion.create({ data: { expedienteId, ...datosResolucion(r.data) } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "CREAR", entidad: "RESOLUCION", entidadId: res.id,
        cambios: { despues: instantanea(res) },
      });
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: `Resolución N.° ${r.data.numero} registrada.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarResolucion(resolucionId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:editar");
    const r = esquemaResolucion.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.resolucion.findFirst({ where: { id: resolucionId, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("La resolución ya no existe o fue eliminada.");
      const actualizada = await tx.resolucion.update({ where: { id: resolucionId }, data: datosResolucion(r.data) });
      const cambios = diferencias(actual, actualizada);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "RESOLUCION", entidadId: resolucionId, cambios });
      }
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Resolución actualizada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarResolucion(resolucionId: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:eliminarDetalle");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.resolucion.findFirst({ where: { id: resolucionId, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("La resolución ya no existe o fue eliminada.");
      await tx.resolucion.update({ where: { id: resolucionId }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "ELIMINAR", entidad: "RESOLUCION", entidadId: resolucionId,
        cambios: { antes: instantanea(actual) },
      });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Resolución eliminada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}
