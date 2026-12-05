"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { Rol, type EstadoTarea } from "@/generated/prisma/enums";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { accesoAExpediente, autorizarEnExpediente, noEncontrado, tieneAccesoAlExpediente } from "@/lib/acceso";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, type EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { autorizar, type UsuarioActual } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaEstadoTarea, esquemaTarea } from "./esquemas";

type DatosTarea = ReturnType<typeof esquemaTarea.parse>;
type Tx = Prisma.TransactionClient;
type TareaActual = { expedienteId: string | null; creadoPorId: string; asignadoAId: string };

/**
 * Reglas de tareas (heredan el permiso del expediente):
 *  - Con expediente: crearla exige "crearTareas" (responsable, colaborador o
 *    Admin); editarla o eliminarla, "gestionarTareas" (responsable o Admin).
 *  - Sin expediente: la ven quien la creó, la persona asignada y el Admin;
 *    la editan o eliminan quien la creó y el Admin.
 *  - Quien la tiene asignada (y la ve) puede cambiar su avance, salvo cancelarla.
 *
 * Devuelve si el usuario puede gestionarla. Si no puede verla, lanza
 * NO_ENCONTRADO (para él no existe).
 */
async function permisoSobreTarea(tx: Tx, usuario: UsuarioActual, t: TareaActual): Promise<{ gestionar: boolean }> {
  if (t.expedienteId) {
    const acceso = await accesoAExpediente(usuario, t.expedienteId, tx);
    if (!acceso) throw noEncontrado();
    return { gestionar: acceso.permisos.gestionarTareas };
  }
  const esAdmin = usuario.rol === Rol.ADMIN;
  if (!esAdmin && t.creadoPorId !== usuario.id && t.asignadoAId !== usuario.id) throw noEncontrado();
  return { gestionar: esAdmin || t.creadoPorId === usuario.id };
}

/** La persona asignada debe estar activa y, si hay expediente, tener acceso a él. */
async function validarAsignacion(tx: Tx, d: DatosTarea) {
  const asignado = await tx.usuario.findUnique({ where: { id: d.asignadoAId }, select: { activo: true } });
  if (!asignado?.activo) throw new ErrorDeNegocio("Asigna la tarea a un usuario activo.", "asignadoAId");
  if (d.expedienteId && !(await tieneAccesoAlExpediente(d.asignadoAId, d.expedienteId, tx))) {
    throw new ErrorDeNegocio("Esa persona no tiene acceso al expediente. Compártelo con ella primero (pestaña Equipo).", "asignadoAId");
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
    const usuario = await autorizar("tareas:ver");
    const r = esquemaTarea.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    if (r.data.fechaLimite < hoyEnLima()) throw new ErrorDeNegocio("La fecha límite de una tarea nueva no puede estar en el pasado.", "fechaLimite");

    await prisma.$transaction(async (tx) => {
      if (r.data.expedienteId) await autorizarEnExpediente(r.data.expedienteId, "crearTareas", tx);
      await validarAsignacion(tx, r.data);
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
    const usuario = await autorizar("tareas:ver");
    const r = esquemaTarea.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw noEncontrado();
      if (!(await permisoSobreTarea(tx, usuario, actual)).gestionar) throw new ErrorDeAutorizacion("SIN_PERMISO");
      // Si cambia de expediente (o pasa a tener uno), también debe poder gestionarla allí.
      const destino = r.data.expedienteId ?? null;
      if (destino !== actual.expedienteId) {
        if (!(await permisoSobreTarea(tx, usuario, { ...actual, expedienteId: destino })).gestionar) {
          throw new ErrorDeAutorizacion("SIN_PERMISO");
        }
      }
      await validarAsignacion(tx, r.data);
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
 * Cambio rápido de estado. Lo puede hacer quien gestiona la tarea o la
 * persona a quien está asignada, si tiene acceso (p. ej. para marcarla como
 * hecha); esta última no puede cancelarla.
 */
export async function cambiarEstadoTarea(id: string, estado: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("tareas:ver");
    const validado = esquemaEstadoTarea.safeParse(estado);
    if (!validado.success) return { mensaje: "Estado no válido." };
    const nuevo = validado.data;

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw noEncontrado();
      const { gestionar } = await permisoSobreTarea(tx, usuario, actual);
      const asignadaAMi = actual.asignadoAId === usuario.id;
      if (!gestionar && (!asignadaAMi || nuevo === "CANCELADA")) throw new ErrorDeAutorizacion("SIN_PERMISO");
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
    const usuario = await autorizar("tareas:ver");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.tarea.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw noEncontrado();
      if (!(await permisoSobreTarea(tx, usuario, actual)).gestionar) throw new ErrorDeAutorizacion("SIN_PERMISO");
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
