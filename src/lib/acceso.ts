import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { Rol } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion } from "@/lib/errores";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { permisosEnExpediente, type AccionExpediente, type PermisosExpediente, type Relacion } from "@/lib/permisos";
import { obtenerUsuarioActual, type UsuarioActual } from "@/lib/sesion";

/**
 * Acceso por expediente (capa de datos). Responde dos preguntas:
 *
 *  1. ¿Qué registros puede ver este usuario? → filtros de Prisma
 *     (expedientesVisibles, pagosVisibles, clientesVisibles…) que TODAS las
 *     consultas de listados, KPI, calendario, reportes y búsquedas usan.
 *  2. ¿Qué puede hacer en ESTE expediente? → autorizarEnExpediente(), que usan
 *     las server actions y los route handlers antes de leer o escribir.
 *
 * Sin relación con el expediente, este "no existe" para el usuario: se
 * responde igual que si no existiera (NO_ENCONTRADO → 404), nunca 403.
 */

type Db = Prisma.TransactionClient | typeof prisma;

const esAdmin = (u: Pick<UsuarioActual, "rol">) => u.rol === Rol.ADMIN;

/** Un acceso compartido funciona hasta el día `venceEl` inclusive (hora de Lima). */
export function accesoVigente(): Prisma.AccesoExpedienteWhereInput {
  return { OR: [{ venceEl: null }, { venceEl: { gte: fechaDesdeInput(hoyEnLima()) } }] };
}

// ── Filtros de visibilidad ───────────────────────────────────────────────────

/** Expedientes vigentes que el usuario puede ver (Admin: todos). */
export function expedientesVisibles(u: UsuarioActual): Prisma.ExpedienteWhereInput {
  if (esAdmin(u)) return { deletedAt: null };
  return {
    deletedAt: null,
    OR: [{ abogadoResponsableId: u.id }, { accesos: { some: { usuarioId: u.id, ...accesoVigente() } } }],
  };
}

/** Expedientes cuyos pagos y honorarios puede ver: responsable o acceso con "Ver pagos". */
export function expedientesConPagos(u: UsuarioActual): Prisma.ExpedienteWhereInput {
  if (esAdmin(u)) return { deletedAt: null };
  return {
    deletedAt: null,
    OR: [
      { abogadoResponsableId: u.id },
      { accesos: { some: { usuarioId: u.id, verPagos: true, ...accesoVigente() } } },
    ],
  };
}

/**
 * Expedientes donde puede realizar una acción, para los selectores de los
 * formularios (programar audiencia, subir documento, crear tarea, registrar pago).
 */
export function expedientesDondePuede(
  u: UsuarioActual,
  accion: "editarContenido" | "crearTareas" | "gestionarPagos" | "enviarAlertas",
): Prisma.ExpedienteWhereInput {
  if (esAdmin(u)) return { deletedAt: null };
  const soloResponsable = accion === "gestionarPagos" || accion === "enviarAlertas";
  if (soloResponsable) return { deletedAt: null, abogadoResponsableId: u.id };
  return {
    deletedAt: null,
    OR: [
      { abogadoResponsableId: u.id },
      { accesos: { some: { usuarioId: u.id, nivel: "COLABORADOR", ...accesoVigente() } } },
    ],
  };
}

export function audienciasVisibles(u: UsuarioActual): Prisma.AudienciaWhereInput {
  return { deletedAt: null, expediente: expedientesVisibles(u) };
}

export function documentosVisibles(u: UsuarioActual): Prisma.DocumentoWhereInput {
  return { deletedAt: null, expediente: expedientesVisibles(u) };
}

/** Pagos visibles. Los pagos sin expediente solo los ve el Admin. */
export function pagosVisibles(u: UsuarioActual): Prisma.PagoWhereInput {
  if (esAdmin(u)) return { deletedAt: null };
  return { deletedAt: null, expediente: expedientesConPagos(u) };
}

/**
 * Tareas visibles: las de expedientes visibles y, si no tienen expediente,
 * solo para quien la creó, la persona asignada y el Admin.
 */
export function tareasVisibles(u: UsuarioActual): Prisma.TareaWhereInput {
  if (esAdmin(u)) return { deletedAt: null, OR: [{ expedienteId: null }, { expediente: { deletedAt: null } }] };
  return {
    deletedAt: null,
    OR: [
      { expedienteId: null, OR: [{ creadoPorId: u.id }, { asignadoAId: u.id }] },
      { expediente: expedientesVisibles(u) },
    ],
  };
}

/**
 * Clientes visibles:
 *  - Admin: todos.
 *  - Abogado: los que no tienen expedientes vigentes (para poder abrirles un
 *    caso) y los que tienen alguno visible para él.
 *  - Asistente: solo los de sus expedientes visibles.
 */
export function clientesVisibles(u: UsuarioActual): Prisma.ClienteWhereInput {
  if (esAdmin(u)) return { deletedAt: null };
  const conAlgunoVisible: Prisma.ClienteWhereInput = { expedientes: { some: expedientesVisibles(u) } };
  if (u.rol === Rol.ASISTENTE) return { deletedAt: null, ...conAlgunoVisible };
  return { deletedAt: null, OR: [{ expedientes: { none: { deletedAt: null } } }, conAlgunoVisible] };
}

