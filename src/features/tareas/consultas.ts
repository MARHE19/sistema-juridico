import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { EstadoTarea, PrioridadTarea } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export const ALCANCES = ["todas", "mias", "vencidas"] as const;
export type Alcance = (typeof ALCANCES)[number];

export type FiltrosTareas = { q?: string; alcance: Alcance; estado?: EstadoTarea; prioridad?: PrioridadTarea; pagina: number };

export function leerFiltrosTareas(sp: Record<string, string | string[] | undefined>): FiltrosTareas {
  return {
    q: leerTexto(sp.q),
    alcance: leerOpcion(sp.alcance, ALCANCES) ?? "todas",
    estado: leerOpcion(sp.estado, Object.values(EstadoTarea)),
    prioridad: leerOpcion(sp.prioridad, Object.values(PrioridadTarea)),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarTareas(f: FiltrosTareas) {
  const usuario = await autorizar("tareas:ver");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const hoy = fechaDesdeInput(hoyEnLima());

  const where: Prisma.TareaWhereInput = {
    deletedAt: null,
    estado: f.estado,
    prioridad: f.prioridad,
    ...(f.alcance === "mias" && { asignadoAId: usuario.id }),
    ...(f.alcance === "vencidas" && { fechaLimite: { lt: hoy }, estado: f.estado ?? { in: ["PENDIENTE", "EN_PROGRESO"] } }),
    // Si la tarea tiene expediente, este debe seguir vigente.
    OR: [{ expedienteId: null }, { expediente: { deletedAt: null } }],
    ...(f.q && {
      AND: [
        {
          OR: [
            { titulo: contiene(f.q) },
            { descripcion: contiene(f.q) },
            { expediente: { codigo: contiene(f.q.replace(/\./g, "-")) } },
            { asignadoA: { nombre: contiene(f.q) } },
          ],
        },
      ],
    }),
  };

  const [total, filas] = await prisma.$transaction([
    prisma.tarea.count({ where }),
    prisma.tarea.findMany({
      where,
      // El enum se ordena por declaración: pendientes y en progreso primero.
      orderBy: [{ estado: "asc" }, { fechaLimite: "asc" }, { prioridad: "desc" }],
      ...paginar(f.pagina),
      select: {
        id: true, titulo: true, descripcion: true, fechaLimite: true, prioridad: true, estado: true, completadaAt: true,
        asignadoAId: true, expedienteId: true,
        asignadoA: { select: { nombre: true } },
        creadoPor: { select: { nombre: true } },
        expediente: { select: { id: true, codigo: true } },
      },
    }),
  ]);
  return { filas, total, pagina: f.pagina, totalPaginas: totalPaginas(total), usuarioId: usuario.id };
}

export type FilaTarea = Awaited<ReturnType<typeof listarTareas>>["filas"][number];
