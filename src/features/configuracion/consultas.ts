import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { AccionAuditoria, EntidadAuditada } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export async function obtenerConfiguracion() {
  await autorizar("configuracion:estudio");
  return prisma.configuracionEstudio.findUnique({ where: { id: 1 } });
}

export async function obtenerCatalogos() {
  await autorizar("configuracion:estudio");
  const [juzgados, etapas] = await Promise.all([
    prisma.juzgado.findMany({
      orderBy: [{ activo: "desc" }, { nombre: "asc" }],
      include: { _count: { select: { expedientes: { where: { deletedAt: null } } } } },
    }),
    prisma.etapaProcesal.findMany({
      orderBy: [{ especialidad: "asc" }, { orden: "asc" }],
      include: { _count: { select: { expedientes: { where: { deletedAt: null } } } } },
    }),
  ]);
  return { juzgados, etapas };
}

export async function obtenerPapelera() {
  await autorizar("configuracion:estudio");
  const eliminado = { deletedAt: { not: null } };
  const [expedientes, clientes] = await Promise.all([
    prisma.expediente.findMany({
      where: eliminado,
      orderBy: { deletedAt: "desc" },
      take: 50,
      select: { id: true, codigo: true, materia: true, deletedAt: true, cliente: { select: { nombre: true, deletedAt: true } } },
    }),
    prisma.cliente.findMany({
      where: eliminado,
      orderBy: { deletedAt: "desc" },
      take: 50,
      select: { id: true, nombre: true, tipoDocumento: true, numeroDocumento: true, deletedAt: true },
    }),
  ]);
  return { expedientes, clientes };
}

export type FiltrosAuditoria = { entidad?: EntidadAuditada; accion?: AccionAuditoria; q?: string; pagina: number };

export function leerFiltrosAuditoria(sp: Record<string, string | string[] | undefined>): FiltrosAuditoria {
  return {
    entidad: leerOpcion(sp.entidad, Object.values(EntidadAuditada)),
    accion: leerOpcion(sp.accion, Object.values(AccionAuditoria)),
    q: leerTexto(sp.q),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarAuditoria(f: FiltrosAuditoria) {
  await autorizar("auditoria:ver");
  const where: Prisma.AuditoriaWhereInput = {
    entidad: f.entidad,
    accion: f.accion,
    ...(f.q && { OR: [{ usuario: { nombre: { contains: f.q, mode: "insensitive" } } }, { entidadId: f.q }] }),
  };
  const [total, filas] = await prisma.$transaction([
    prisma.auditoria.count({ where }),
    prisma.auditoria.findMany({
      where,
      orderBy: { fecha: "desc" },
      ...paginar(f.pagina, 20),
      select: { id: true, accion: true, entidad: true, entidadId: true, cambios: true, ip: true, fecha: true, usuario: { select: { nombre: true } } },
    }),
  ]);
  return { filas, total, pagina: f.pagina, totalPaginas: totalPaginas(total, 20) };
}
