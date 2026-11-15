"use server";

import { revalidatePath } from "next/cache";

import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { fechaHoraDesdeInputs } from "@/lib/formato";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { procesarAlertasDeAudiencias, type ResultadoAlertas } from "./alertas";
import { esquemaAudiencia } from "./esquemas";

function refrescar(expedienteId: string) {
  revalidatePath("/audiencias");
  revalidatePath(`/expedientes/${expedienteId}`);
  revalidatePath("/", "layout"); // contador de audiencias próximas del sidebar
}

function datos(d: ReturnType<typeof esquemaAudiencia.parse>) {
  return {
    tipo: d.tipo,
    fechaHora: fechaHoraDesdeInputs(d.fecha, d.hora),
    modalidad: d.modalidad,
    lugar: d.lugar,
    estado: d.estado,
    resultado: d.resultado ?? null,
  };
}

export async function crearAudiencia(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("audiencias:crear");
    const r = esquemaAudiencia.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      const exp = await tx.expediente.findFirst({ where: { id: r.data.expedienteId, deletedAt: null }, select: { estado: true } });
      if (!exp) throw new ErrorDeNegocio("El expediente no existe o fue eliminado.", "expedienteId");
      if (exp.estado === "CONCLUIDO") throw new ErrorDeNegocio("El expediente está concluido: no admite nuevas audiencias.", "expedienteId");
      const a = await tx.audiencia.create({ data: { expedienteId: r.data.expedienteId, ...datos(r.data) } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "CREAR", entidad: "AUDIENCIA", entidadId: a.id, cambios: { despues: instantanea(a) } });
    });
    refrescar(r.data.expedienteId);
    return { ok: true, mensaje: "Audiencia programada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarAudiencia(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("audiencias:editar");
    const r = esquemaAudiencia.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.audiencia.findFirst({ where: { id, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("La audiencia ya no existe o fue eliminada.");
      if (r.data.expedienteId !== actual.expedienteId) {
        throw new ErrorDeNegocio("Una audiencia no puede cambiar de expediente.", "expedienteId");
      }
      const nuevos = datos(r.data);
      // Si se reprograma, el recordatorio debe volver a enviarse para la nueva fecha.
      const reprogramada = nuevos.fechaHora.getTime() !== actual.fechaHora.getTime();
      const actualizada = await tx.audiencia.update({
        where: { id },
        data: { ...nuevos, ...(reprogramada && { alertaEnviadaAt: null }) },
      });
      const cambios = diferencias(actual, actualizada);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "AUDIENCIA", entidadId: id, cambios });
      }
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Audiencia actualizada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarAudiencia(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("audiencias:eliminar");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.audiencia.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("La audiencia ya no existe o fue eliminada.");
      await tx.audiencia.update({ where: { id }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ELIMINAR", entidad: "AUDIENCIA", entidadId: id, cambios: { antes: instantanea(actual) } });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Audiencia eliminada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

/** Botón "Enviar alertas ahora". */
export async function enviarAlertasAhora(): Promise<EstadoFormulario & { resultado?: ResultadoAlertas }> {
  try {
    await autorizar("audiencias:enviarAlertas");
    const resultado = await procesarAlertasDeAudiencias();
    revalidatePath("/audiencias");
    const n = resultado.detalle.length;
    const mensaje =
      n === 0
        ? "No hay audiencias pendientes de recordatorio."
        : resultado.simulado
          ? `Modo simulación (SMTP sin configurar): se enviarían ${n} recordatorio${n === 1 ? "" : "s"}.`
          : `Se enviaron ${resultado.enviadas} recordatorio${resultado.enviadas === 1 ? "" : "s"}${resultado.fallidas ? `; ${resultado.fallidas} fallaron` : ""}.`;
    return { ok: resultado.fallidas === 0, mensaje, resultado };
  } catch (error) {
    return respuestaDeError(error);
  }
}
