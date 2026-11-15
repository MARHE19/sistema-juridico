"use server";

import { APIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { registrarFalloDeCuenta, verificarBloqueoCuenta } from "@/features/auth/limite-intentos";
import { esquemaCambiarMiContrasena } from "@/features/usuarios/esquemas";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaEstudio, esquemaEtapa, esquemaJuzgado } from "./esquemas";

// ── Mi cuenta ────────────────────────────────────────────────────────────────

/**
 * Cambio de la propia contraseña. Exige la actual (verificada con bcrypt por
 * Better Auth), cuenta los fallos para el bloqueo y cierra las demás sesiones.
 */
export async function cambiarMiContrasena(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("dashboard:ver");
    const r = esquemaCambiarMiContrasena.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const estado = await prisma.usuario.findUnique({ where: { id: usuario.id }, select: { bloqueadoHasta: true } });
    const bloqueo = verificarBloqueoCuenta(estado?.bloqueadoHasta ?? null);
    if (!bloqueo.permitido) return { mensaje: `Demasiados intentos. Intenta de nuevo en ${bloqueo.minutosRestantes} min.` };

    try {
      await auth.api.changePassword({
        body: { currentPassword: r.data.actual, newPassword: r.data.contrasena, revokeOtherSessions: true },
        headers: await headers(),
      });
    } catch (error) {
      if (error instanceof APIError) {
        await registrarFalloDeCuenta(usuario.id);
        return { mensaje: "Revisa los campos marcados.", errores: { actual: ["La contraseña actual no es correcta."] } };
      }
      throw error;
    }

    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id: usuario.id }, data: { intentosFallidos: 0 } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "USUARIO", entidadId: usuario.id,
        cambios: { despues: { contrasena: "cambiada por el propio usuario" } },
      });
    });
    return { ok: true, mensaje: "Contraseña actualizada. Se cerraron tus otras sesiones." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Datos del estudio ────────────────────────────────────────────────────────

export async function guardarConfiguracion(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    const r = esquemaEstudio.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const datos = {
      nombre: r.data.nombre,
      ruc: r.data.ruc ?? null,
      direccion: r.data.direccion ?? null,
      telefono: r.data.telefono ?? null,
      email: r.data.email ?? null,
      tamanoMaxArchivoMb: r.data.tamanoMaxArchivoMb,
      diasAnticipacionAlerta: r.data.diasAnticipacionAlerta,
    };
    await prisma.$transaction(async (tx) => {
      const actual = await tx.configuracionEstudio.findUnique({ where: { id: 1 } });
      const nueva = await tx.configuracionEstudio.upsert({ where: { id: 1 }, create: { id: 1, ...datos }, update: datos });
      const cambios = actual ? diferencias(actual, nueva) : { despues: instantanea(nueva) };
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "CONFIGURACION", entidadId: "1", cambios });
      }
    });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Configuración guardada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Catálogos: juzgados ──────────────────────────────────────────────────────

