import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { EstadoAudiencia } from "@/generated/prisma/enums";
import { audienciasVisibles, permisosPorExpediente } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export const PERIODOS = ["proximas", "pasadas", "todas"] as const;
export type Periodo = (typeof PERIODOS)[number];

export type FiltrosAudiencias = { q?: string; estado?: EstadoAudiencia; periodo: Periodo; pagina: number };

export function leerFiltrosAudiencias(sp: Record<string, string | string[] | undefined>): FiltrosAudiencias {
  return {
    q: leerTexto(sp.q),
    estado: leerOpcion(sp.estado, Object.values(EstadoAudiencia)),
    periodo: leerOpcion(sp.periodo, PERIODOS) ?? "proximas",
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarAudiencias(f: FiltrosAudiencias) {
  const usuario = await autorizar("audiencias:ver");
  const ahora = new Date();
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });

  const where: Prisma.AudienciaWhereInput = {
    AND: [audienciasVisibles(usuario)],
    estado: f.estado,
    ...(f.periodo === "proximas" && { fechaHora: { gte: ahora } }),
    ...(f.periodo === "pasadas" && { fechaHora: { lt: ahora } }),
    ...(f.q && {
      OR: [
        { tipo: contiene(f.q) },
        { lugar: contiene(f.q) },
        { expediente: { codigo: contiene(f.q.replace(/\./g, "-")) } },
        { expediente: { cliente: { nombre: contiene(f.q) } } },
      ],
    }),
  };

  const [total, filas] = await prisma.$transaction([
    prisma.audiencia.count({ where }),
    prisma.audiencia.findMany({
      where,
      orderBy: { fechaHora: f.periodo === "pasadas" ? "desc" : "asc" },
      ...paginar(f.pagina),
      select: {
        id: true, expedienteId: true, tipo: true, fechaHora: true, modalidad: true, lugar: true, estado: true, resultado: true, alertaEnviadaAt: true,
        expediente: {
          select: { id: true, codigo: true, cliente: { select: { nombre: true } }, juzgado: { select: { nombre: true } }, abogadoResponsable: { select: { nombre: true } } },
        },
      },
    }),
  ]);
  // Botones por fila según la relación con cada expediente (las acciones lo vuelven a verificar).
  const permisos = await permisosPorExpediente(usuario, filas.map((a) => a.expedienteId));
  const conPermisos = filas.map((a) => {
    const p = permisos.get(a.expedienteId);
    return { ...a, permisos: { editar: Boolean(p?.editarContenido), eliminar: Boolean(p?.eliminarContenido) } };
  });
  return { filas: conPermisos, total, pagina: f.pagina, totalPaginas: totalPaginas(total) };
}

/** Audiencias programadas en los próximos N días (para el aviso superior). */
export async function audienciasInminentes(dias = 2) {
  const usuario = await autorizar("audiencias:ver");
  const ahora = new Date();
  return prisma.audiencia.findMany({
    where: {
      ...audienciasVisibles(usuario), estado: "PROGRAMADA",
      fechaHora: { gte: ahora, lte: new Date(ahora.getTime() + dias * 86_400_000) },
    },
    select: { id: true, alertaEnviadaAt: true },
  });
}

export type FilaAudiencia = Awaited<ReturnType<typeof listarAudiencias>>["filas"][number];
