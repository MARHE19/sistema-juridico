import "server-only";

import { prisma } from "@/lib/db";
import { fechaDesdeInput, fechaHoraDesdeInputs, hoyEnLima, partesFechaHoraLima } from "@/lib/formato";
import { autorizar } from "@/lib/sesion";

/** "?mes=2026-11" válido o el mes actual (Lima). */
export function leerMes(valor: unknown): string {
  return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : hoyEnLima().slice(0, 7);
}

export function desplazarMes(mes: string, delta: number): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export type EventoCalendario = {
  id: string;
  dia: string; // YYYY-MM-DD
  hora?: string;
  tipo: "audiencia" | "tarea";
  titulo: string;
  detalle: string;
  href: string;
  estado: string;
};

export async function eventosDelMes(mes: string): Promise<EventoCalendario[]> {
  await autorizar("calendario:ver");
  const siguiente = desplazarMes(mes, 1);
  const vigente = { deletedAt: null };

  const [audiencias, tareas] = await Promise.all([
    prisma.audiencia.findMany({
      where: {
        ...vigente,
        expediente: vigente,
        estado: { not: "CANCELADA" },
        fechaHora: { gte: fechaHoraDesdeInputs(`${mes}-01`, "00:00"), lt: fechaHoraDesdeInputs(`${siguiente}-01`, "00:00") },
      },
      orderBy: { fechaHora: "asc" },
      select: { id: true, tipo: true, fechaHora: true, estado: true, expediente: { select: { id: true, codigo: true, cliente: { select: { nombre: true } } } } },
    }),
    prisma.tarea.findMany({
      where: {
        ...vigente,
        estado: { in: ["PENDIENTE", "EN_PROGRESO"] },
        OR: [{ expedienteId: null }, { expediente: vigente }],
        fechaLimite: { gte: fechaDesdeInput(`${mes}-01`), lt: fechaDesdeInput(`${siguiente}-01`) },
      },
      orderBy: { fechaLimite: "asc" },
      select: { id: true, titulo: true, fechaLimite: true, estado: true, asignadoA: { select: { nombre: true } } },
    }),
  ]);

  const lista: EventoCalendario[] = [
    ...audiencias.map((a) => {
      const { fecha, hora } = partesFechaHoraLima(a.fechaHora);
      return {
        id: a.id, dia: fecha, hora, tipo: "audiencia" as const, titulo: a.tipo,
        detalle: `${a.expediente.codigo} · ${a.expediente.cliente.nombre}`, href: `/expedientes/${a.expediente.id}`, estado: a.estado,
      };
    }),
    ...tareas.map((t) => ({
      id: t.id, dia: t.fechaLimite.toISOString().slice(0, 10), tipo: "tarea" as const, titulo: t.titulo,
      detalle: `Vence · ${t.asignadoA.nombre}`, href: "/tareas", estado: t.estado,
    })),
  ];
  return lista.sort((a, b) => `${a.dia}${a.hora ?? "99"}`.localeCompare(`${b.dia}${b.hora ?? "99"}`));
}