/** Clientes que puede editar: Admin todos; Abogado los visibles; Asistente ninguno. */
export function clientesEditables(u: UsuarioActual): Prisma.ClienteWhereInput | null {
  if (u.rol === Rol.ASISTENTE) return null;
  return clientesVisibles(u);
}

// ── Relación con un expediente concreto ──────────────────────────────────────

export type AccesoAExpediente = {
  expedienteId: string;
  relacion: Relacion;
  permisos: PermisosExpediente;
  expediente: { estado: string; clienteId: string; abogadoResponsableId: string };
};

/** Relación del usuario con el expediente, o null si no existe o no tiene acceso. */
export async function accesoAExpediente(u: UsuarioActual, expedienteId: string, db: Db = prisma): Promise<AccesoAExpediente | null> {
  const e = await db.expediente.findFirst({
    where: { id: expedienteId, deletedAt: null },
    select: {
      id: true,
      estado: true,
      clienteId: true,
      abogadoResponsableId: true,
      accesos: { where: { usuarioId: u.id, ...accesoVigente() }, select: { nivel: true, verPagos: true } },
    },
  });
  if (!e) return null;

  let relacion: Relacion;
  let verPagos = false;
  if (esAdmin(u)) relacion = "ADMIN";
  else if (e.abogadoResponsableId === u.id) relacion = "RESPONSABLE";
  else if (e.accesos[0]) {
    relacion = e.accesos[0].nivel;
    verPagos = e.accesos[0].verPagos;
  } else return null;

  return {
    expedienteId: e.id,
    relacion,
    permisos: permisosEnExpediente(u.rol, relacion, verPagos),
    expediente: { estado: e.estado, clienteId: e.clienteId, abogadoResponsableId: e.abogadoResponsableId },
  };
}

/**
 * Permisos del usuario en varios expedientes con una sola consulta, para
 * mostrar en cada fila de un listado solo los botones que puede usar.
 * Los expedientes sin acceso no aparecen en el mapa.
 */
export async function permisosPorExpediente(u: UsuarioActual, ids: string[]): Promise<Map<string, PermisosExpediente>> {
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return new Map();
  const filas = await prisma.expediente.findMany({
    where: { id: { in: unicos }, deletedAt: null },
    select: {
      id: true,
      abogadoResponsableId: true,
      accesos: { where: { usuarioId: u.id, ...accesoVigente() }, select: { nivel: true, verPagos: true } },
    },
  });
  const mapa = new Map<string, PermisosExpediente>();
  for (const e of filas) {
    const acceso = e.accesos[0];
    const relacion: Relacion | null = esAdmin(u)
      ? "ADMIN"
      : e.abogadoResponsableId === u.id
        ? "RESPONSABLE"
        : (acceso?.nivel ?? null);
    if (relacion) mapa.set(e.id, permisosEnExpediente(u.rol, relacion, acceso?.verPagos ?? false));
  }
  return mapa;
}

export const noEncontrado = () => new ErrorDeAutorizacion("NO_ENCONTRADO");

/**
 * Para server actions y route handlers: exige sesión, acceso al expediente y
 * permiso para la acción. Lanza ErrorDeAutorizacion:
 *   NO_AUTENTICADO (401) · NO_ENCONTRADO (404, también si no tiene acceso) · SIN_PERMISO (403).
 * Dentro de una transacción, pásale `tx` para que la verificación y la
 * escritura vean los mismos datos.
 */
export async function autorizarEnExpediente(
  expedienteId: string,
  accion: AccionExpediente,
  db: Db = prisma,
): Promise<{ usuario: UsuarioActual; acceso: AccesoAExpediente }> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) throw new ErrorDeAutorizacion("NO_AUTENTICADO");
  const acceso = await accesoAExpediente(usuario, expedienteId, db);
  if (!acceso) {
    await registrarDenegacion(usuario, expedienteId, accion, "NO_ENCONTRADO", db);
    throw noEncontrado();
  }
  if (!acceso.permisos[accion]) {
    await registrarDenegacion(usuario, expedienteId, accion, "SIN_PERMISO", db);
    throw new ErrorDeAutorizacion("SIN_PERMISO");
  }
  return { usuario, acceso };
}

/**
 * Deja constancia en el log del servidor (Vercel → Logs) de cada intento
 * denegado sobre un expediente que SÍ existe: puede indicar un error de
 * permisos o alguien probando identificadores ajenos. No va a la tabla de
 * auditoría, que registra cambios de datos y no intentos fallidos.
 */
async function registrarDenegacion(u: UsuarioActual, expedienteId: string, accion: AccionExpediente, motivo: string, db: Db) {
  const existe = (await db.expediente.count({ where: { id: expedienteId, deletedAt: null } })) > 0;
  if (!existe) return;
  console.warn(`[acceso] Denegado (${motivo}): usuario ${u.id} (${u.rol}) · expediente ${expedienteId} · acción "${accion}"`);
}

/** ¿Puede esta persona recibir tareas del expediente? (Admin, responsable o acceso vigente.) */
export async function tieneAccesoAlExpediente(usuarioId: string, expedienteId: string, db: Db = prisma): Promise<boolean> {
  const usuario = await db.usuario.findUnique({ where: { id: usuarioId }, select: { id: true, rol: true, activo: true } });
  if (!usuario?.activo) return false;
  const acceso = await accesoAExpediente({ id: usuario.id, rol: usuario.rol, nombre: "", email: "" }, expedienteId, db);
  return acceso !== null;
}
