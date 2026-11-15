"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import type { EstadoTarea } from "@/generated/prisma/enums";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, type EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaEstadoTarea, esquemaTarea } from "./esquemas";

type DatosTarea = ReturnType<typeof esquemaTarea.parse>;

async function validarReferencias(tx: Prisma.TransactionClient, d: DatosTarea) {
  const asignado = await tx.usuario.findUnique({ where: { id: d.asignadoAId }, select: { activo: true } });
  if (!asignado?.activo) throw new ErrorDeNegocio("Asigna la tarea a un usuario activo.", "asignadoAId");
  if (d.expedienteId) {
    const exp = await tx.expediente.findFirst({ where: { id: d.expedienteId, deletedAt: null }, select: { id: true } });
    if (!exp) throw new ErrorDeNegocio("El expediente no existe o fue eliminado.", "expedienteId");
  }
}

const completadaAt = (estado: EstadoTarea, anterior?: Date | null) => (estado === "COMPLETADA" ? (anterior ?? new Date()) : null);

const datos = (d: DatosTarea) => ({
  titulo: d.titulo,
  descripcion: d.descripcion ?? null,
  fechaLimite: fechaDesdeInput(d.fechaLimite),
  prioridad: d.prioridad,
  estado: d.estado,
  asignadoAId: d.asignadoAId,
  expedienteId: d.expedienteId ?? null,
});

function refrescar(expedienteId?: string | null) {
  revalidatePath("/tareas");
  revalidatePath("/dashboard");
  if (expedienteId) revalidatePath(`/expedientes/${expedienteId}`);
}

export async function crearTarea(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("tareas:crear");
    const r = esquemaTarea.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    if (r.data.fechaLimite < hoyEnLima()) throw new ErrorDeNegocio("La fecha límite de una tarea nueva no puede estar en el pasado.", "fechaLimite");

    await prisma.$transaction(async (tx) => {
      await validarReferencias(tx, r.data);
      const t = await tx.tarea.create({
        data: { ...datos(r.data), creadoPorId: usuario.id, completadaAt: completadaAt(r.data.estado) },
      });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "CREAR", entidad: "TAREA", entidadId: t.id, cambios: { despues: instantanea(t) } });
    });
    refrescar(r.data.expedienteId);
    return { ok: true, mensaje: "Tarea creada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarTarea(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("tareas:editar");
    const r = esquemaTarea.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("La tarea ya no existe o fue eliminada.");
      await validarReferencias(tx, r.data);
      const actualizada = await tx.tarea.update({
        where: { id },
        data: { ...datos(r.data), completadaAt: completadaAt(r.data.estado, actual.completadaAt) },
      });
      const cambios = diferencias(actual, actualizada);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "TAREA", entidadId: id, cambios });
      }
    });
    refrescar(r.data.expedienteId);
    return { ok: true, mensaje: "Tarea actualizada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

/**
 * Cambio rápido de estado. Lo puede hacer quien tiene permiso de editar
 * tareas o la persona a quien está asignada (p. ej. un Asistente).
 */
export async function cambiarEstadoTarea(id: string, estado: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("tareas:ver");
    const validado = esquemaEstadoTarea.safeParse(estado);
    if (!validado.success) return { mensaje: "Estado no válido." };
    const nuevo = validado.data;

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("La tarea ya no existe o fue eliminada.");
      if (!tienePermiso(usuario.rol, "tareas:editar") && actual.asignadoAId !== usuario.id) {
        throw new ErrorDeAutorizacion("SIN_PERMISO");
      }
      if (actual.estado === nuevo) return actual.expedienteId;
      await tx.tarea.update({ where: { id }, data: { estado: nuevo, completadaAt: completadaAt(nuevo, actual.completadaAt) } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "TAREA", entidadId: id,
        cambios: { antes: { estado: actual.estado }, despues: { estado: nuevo } },
      });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Estado de la tarea actualizado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarTarea(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("tareas:eliminar");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("La tarea ya no existe o fue eliminada.");
      await tx.tarea.update({ where: { id }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ELIMINAR", entidad: "TAREA", entidadId: id, cambios: { antes: instantanea(actual) } });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Tarea eliminada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}
