import { Rol } from "@/generated/prisma/enums";

/**
 * Matriz de permisos del sistema: única fuente de verdad.
 *
 * La usan el servidor (proxy, páginas, server actions y route handlers) para
 * AUTORIZAR, y la interfaz solo para ocultar botones que el usuario no puede
 * usar. Ocultar un botón nunca reemplaza la verificación en el servidor.
 */
const { ADMIN, ABOGADO, ASISTENTE } = Rol;
const TODOS = [ADMIN, ABOGADO, ASISTENTE] as const;

export const PERMISOS = {
  // Expedientes (incluye partes y resoluciones)
  "expedientes:ver": TODOS,
  "expedientes:crear": TODOS,
  "expedientes:editar": TODOS,
  "expedientes:cambiarEstado": [ADMIN, ABOGADO], // estado y etapa procesal
  "expedientes:eliminar": [ADMIN],
  "expedientes:eliminarDetalle": [ADMIN, ABOGADO], // partes y resoluciones

  // Clientes
  "clientes:ver": TODOS,
  "clientes:crear": TODOS,
  "clientes:editar": TODOS,
  "clientes:eliminar": [ADMIN],

  // Audiencias
  "audiencias:ver": TODOS,
  "audiencias:crear": TODOS,
  "audiencias:editar": TODOS,
  "audiencias:eliminar": [ADMIN, ABOGADO],
  "audiencias:enviarAlertas": [ADMIN, ABOGADO],

  // Documentos
  "documentos:ver": TODOS,
  "documentos:subir": TODOS,
  "documentos:editar": TODOS,
  "documentos:eliminar": [ADMIN, ABOGADO],

  // Pagos: el Asistente solo consulta
  "pagos:ver": TODOS,
  "pagos:crear": [ADMIN, ABOGADO],
  "pagos:editar": [ADMIN, ABOGADO],
  "pagos:eliminar": [ADMIN],

  // Tareas (el Asistente puede cambiar el estado de las suyas: regla en la acción)
  "tareas:ver": TODOS,
  "tareas:crear": TODOS,
  "tareas:editar": [ADMIN, ABOGADO],
  "tareas:eliminar": [ADMIN, ABOGADO],

  // Consulta y administración
  "dashboard:ver": TODOS,
  "calendario:ver": TODOS,
  "reportes:ver": TODOS,
  "usuarios:gestionar": [ADMIN],
  "configuracion:estudio": [ADMIN], // datos del estudio y catálogos
  "auditoria:ver": [ADMIN],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function tienePermiso(rol: Rol, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

export const NOMBRES_ROL: Record<Rol, string> = {
  ADMIN: "Administrador",
  ABOGADO: "Abogado",
  ASISTENTE: "Asistente",
};
