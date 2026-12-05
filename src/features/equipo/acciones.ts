"use server";

import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";
import { Rol } from "@/generated/prisma/enums";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { autorizarEnExpediente, noEncontrado } from "@/lib/acceso";
import { diferencias, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput } from "@/lib/formato";
import { desdeFormData } from "@/lib/validacion";

import { esquemaEdicionAcceso, esquemaNuevoAcceso } from "./esquemas";

/**
 * Equipo de un expediente: compartirlo con abogados o asistentes.
 * Solo el responsable y el Admin ("compartir"); se verifica dentro de la
 * transacción. Los Administradores no se agregan: ya ven todo.
 *
 * Auditoría: cada acceso otorgado, cambiado o revocado se registra como
 * ACCESO_EXPEDIENTE con el id del EXPEDIENTE (así aparece en su historial)
 * y con la persona afectada dentro de `cambios`.
 */

type Tx = Prisma.TransactionClient;

/** Datos del acceso que se guardan en la auditoría. */
const resumenAcceso = (a: { nivel: string; verPagos: boolean; venceEl: Date | null }) => ({
  nivel: a.nivel,
  verPagos: a.verPagos,
  venceEl: a.venceEl ? a.venceEl.toISOString().slice(0, 10) : null,
});

const refrescar = (expedienteId: string) => {
  revalidatePath(`/expedientes/${expedienteId}`);
  revalidatePath("/expedientes");
};

export async function agregarAcceso(expedienteId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const r = esquemaNuevoAcceso.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const d = r.data;

    const nombre = await prisma.$transaction(async (tx) => {
      const { usuario, acceso } = await autorizarEnExpediente(expedienteId, "compartir", tx);
      const persona = await tx.usuario.findUnique({ where: { id: d.usuarioId }, select: { nombre: true, rol: true, activo: true } });
      if (!persona?.activo) throw new ErrorDeNegocio("Elige un usuario activo.", "usuarioId");
      if (persona.rol === Rol.ADMIN) throw new ErrorDeNegocio("Los administradores ya ven todos los expedientes.", "usuarioId");
      if (d.usuarioId === acceso.expediente.abogadoResponsableId) {
        throw new ErrorDeNegocio("Es el abogado responsable: ya tiene acceso completo.", "usuarioId");
      }
      const existente = await tx.accesoExpediente.findUnique({
        where: { expedienteId_usuarioId: { expedienteId, usuarioId: d.usuarioId } },
        select: { id: true },
      });
      if (existente) throw new ErrorDeNegocio("Esa persona ya forma parte del equipo.", "usuarioId");
      const creado = await tx.accesoExpediente.create({
        data: {
          expedienteId,
          usuarioId: d.usuarioId,
          nivel: d.nivel,
          verPagos: d.verPagos,
          venceEl: d.venceEl ? fechaDesdeInput(d.venceEl) : null,
          otorgadoPorId: usuario.id,
        },
      });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        accion: "CREAR",
        entidad: "ACCESO_EXPEDIENTE",
        entidadId: expedienteId,
        cambios: { persona: { id: d.usuarioId, nombre: persona.nombre }, despues: resumenAcceso(creado) },
      });
      return persona.nombre;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: `Expediente compartido con ${nombre}.` };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { mensaje: "Esa persona ya forma parte del equipo.", errores: { usuarioId: ["Ya forma parte del equipo."] } };
    }
    return respuestaDeError(error);
  }
}

/** Busca el acceso y verifica que el usuario pueda gestionar el equipo de su expediente. */
async function accesoGestionable(tx: Tx, accesoId: string) {
  const actual = await tx.accesoExpediente.findUnique({ where: { id: accesoId }, include: { usuario: { select: { nombre: true } } } });
  if (!actual) throw noEncontrado();
  const { usuario } = await autorizarEnExpediente(actual.expedienteId, "compartir", tx);
  return { actual, usuario };
}

export async function editarAcceso(accesoId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const r = esquemaEdicionAcceso.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const d = r.data;

    const actual = await prisma.$transaction(async (tx) => {
      const { actual, usuario } = await accesoGestionable(tx, accesoId);
      const actualizado = await tx.accesoExpediente.update({
        where: { id: accesoId },
        data: { nivel: d.nivel, verPagos: d.verPagos, venceEl: d.venceEl ? fechaDesdeInput(d.venceEl) : null },
      });
      const cambios = diferencias(resumenAcceso(actual), resumenAcceso(actualizado));
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, {
          usuarioId: usuario.id,
          accion: "ACTUALIZAR",
          entidad: "ACCESO_EXPEDIENTE",
          entidadId: actual.expedienteId,
          cambios: { persona: { id: actual.usuarioId, nombre: actual.usuario.nombre }, ...cambios },
        });
      }
      return actual;
    });
    refrescar(actual.expedienteId);
    return { ok: true, mensaje: `Acceso de ${actual.usuario.nombre} actualizado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

/**
 * Quitar a alguien del equipo. Si tiene tareas abiertas en el expediente,
 * primero hay que reasignarlas: una tarea solo puede estar asignada a quien
 * tiene acceso.
 */
export async function quitarAcceso(accesoId: string): Promise<EstadoFormulario> {
  try {
    const actual = await prisma.$transaction(async (tx) => {
      const { actual, usuario } = await accesoGestionable(tx, accesoId);
      const abiertas = await tx.tarea.count({
        where: { expedienteId: actual.expedienteId, asignadoAId: actual.usuarioId, deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] } },
      });
      if (abiertas > 0) {
        throw new ErrorDeNegocio(
          `${actual.usuario.nombre} tiene ${abiertas} tarea${abiertas === 1 ? "" : "s"} abierta${abiertas === 1 ? "" : "s"} en este expediente. Reasígnala${abiertas === 1 ? "" : "s"} antes de quitarle el acceso.`,
        );
      }
      await tx.accesoExpediente.delete({ where: { id: accesoId } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        accion: "ELIMINAR",
        entidad: "ACCESO_EXPEDIENTE",
        entidadId: actual.expedienteId,
        cambios: { persona: { id: actual.usuarioId, nombre: actual.usuario.nombre }, antes: resumenAcceso(actual) },
      });
      return actual;
    });
    refrescar(actual.expedienteId);
    return { ok: true, mensaje: `${actual.usuario.nombre} ya no tiene acceso al expediente.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}
