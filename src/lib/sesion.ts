import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { Rol } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { ErrorDeAutorizacion } from "@/lib/errores";
import { tienePermiso, type Permiso } from "@/lib/permisos";

/**
 * Capa de acceso a la sesión (DAL). Es el ÚNICO lugar donde se decide quién
 * es el usuario actual; todo el resto del servidor pasa por estas funciones.
 */

/** Datos mínimos del usuario que se pueden pasar a la interfaz (DTO). */
export type UsuarioActual = {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
};

const ROLES_VALIDOS = new Set<string>(Object.values(Rol));

/**
 * Usuario de la petición actual, o null. Consulta la BD en cada petición
 * (sin caché de cookie), así que un usuario desactivado pierde el acceso al
 * instante. `cache` evita repetir la consulta dentro de un mismo render.
 */
export const obtenerUsuarioActual = cache(async (): Promise<UsuarioActual | null> => {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) return null;

  const { id, name, email, rol, activo } = sesion.user;
  if (!activo || typeof rol !== "string" || !ROLES_VALIDOS.has(rol)) return null;

  return { id, nombre: name, email, rol: rol as Rol };
});

/** Para páginas y layouts: exige sesión o redirige al login. */
export async function requerirUsuario(): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) redirect("/login");
  return usuario;
}

/** Para páginas: exige un permiso o muestra "Acceso denegado". */
export async function requerirPermiso(permiso: Permiso): Promise<UsuarioActual> {
  const usuario = await requerirUsuario();
  if (!tienePermiso(usuario.rol, permiso)) redirect("/acceso-denegado");
  return usuario;
}

/**
 * Para server actions y route handlers: exige un permiso o lanza
 * ErrorDeAutorizacion (no redirige, para que la acción responda con un mensaje).
 */
export async function autorizar(permiso: Permiso): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) throw new ErrorDeAutorizacion("NO_AUTENTICADO");
  if (!tienePermiso(usuario.rol, permiso)) throw new ErrorDeAutorizacion("SIN_PERMISO");
  return usuario;
}
