"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { hashearContrasena } from "@/lib/contrasena";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { NOMBRES_ROL } from "@/lib/permisos";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaCrearUsuario, esquemaEditarUsuario, esquemaRestablecer } from "./esquemas";

/**
 * Gestión de usuarios (solo Administrador). Reglas que protegen el sistema:
 *  - nadie se quita a sí mismo el rol de Administrador ni se desactiva;
 *  - siempre queda al menos un Administrador activo;
 *  - un abogado con expedientes vigentes no se desactiva ni pasa a Asistente
 *    sin reasignarlos antes;
 *  - desactivar o restablecer la contraseña cierra todas sus sesiones.
 * Las contraseñas nunca se guardan en la auditoría.
 */

type Tx = Prisma.TransactionClient;

async function verificarCorreoLibre(tx: Tx, email: string, excepto?: string) {
  const existente = await tx.usuario.findUnique({ where: { email }, select: { id: true } });
  if (existente && existente.id !== excepto) throw new ErrorDeNegocio("Ya existe un usuario con ese correo.", "email");
}

async function quedaOtroAdministrador(tx: Tx, excepto: string) {
  return (await tx.usuario.count({ where: { rol: "ADMIN", activo: true, id: { not: excepto } } })) > 0;
}

async function expedientesACargo(tx: Tx, usuarioId: string) {
  return tx.expediente.count({ where: { abogadoResponsableId: usuarioId, deletedAt: null } });
}

const refrescar = () => revalidatePath("/usuarios");

/**
 * Las reglas "siempre un Administrador activo" y "sin expedientes a cargo"
 * se comprueban leyendo OTRAS filas. Con aislamiento serializable, si dos
 * administradores se degradan o desactivan mutuamente al mismo tiempo,
 * PostgreSQL revierte una de las dos transacciones (error P2034).
 */
const PROTEGER_INVARIANTES = { isolationLevel: "Serializable" } as const;

export async function crearUsuario(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("usuarios:gestionar");
    const r = esquemaCrearUsuario.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const hash = await hashearContrasena(r.data.contrasena);

    await prisma.$transaction(async (tx) => {
      await verificarCorreoLibre(tx, r.data.email);
      const usuario = await tx.usuario.create({ data: { nombre: r.data.nombre, email: r.data.email, rol: r.data.rol, emailVerified: true } });
      await tx.cuenta.create({ data: { usuarioId: usuario.id, accountId: usuario.id, providerId: "credential", password: hash } });
      await registrarAuditoria(tx, { usuarioId: admin.id, accion: "CREAR", entidad: "USUARIO", entidadId: usuario.id, cambios: { despues: instantanea(usuario) } });
    });
    refrescar();
    return { ok: true, mensaje: `Usuario ${r.data.nombre} creado como ${NOMBRES_ROL[r.data.rol]}.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarUsuario(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("usuarios:gestionar");
    const r = esquemaEditarUsuario.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      const actual = await tx.usuario.findUnique({ where: { id } });
      if (!actual) throw new ErrorDeNegocio("El usuario no existe.");
      await verificarCorreoLibre(tx, r.data.email, id);

      if (actual.rol === "ADMIN" && r.data.rol !== "ADMIN") {
        if (id === admin.id) throw new ErrorDeNegocio("No puedes quitarte a ti mismo el rol de Administrador.", "rol");
        if (!(await quedaOtroAdministrador(tx, id))) throw new ErrorDeNegocio("Debe quedar al menos un Administrador activo.", "rol");
      }
      if (r.data.rol === "ASISTENTE" && actual.rol !== "ASISTENTE") {
        const n = await expedientesACargo(tx, id);
        if (n > 0) throw new ErrorDeNegocio(`Tiene ${n} expediente${n === 1 ? "" : "s"} a cargo: reasígnalos antes de cambiarlo a Asistente.`, "rol");
      }

      const actualizado = await tx.usuario.update({ where: { id }, data: { nombre: r.data.nombre, email: r.data.email, rol: r.data.rol } });
      const cambios = diferencias(actual, actualizado);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "USUARIO", entidadId: id, cambios });
      }
    }, PROTEGER_INVARIANTES);
    refrescar();
    return { ok: true, mensaje: "Usuario actualizado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function cambiarEstadoUsuario(id: string, activar: boolean): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("usuarios:gestionar");
    const nombre = await prisma.$transaction(async (tx) => {
      const actual = await tx.usuario.findUnique({ where: { id } });
      if (!actual) throw new ErrorDeNegocio("El usuario no existe.");
      if (actual.activo === activar) return actual.nombre;

      if (!activar) {
        if (id === admin.id) throw new ErrorDeNegocio("No puedes desactivar tu propia cuenta.");
        if (actual.rol === "ADMIN" && !(await quedaOtroAdministrador(tx, id))) {
          throw new ErrorDeNegocio("Debe quedar al menos un Administrador activo.");
        }
        const n = await expedientesACargo(tx, id);
        if (n > 0) throw new ErrorDeNegocio(`Tiene ${n} expediente${n === 1 ? "" : "s"} a cargo: reasígnalos antes de desactivarlo.`);
        await tx.sesion.deleteMany({ where: { usuarioId: id } }); // pierde el acceso al instante
      }
      await tx.usuario.update({ where: { id }, data: { activo: activar, ...(activar && { intentosFallidos: 0, bloqueadoHasta: null }) } });
      await registrarAuditoria(tx, {
        usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "USUARIO", entidadId: id,
        cambios: { antes: { activo: actual.activo }, despues: { activo: activar } },
      });
      return actual.nombre;
    }, PROTEGER_INVARIANTES);
    refrescar();
    return { ok: true, mensaje: `${nombre} ${activar ? "fue activado" : "fue desactivado y se cerraron sus sesiones"}.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function restablecerContrasena(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("usuarios:gestionar");
    const r = esquemaRestablecer.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);
    const hash = await hashearContrasena(r.data.contrasena);

    await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { id }, select: { id: true } });
      if (!usuario) throw new ErrorDeNegocio("El usuario no existe.");
      const cuenta = await tx.cuenta.updateMany({ where: { usuarioId: id, providerId: "credential" }, data: { password: hash } });
      if (cuenta.count === 0) {
        await tx.cuenta.create({ data: { usuarioId: id, accountId: id, providerId: "credential", password: hash } });
      }
      await tx.sesion.deleteMany({ where: { usuarioId: id } });
      await tx.usuario.update({ where: { id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
      await registrarAuditoria(tx, {
        usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "USUARIO", entidadId: id,
        cambios: { despues: { contrasena: "restablecida por el administrador" } },
      });
    });
    refrescar();
    return { ok: true, mensaje: "Contraseña restablecida. Se cerraron las sesiones abiertas de ese usuario." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function desbloquearUsuario(id: string): Promise<EstadoFormulario> {
  try {
    const admin = await autorizar("usuarios:gestionar");
    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({ where: { id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
      await registrarAuditoria(tx, {
        usuarioId: admin.id, accion: "ACTUALIZAR", entidad: "USUARIO", entidadId: id, cambios: { despues: { bloqueo: "levantado" } },
      });
    });
    refrescar();
    return { ok: true, mensaje: "Bloqueo de inicio de sesión levantado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}