export async function guardarJuzgado(id: string | null, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    const r = esquemaJuzgado.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const datos = { nombre: r.data.nombre, distritoJudicial: r.data.distritoJudicial, especialidad: r.data.especialidad ?? null, direccion: r.data.direccion ?? null };

    await prisma.$transaction(async (tx) => {
      const mismoNombre = await tx.juzgado.findUnique({ where: { nombre: datos.nombre }, select: { id: true } });
      if (mismoNombre && mismoNombre.id !== id) throw new ErrorDeNegocio("Ya existe un juzgado con ese nombre.", "nombre");
      if (id) {
        const actual = await tx.juzgado.findUnique({ where: { id } });
        if (!actual) throw new ErrorDeNegocio("El juzgado no existe.");
        const nuevo = await tx.juzgado.update({ where: { id }, data: datos });
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "JUZGADO", entidadId: id, cambios: diferencias(actual, nuevo) });
      } else {
        const nuevo = await tx.juzgado.create({ data: datos });
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "CREAR", entidad: "JUZGADO", entidadId: nuevo.id, cambios: { despues: instantanea(nuevo) } });
      }
    });
    revalidatePath("/configuracion/catalogos");
    return { ok: true, mensaje: id ? "Juzgado actualizado." : "Juzgado agregado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Catálogos: etapas procesales ─────────────────────────────────────────────

export async function guardarEtapa(id: string | null, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    const r = esquemaEtapa.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const datos = { nombre: r.data.nombre, descripcion: r.data.descripcion ?? null, orden: r.data.orden, especialidad: r.data.especialidad ?? null };

    await prisma.$transaction(async (tx) => {
      // La unicidad (especialidad, nombre) no cubre especialidad NULL en PostgreSQL: se verifica aquí.
      const repetida = await tx.etapaProcesal.findFirst({
        where: { nombre: { equals: datos.nombre, mode: "insensitive" }, especialidad: datos.especialidad, ...(id && { id: { not: id } }) },
      });
      if (repetida) throw new ErrorDeNegocio("Ya existe una etapa con ese nombre para esa especialidad.", "nombre");
      if (id) {
        const actual = await tx.etapaProcesal.findUnique({ where: { id } });
        if (!actual) throw new ErrorDeNegocio("La etapa no existe.");
        const enUso = await tx.expediente.count({ where: { etapaId: id, deletedAt: null } });
        if (enUso > 0 && actual.especialidad !== datos.especialidad) {
          throw new ErrorDeNegocio("No se puede cambiar la especialidad de una etapa en uso.", "especialidad");
        }
        const nueva = await tx.etapaProcesal.update({ where: { id }, data: datos });
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "ETAPA_PROCESAL", entidadId: id, cambios: diferencias(actual, nueva) });
      } else {
        const nueva = await tx.etapaProcesal.create({ data: datos });
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "CREAR", entidad: "ETAPA_PROCESAL", entidadId: nueva.id, cambios: { despues: instantanea(nueva) } });
      }
    });
    revalidatePath("/configuracion/catalogos");
    return { ok: true, mensaje: id ? "Etapa actualizada." : "Etapa agregada." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

/** Activa o desactiva un juzgado o una etapa (desactivados no aparecen en formularios nuevos). */
export async function cambiarEstadoCatalogo(tipo: "juzgado" | "etapa", id: string, activo: boolean): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    await prisma.$transaction(async (tx) => {
      if (tipo === "juzgado") await tx.juzgado.update({ where: { id }, data: { activo } });
      else {
        if (!activo) {
          const otras = await tx.etapaProcesal.count({ where: { activo: true, id: { not: id } } });
          if (otras === 0) throw new ErrorDeNegocio("Debe quedar al menos una etapa procesal activa.");
        }
        await tx.etapaProcesal.update({ where: { id }, data: { activo } });
      }
      await registrarAuditoria(tx, {
        usuarioId: admin.id, accion: "ACTUALIZAR", entidad: tipo === "juzgado" ? "JUZGADO" : "ETAPA_PROCESAL", entidadId: id,
        cambios: { antes: { activo: !activo }, despues: { activo } },
      });
    });
    revalidatePath("/configuracion/catalogos");
    return { ok: true, mensaje: activo ? "Activado." : "Desactivado: ya no aparecerá en formularios nuevos." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Papelera: restaurar ──────────────────────────────────────────────────────

/**
 * Restaura un expediente y SOLO los registros que se eliminaron junto con él
 * (misma marca de tiempo del borrado en cascada). Lo eliminado antes, por
 * separado, sigue eliminado.
 */
export async function restaurarExpediente(id: string): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    const codigo = await prisma.$transaction(async (tx) => {
      const e = await tx.expediente.findUnique({ where: { id }, include: { cliente: { select: { nombre: true, deletedAt: true } } } });
      if (!e?.deletedAt) throw new ErrorDeNegocio("El expediente no está en la papelera.");
      if (e.cliente.deletedAt) throw new ErrorDeNegocio(`Primero restaura al cliente ${e.cliente.nombre}.`);

      const marca = { expedienteId: id, deletedAt: e.deletedAt };
      const restaurar = { data: { deletedAt: null } };
      const partes = await tx.parte.updateMany({ where: marca, ...restaurar });
      const audiencias = await tx.audiencia.updateMany({ where: marca, ...restaurar });
      const resoluciones = await tx.resolucion.updateMany({ where: marca, ...restaurar });
      const documentos = await tx.documento.updateMany({ where: marca, ...restaurar });
      const pagos = await tx.pago.updateMany({ where: marca, ...restaurar });
      await tx.expediente.update({ where: { id }, data: { deletedAt: null } });

      await registrarAuditoria(tx, {
        usuarioId: admin.id, accion: "RESTAURAR", entidad: "EXPEDIENTE", entidadId: id,
        cambios: {
          relacionadosRestaurados: {
            partes: partes.count, audiencias: audiencias.count, resoluciones: resoluciones.count, documentos: documentos.count, pagos: pagos.count,
          },
        },
      });
      return e.codigo;
    });
    revalidatePath("/configuracion/papelera");
    revalidatePath("/expedientes");
    return { ok: true, mensaje: `Expediente ${codigo} restaurado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function restaurarCliente(id: string): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("configuracion:estudio");
    const nombre = await prisma.$transaction(async (tx) => {
      const c = await tx.cliente.findUnique({ where: { id } });
      if (!c?.deletedAt) throw new ErrorDeNegocio("El cliente no está en la papelera.");
      await tx.cliente.update({ where: { id }, data: { deletedAt: null } });
      await registrarAuditoria(tx, { usuarioId: admin.id, accion: "RESTAURAR", entidad: "CLIENTE", entidadId: id });
      return c.nombre;
    });
    revalidatePath("/configuracion/papelera");
    revalidatePath("/clientes");
    return { ok: true, mensaje: `Cliente ${nombre} restaurado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}
