import { Rol } from "@/generated/prisma/enums";

/**
 * Permisos del sistema: única fuente de verdad. Hay dos niveles:
 *
 *  1. PERMISOS POR ROL (PERMISOS): lo que el usuario puede hacer en el
 *     estudio, sin importar el expediente (crear expedientes, administrar…).
 *  2. PERMISOS EN UN EXPEDIENTE (permisosEnExpediente): ROL + RELACIÓN del
 *     usuario con ese expediente (Responsable, Colaborador, Lectura o sin
 *     acceso). Audiencias, documentos, pagos, partes, resoluciones y tareas
 *     heredan el permiso del expediente al que pertenecen.
 *
 * Los usa el servidor (proxy, páginas, server actions y route handlers) para
 * AUTORIZAR, y la interfaz solo para ocultar botones que el usuario no puede
 * usar. Ocultar un botón nunca reemplaza la verificación en el servidor.
 */
const { ADMIN, ABOGADO, ASISTENTE } = Rol;
const TODOS = [ADMIN, ABOGADO, ASISTENTE] as const;

export const PERMISOS = {
  // Expedientes. Ver y trabajar en uno concreto depende de la relación (ver abajo).
  "expedientes:ver": TODOS, // entrar al módulo; solo se listan los visibles
  "expedientes:crear": [ADMIN, ABOGADO], // quien crea queda como responsable
  "expedientes:eliminar": [ADMIN],
  "expedientes:reasignar": [ADMIN], // cambiar el abogado responsable

  // Clientes (ver y editar uno concreto depende de sus expedientes)
  "clientes:ver": TODOS,
  "clientes:crear": [ADMIN, ABOGADO],
  "clientes:editar": [ADMIN, ABOGADO],
  "clientes:eliminar": [ADMIN],

  "audiencias:ver": TODOS,
  "audiencias:enviarAlertas": [ADMIN, ABOGADO], // el abogado, solo de sus expedientes
  "documentos:ver": TODOS,

  // Pagos: ver depende del expediente; gestionar exige ser responsable o Admin.
  "pagos:ver": TODOS,
  "pagos:gestionar": [ADMIN, ABOGADO],
  "pagos:eliminar": [ADMIN],
  "pagos:sinExpediente": [ADMIN], // pagos que no pertenecen a un expediente

  "tareas:ver": TODOS,

  // Consulta (cada uno ve solo los datos de sus expedientes visibles)
  "dashboard:ver": TODOS,
  "calendario:ver": TODOS,
  "reportes:ver": TODOS,

  // Cuenta propia
  "cuenta:cambiarContrasena": TODOS,

  // Administración: usuarios, datos del estudio, catálogos, papelera y auditoría
  "usuarios:gestionar": [ADMIN],
  "configuracion:estudio": [ADMIN],
  "auditoria:ver": [ADMIN],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function tienePermiso(rol: Rol, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

// ── Permisos dentro de un expediente ─────────────────────────────────────────

/** Nivel de un acceso compartido (mismo valor que el enum NivelAcceso). */
export type NivelAcceso = "LECTURA" | "COLABORADOR";

/** Qué es el usuario en un expediente. "Sin acceso" se representa con null. */
export type Relacion = "ADMIN" | "RESPONSABLE" | NivelAcceso;

/**
 * Matriz de permisos dentro de un expediente (README, «Permisos»):
 *
 * | Acción                                  | Admin | Resp. | Abog. colab. | Asist. colab. | Lectura |
 * |-----------------------------------------|-------|-------|--------------|---------------|---------|
 * | ver (expediente, documentos, audiencias)|  ✓    |  ✓    |  ✓           |  ✓            |  ✓      |
 * | editar datos del expediente             |  ✓    |  ✓    |  ✓           |  ✓            |  —      |
 * | cambiar estado y etapa procesal         |  ✓    |  ✓    |  ✓           |  —            |  —      |
 * | crear/editar partes, resoluciones,      |  ✓    |  ✓    |  ✓           |  ✓            |  —      |
 * |   documentos y audiencias; crear tareas |       |       |              |               |         |
 * | editar/eliminar tareas                  |  ✓    |  ✓    |  —           |  —            |  —      |
 * | eliminar partes, resoluciones,          |  ✓    |  ✓    |  —           |  —            |  —      |
 * |   documentos y audiencias               |       |       |              |               |         |
 * | enviar alertas por correo               |  ✓    |  ✓    |  —           |  —            |  —      |
 * | ver pagos y honorarios                  |  ✓    |  ✓    | con Ver pagos| con Ver pagos | con V.p.|
 * | registrar/editar pagos y honorarios     |  ✓    |  ✓    |  —           |  —            |  —      |
 * | eliminar pagos                          |  ✓    |  —    |  —           |  —            |  —      |
 * | compartir (gestionar equipo)            |  ✓    |  ✓    |  —           |  —            |  —      |
 * | reasignar responsable                   |  ✓    |  —    |  —           |  —            |  —      |
 * | eliminar expediente                     |  ✓    |  —    |  —           |  —            |  —      |
 */
export function permisosEnExpediente(rol: Rol, relacion: Relacion, verPagos = false) {
  const admin = relacion === "ADMIN";
  const responsable = admin || relacion === "RESPONSABLE";
  const colabora = responsable || relacion === "COLABORADOR";
  return {
    ver: true,
    editar: colabora,
    cambiarEstado: responsable || (relacion === "COLABORADOR" && rol !== ASISTENTE),
    editarContenido: colabora, // crear y editar partes, resoluciones, documentos y audiencias
    crearTareas: colabora,
    gestionarTareas: responsable, // editar y eliminar tareas
    eliminarContenido: responsable, // partes, resoluciones, documentos y audiencias
    enviarAlertas: responsable,
    verPagos: responsable || verPagos,
    gestionarPagos: responsable, // registrar y editar pagos y honorarios pactados
    eliminarPagos: admin,
    compartir: responsable,
    reasignar: admin,
    eliminar: admin,
  };
}

export type PermisosExpediente = ReturnType<typeof permisosEnExpediente>;
export type AccionExpediente = keyof PermisosExpediente;

export const NOMBRES_ROL: Record<Rol, string> = {
  ADMIN: "Administrador",
  ABOGADO: "Abogado",
  ASISTENTE: "Asistente",
};

export const NOMBRES_RELACION: Record<Relacion, string> = {
  ADMIN: "Administrador",
  RESPONSABLE: "Responsable",
  COLABORADOR: "Colaborador",
  LECTURA: "Lectura",
};
