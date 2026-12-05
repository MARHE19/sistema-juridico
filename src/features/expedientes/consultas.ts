import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { Especialidad, EstadoExpediente, Rol } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas, type ResultadoPaginado } from "@/lib/paginacion";
import { tienePermiso } from "@/lib/permisos";
import { autorizar } from "@/lib/sesion";

/**
 * Capa de acceso a datos del módulo Expedientes. Cada función verifica el
 * permiso, excluye registros eliminados (deletedAt) y devuelve DTOs con solo
 * lo que la interfaz necesita (los Decimal se convierten a texto).
 */

// ── Listado ──────────────────────────────────────────────────────────────────

export type FiltrosExpedientes = {
  q?: string;
  especialidad?: Especialidad;
  estado?: EstadoExpediente;
  anio?: number;
  abogado?: string;
  pagina: number;
};

export function leerFiltrosExpedientes(sp: Record<string, string | string[] | undefined>): FiltrosExpedientes {
  const anio = Number(sp.anio);
  return {
    q: leerTexto(sp.q),
    especialidad: leerOpcion(sp.especialidad, Object.values(Especialidad)),
    estado: leerOpcion(sp.estado, Object.values(EstadoExpediente)),
    anio: Number.isInteger(anio) && anio > 1900 ? anio : undefined,
    abogado: leerTexto(sp.abogado, 40),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarExpedientes(filtros: FiltrosExpedientes) {
  await autorizar("expedientes:ver");

  // Como en el prototipo: un punto en el número se interpreta como guion.
  const q = filtros.q?.replace(/\./g, "-");
  const contiene = (valor: string) => ({ contains: valor, mode: "insensitive" as const });

  const where: Prisma.ExpedienteWhereInput = {
    deletedAt: null,
    especialidad: filtros.especialidad,
    estado: filtros.estado,
    anio: filtros.anio,
    abogadoResponsableId: filtros.abogado,
    ...(q && {
      OR: [
        { codigo: contiene(q) },
        { materia: contiene(q) },
        { cliente: { nombre: contiene(q) } },
        { juzgado: { nombre: contiene(q) } },
        { partes: { some: { deletedAt: null, nombre: contiene(q) } } },
      ],
    }),
  };

  const [total, filas] = await prisma.$transaction([
    prisma.expediente.count({ where }),
    prisma.expediente.findMany({
      where,
      orderBy: [{ anio: "desc" }, { numero: "desc" }],
      ...paginar(filtros.pagina),
      select: {
        id: true,
        codigo: true,
        materia: true,
        especialidad: true,
        estado: true,
        cliente: { select: { nombre: true } },
        juzgado: { select: { nombre: true } },
        abogadoResponsable: { select: { nombre: true } },
        etapa: { select: { nombre: true } },
      },
    }),
  ]);

  return { filas, total, pagina: filtros.pagina, totalPaginas: totalPaginas(total) } satisfies ResultadoPaginado<unknown>;
}

/** Opciones para los filtros del listado. */
export async function opcionesFiltroExpedientes() {
  await autorizar("expedientes:ver");
  const [anios, abogados] = await Promise.all([
    prisma.expediente.groupBy({ by: ["anio"], where: { deletedAt: null }, orderBy: { anio: "desc" } }),
    prisma.usuario.findMany({
      where: { rol: { in: [Rol.ADMIN, Rol.ABOGADO] }, expedientesACargo: { some: { deletedAt: null } } },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);
  return { anios: anios.map((a) => a.anio), abogados };
}

// ── Formulario ───────────────────────────────────────────────────────────────

/** Catálogos para crear/editar. Incluye el valor actual aunque ya esté inactivo. */
export async function opcionesFormularioExpediente(actual?: { juzgadoId: string; abogadoResponsableId: string; etapaId: string; clienteId: string }) {
  await autorizar("expedientes:ver");
  // Ojo: en Prisma `{ id: undefined }` no filtra nada; solo se agrega si hay valor.
  const tambien = (id?: string) => (id ? [{ id }] : []);
  const [clientes, juzgados, abogados, etapas] = await Promise.all([
    prisma.cliente.findMany({
      where: { OR: [{ deletedAt: null }, ...tambien(actual?.clienteId)] },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, tipoDocumento: true, numeroDocumento: true },
    }),
    prisma.juzgado.findMany({
      where: { OR: [{ activo: true }, ...tambien(actual?.juzgadoId)] },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, especialidad: true },
    }),
    prisma.usuario.findMany({
      where: { OR: [{ activo: true, rol: { in: [Rol.ADMIN, Rol.ABOGADO] } }, ...tambien(actual?.abogadoResponsableId)] },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.etapaProcesal.findMany({
      where: { OR: [{ activo: true }, ...tambien(actual?.etapaId)] },
      orderBy: [{ especialidad: "asc" }, { orden: "asc" }],
      select: { id: true, nombre: true, especialidad: true },
    }),
  ]);
  return { clientes, juzgados, abogados, etapas };
}

export type OpcionesFormularioExpediente = Awaited<ReturnType<typeof opcionesFormularioExpediente>>;

/** Datos del expediente para precargar el formulario de edición. */
export async function obtenerExpedienteParaEditar(id: string) {
  await autorizar("expedientes:editar");
  const e = await prisma.expediente.findFirst({ where: { id, deletedAt: null } });
  if (!e) return null;
  return {
    id: e.id,
    codigo: e.codigo,
    valores: {
      numero: e.numero,
      incidente: e.incidente ?? "",
      anio: String(e.anio),
      especialidad: e.especialidad,
      materia: e.materia,
      sumilla: e.sumilla ?? "",
      clienteId: e.clienteId,
      juzgadoId: e.juzgadoId,
      abogadoResponsableId: e.abogadoResponsableId,
      etapaId: e.etapaId,
      estado: e.estado,
      honorariosPactados: e.honorariosPactados.toFixed(2),
      fechaInicio: e.fechaInicio.toISOString().slice(0, 10),
      fechaConclusion: e.fechaConclusion?.toISOString().slice(0, 10) ?? "",
      observaciones: e.observaciones ?? "",
    },
  };
}

// ── Detalle ──────────────────────────────────────────────────────────────────

export async function obtenerDetalleExpediente(id: string) {
  const usuario = await autorizar("expedientes:ver");
  const vivo = { deletedAt: null };

  const e = await prisma.expediente.findFirst({
    where: { id, deletedAt: null },
    include: {
      cliente: { select: { id: true, nombre: true, tipoDocumento: true, numeroDocumento: true, telefono: true, email: true } },
      juzgado: { select: { nombre: true, distritoJudicial: true } },
      abogadoResponsable: { select: { nombre: true, email: true } },
      etapa: { select: { nombre: true } },
      partes: { where: vivo, orderBy: [{ esCliente: "desc" }, { tipo: "asc" }, { createdAt: "asc" }] },
      audiencias: { where: vivo, orderBy: { fechaHora: "desc" } },
      resoluciones: { where: vivo, orderBy: [{ fechaEmision: "desc" }, { numero: "desc" }] },
      documentos: {
        where: vivo,
        orderBy: { createdAt: "desc" },
        select: { id: true, nombreOriginal: true, categoria: true, tamanoBytes: true, createdAt: true, subidoPor: { select: { nombre: true } } },
      },
      pagos: {
        where: vivo,
        orderBy: { fecha: "desc" },
        select: { id: true, fecha: true, monto: true, metodo: true, concepto: true, numeroOperacion: true },
      },
      _count: { select: { tareas: { where: { deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] } } } } },
    },
  });
  if (!e) return null;

  const pagadoHonorarios = e.pagos
    .filter((p) => p.concepto === "HONORARIOS")
    .reduce((suma, p) => suma + Number(p.monto), 0);
  const pactado = Number(e.honorariosPactados);

  return {
    id: e.id,
    codigo: e.codigo,
    especialidad: e.especialidad,
    materia: e.materia,
    sumilla: e.sumilla,
    estado: e.estado,
    fechaInicio: e.fechaInicio,
    fechaConclusion: e.fechaConclusion,
    observaciones: e.observaciones,
    cliente: e.cliente,
    juzgado: e.juzgado,
    abogadoResponsable: e.abogadoResponsable,
    etapa: e.etapa,
    partes: e.partes.map(({ id, tipo, nombre, tipoDocumento, numeroDocumento, esCliente, abogado }) => ({
      id, tipo, nombre, tipoDocumento, numeroDocumento, esCliente, abogado,
    })),
    audiencias: e.audiencias.map(({ id, tipo, fechaHora, modalidad, lugar, estado, resultado }) => ({
      id, tipo, fechaHora, modalidad, lugar, estado, resultado,
    })),
    resoluciones: e.resoluciones.map(({ id, numero, tipo, fechaEmision, fechaNotificacion, sumilla, documentoId }) => ({
      id, numero, tipo, fechaEmision, fechaNotificacion, sumilla, documentoId,
    })),
    documentos: e.documentos,
    pagos: e.pagos.map((p) => ({ ...p, monto: p.monto.toFixed(2) })),
    tareasAbiertas: e._count.tareas,
    honorarios: { pactado, pagado: pagadoHonorarios, saldo: pactado - pagadoHonorarios },
    permisos: {
      editar: tienePermiso(usuario.rol, "expedientes:editar"),
      eliminar: tienePermiso(usuario.rol, "expedientes:eliminar"),
      eliminarDetalle: tienePermiso(usuario.rol, "expedientes:eliminarDetalle"),
      verHistorial: tienePermiso(usuario.rol, "auditoria:ver"),
      programarAudiencia: tienePermiso(usuario.rol, "audiencias:crear") && e.estado !== "CONCLUIDO",
      subirDocumento: tienePermiso(usuario.rol, "documentos:subir"),
      registrarPago: tienePermiso(usuario.rol, "pagos:crear"),
    },
  };
}

export type DetalleExpediente = NonNullable<Awaited<ReturnType<typeof obtenerDetalleExpediente>>>;

/** Historial de auditoría del expediente y de sus partes y resoluciones. */
export async function obtenerHistorialExpediente(id: string) {
  await autorizar("auditoria:ver");
  const [partes, resoluciones] = await Promise.all([
    prisma.parte.findMany({ where: { expedienteId: id }, select: { id: true } }),
    prisma.resolucion.findMany({ where: { expedienteId: id }, select: { id: true } }),
  ]);
  return prisma.auditoria.findMany({
    where: {
      OR: [
        { entidad: "EXPEDIENTE", entidadId: id },
        { entidad: "PARTE", entidadId: { in: partes.map((p) => p.id) } },
        { entidad: "RESOLUCION", entidadId: { in: resoluciones.map((r) => r.id) } },
      ],
    },
    orderBy: { fecha: "desc" },
    take: 100,
    select: { id: true, accion: true, entidad: true, fecha: true, cambios: true, usuario: { select: { nombre: true } } },
  });
}
