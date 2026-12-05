import "server-only";

import { Especialidad } from "@/generated/prisma/enums";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";
import { audienciasVisibles, expedientesConPagos, expedientesVisibles, pagosVisibles, tareasVisibles } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { autorizar } from "@/lib/sesion";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Primer día (YYYY-MM-01) del mes que está `atras` meses antes del actual (Lima). */
function inicioDeMes(atras: number): string {
  const [a, m] = hoyEnLima().split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m - 1 - atras, 1));
  return d.toISOString().slice(0, 10);
}

/**
 * KPI, gráficos y listas del inicio. Todo se calcula solo sobre los
 * expedientes visibles para el usuario (el Admin ve el estudio completo); los
 * ingresos, solo sobre los pagos que puede ver.
 */
export async function obtenerDashboard() {
  const usuario = await autorizar("dashboard:ver");
  const ahora = new Date();
  const en7Dias = new Date(ahora.getTime() + 7 * 86_400_000);
  const hoy = fechaDesdeInput(hoyEnLima());
  const expedientes = expedientesVisibles(usuario);
  const audiencias = audienciasVisibles(usuario);
  const abiertas = { in: ["PENDIENTE", "EN_PROGRESO"] as ("PENDIENTE" | "EN_PROGRESO")[] };
  const tareaVisible = tareasVisibles(usuario);
  const noConcluido = { estado: { not: "CONCLUIDO" as const } };

  const [
    activos, totalExpedientes, porEspecialidad,
    audiencias7, proximas,
    tareasAbiertas, tareasMias, tareasVencidas, listaTareas,
    pagos6Meses, expedientesConIngresos,
  ] = await Promise.all([
    prisma.expediente.count({ where: { AND: [expedientes, noConcluido] } }),
    prisma.expediente.count({ where: expedientes }),
    prisma.expediente.groupBy({ by: ["especialidad"], where: { AND: [expedientes, noConcluido] }, _count: true }),
    prisma.audiencia.count({ where: { AND: [audiencias, { estado: "PROGRAMADA", fechaHora: { gte: ahora, lte: en7Dias } }] } }),
    prisma.audiencia.findMany({
      where: { AND: [audiencias, { estado: "PROGRAMADA", fechaHora: { gte: ahora } }] },
      orderBy: { fechaHora: "asc" },
      take: 5,
      select: {
        id: true, tipo: true, fechaHora: true, lugar: true, modalidad: true,
        expediente: { select: { id: true, codigo: true, cliente: { select: { nombre: true } }, abogadoResponsable: { select: { nombre: true } } } },
      },
    }),
    prisma.tarea.count({ where: { AND: [tareaVisible, { estado: abiertas }] } }),
    prisma.tarea.count({ where: { AND: [tareaVisible, { estado: abiertas, asignadoAId: usuario.id }] } }),
    prisma.tarea.count({ where: { AND: [tareaVisible, { estado: abiertas, fechaLimite: { lt: hoy } }] } }),
    prisma.tarea.findMany({
      where: { AND: [tareaVisible, { estado: abiertas }] },
      orderBy: [{ fechaLimite: "asc" }, { prioridad: "desc" }],
      take: 6,
      select: {
        id: true, titulo: true, fechaLimite: true, prioridad: true, asignadoAId: true,
        asignadoA: { select: { nombre: true } }, expediente: { select: { id: true, codigo: true } },
      },
    }),
    prisma.pago.findMany({
      where: { AND: [pagosVisibles(usuario), { fecha: { gte: fechaDesdeInput(inicioDeMes(5)) } }] },
      select: { fecha: true, monto: true },
    }),
    prisma.expediente.count({ where: expedientesConPagos(usuario) }),
  ]);
  // Los ingresos solo se muestran a quien puede ver pagos de algún expediente.
  const verIngresos = usuario.rol === "ADMIN" || expedientesConIngresos > 0;

  // Ingresos de los últimos 6 meses (incluye meses sin pagos, con valor 0).
  const meses = Array.from({ length: 6 }, (_, i) => inicioDeMes(5 - i).slice(0, 7));
  const porMes = new Map(meses.map((m) => [m, 0]));
  for (const p of pagos6Meses) {
    const clave = p.fecha.toISOString().slice(0, 7);
    if (porMes.has(clave)) porMes.set(clave, porMes.get(clave)! + Number(p.monto));
  }
  const ingresosPorMes = meses.map((m) => {
    const indice = Number(m.slice(5, 7)) - 1;
    return { etiqueta: MESES[indice]!, detalle: `${MESES_LARGOS[indice]} ${m.slice(0, 4)}`, valor: porMes.get(m)! };
  });
  const ingresosMes = ingresosPorMes.at(-1)!.valor;
  const ingresosMesAnterior = ingresosPorMes.at(-2)!.valor;

  const conteo = new Map(porEspecialidad.map((g) => [g.especialidad, g._count]));
  const expedientesPorEspecialidad = Object.values(Especialidad)
    .map((esp) => ({ etiqueta: NOMBRES_ESPECIALIDAD[esp], detalle: `${esp} · ${NOMBRES_ESPECIALIDAD[esp]}`, valor: conteo.get(esp) ?? 0 }))
    .sort((a, b) => b.valor - a.valor);

  return {
    usuario,
    verIngresos,
    kpis: {
      activos, totalExpedientes, audiencias7,
      tareasAbiertas, tareasMias, tareasVencidas,
      ingresosMes, ingresosMesAnterior, nombreMes: MESES_LARGOS[Number(hoyEnLima().slice(5, 7)) - 1]!,
    },
    expedientesPorEspecialidad,
    ingresosPorMes,
    proximas,
    listaTareas,
  };
}
