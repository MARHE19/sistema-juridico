import "server-only";

import { z } from "zod";

import { Especialidad, EstadoExpediente } from "@/generated/prisma/enums";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";
import {
  accesoAExpediente,
  audienciasVisibles,
  expedientesConPagos,
  expedientesVisibles,
  pagosVisibles,
  tareasVisibles,
} from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion } from "@/lib/errores";
import {
  CONCEPTOS_PAGO,
  ESTADOS_AUDIENCIA,
  ESTADOS_EXPEDIENTE,
  ESTADOS_TAREA,
  METODOS_PAGO,
  MODALIDADES_AUDIENCIA,
  PRIORIDADES_TAREA,
  TIPOS_PARTE,
  TIPOS_RESOLUCION,
} from "@/lib/etiquetas";
import { fechaDesdeInput, fechaDia, fechaHora, fechaHoraDesdeInputs, soles } from "@/lib/formato";
import type { Reporte } from "@/lib/exportar/tipos";
import type { Permiso } from "@/lib/permisos";
import type { UsuarioActual } from "@/lib/sesion";

/**
 * Definición de cada reporte: qué filtros acepta (validados con Zod), qué
 * permiso exige además de "reportes:ver" y cómo arma sus filas. Cada reporte
 * recibe al usuario y se limita a lo que él puede ver: sus expedientes
 * visibles y, para montos, los expedientes cuyos pagos puede ver.
 */

/** Ids de los expedientes cuyos pagos y honorarios puede ver el usuario. */
async function idsConPagos(u: UsuarioActual): Promise<Set<string>> {
  const filas = await prisma.expediente.findMany({ where: expedientesConPagos(u), select: { id: true } });
  return new Set(filas.map((f) => f.id));
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const id = z.string().regex(/^[a-z0-9]{20,32}$/, { error: "Expediente no válido." });

const vigente = { deletedAt: null };

export const REPORTES = {
  expedientes: {
    permiso: "expedientes:ver",
    filtros: z.object({
      estado: z.enum(EstadoExpediente).optional().catch(undefined),
      especialidad: z.enum(Especialidad).optional().catch(undefined),
    }),
    async generar(f: { estado?: EstadoExpediente; especialidad?: Especialidad }, u: UsuarioActual): Promise<Reporte> {
      const conPagos = await idsConPagos(u);
      const filas = await prisma.expediente.findMany({
        where: { AND: [expedientesVisibles(u)], estado: f.estado, especialidad: f.especialidad },
        orderBy: [{ anio: "desc" }, { numero: "desc" }],
        include: { cliente: true, juzgado: true, abogadoResponsable: true, etapa: true },
      });
      return {
        titulo: "Reporte de expedientes",
        subtitulo: [f.estado && ESTADOS_EXPEDIENTE[f.estado].etiqueta, f.especialidad && NOMBRES_ESPECIALIDAD[f.especialidad]].filter(Boolean).join(" · ") || "Todos los expedientes vigentes",
        horizontal: true,
        columnas: [
          { titulo: "N.° de expediente" }, { titulo: "Cliente" }, { titulo: "Especialidad" }, { titulo: "Materia" },
          { titulo: "Juzgado" }, { titulo: "Abogado" }, { titulo: "Etapa" }, { titulo: "Estado" },
          { titulo: "Inicio", tipo: "fecha" }, { titulo: "Honorarios", tipo: "moneda" },
        ],
        filas: filas.map((e) => [
          e.codigo, e.cliente.nombre, NOMBRES_ESPECIALIDAD[e.especialidad], e.materia, e.juzgado.nombre, e.abogadoResponsable.nombre,
          // Honorarios solo de los expedientes cuyos pagos puede ver ("—" en los demás).
          e.etapa.nombre, ESTADOS_EXPEDIENTE[e.estado].etiqueta, e.fechaInicio, conPagos.has(e.id) ? Number(e.honorariosPactados) : null,
        ]),
        totales: [
          `${filas.length} expedientes`, null, null, null, null, null, null, null, null,
          filas.reduce((s, e) => s + (conPagos.has(e.id) ? Number(e.honorariosPactados) : 0), 0),
        ],
      };
    },
  },

  audiencias: {
    permiso: "audiencias:ver",
    filtros: z.object({ desde: fecha, hasta: fecha }),
    async generar(f: { desde?: string; hasta?: string }, u: UsuarioActual): Promise<Reporte> {
      const filas = await prisma.audiencia.findMany({
        where: {
          AND: [audienciasVisibles(u)],
          fechaHora: {
            ...(f.desde && { gte: fechaHoraDesdeInputs(f.desde, "00:00") }),
            ...(f.hasta && { lte: fechaHoraDesdeInputs(f.hasta, "23:59") }),
          },
        },
        orderBy: { fechaHora: "asc" },
        include: { expediente: { include: { cliente: true, juzgado: true, abogadoResponsable: true } } },
      });
      return {
        titulo: "Reporte de audiencias",
        subtitulo: rango(f.desde, f.hasta),
        horizontal: true,
        columnas: [
          { titulo: "Fecha y hora", tipo: "fechaHora" }, { titulo: "Tipo" }, { titulo: "Expediente" }, { titulo: "Cliente" },
          { titulo: "Juzgado" }, { titulo: "Modalidad / lugar" }, { titulo: "Abogado" }, { titulo: "Estado" },
        ],
        filas: filas.map((a) => [
          a.fechaHora, a.tipo, a.expediente.codigo, a.expediente.cliente.nombre, a.expediente.juzgado.nombre,
          `${MODALIDADES_AUDIENCIA[a.modalidad]} · ${a.lugar}`, a.expediente.abogadoResponsable.nombre, ESTADOS_AUDIENCIA[a.estado].etiqueta,
        ]),
      };
    },
  },

  pagos: {
    permiso: "pagos:ver",
    filtros: z.object({ desde: fecha, hasta: fecha }),
    async generar(f: { desde?: string; hasta?: string }, u: UsuarioActual): Promise<Reporte> {
      const filas = await prisma.pago.findMany({
        where: {
          AND: [pagosVisibles(u)],
          fecha: { ...(f.desde && { gte: fechaDesdeInput(f.desde) }), ...(f.hasta && { lte: fechaDesdeInput(f.hasta) }) },
        },
        orderBy: { fecha: "asc" },
        include: { cliente: true, expediente: true, registradoPor: true },
      });
      return {
        titulo: "Reporte de pagos",
        subtitulo: rango(f.desde, f.hasta),
        horizontal: true,
        columnas: [
          { titulo: "Fecha", tipo: "fecha" }, { titulo: "Cliente" }, { titulo: "Expediente" }, { titulo: "Concepto" },
          { titulo: "Método" }, { titulo: "N.° de operación" }, { titulo: "Registrado por" }, { titulo: "Monto", tipo: "moneda" },
        ],
        filas: filas.map((p) => [
          p.fecha, p.cliente.nombre, p.expediente?.deletedAt ? `${p.expediente.codigo} (eliminado)` : (p.expediente?.codigo ?? "Sin expediente"),
          CONCEPTOS_PAGO[p.concepto], METODOS_PAGO[p.metodo], p.numeroOperacion, p.registradoPor.nombre, Number(p.monto),
        ]),
        totales: [null, `${filas.length} pagos`, null, null, null, null, "Total", filas.reduce((s, p) => s + Number(p.monto), 0)],
      };
    },
  },

  saldos: {
    permiso: "pagos:ver",
    filtros: z.object({}),
    async generar(_f: Record<string, never>, u: UsuarioActual): Promise<Reporte> {
      const [expedientes, pagos] = await Promise.all([
        prisma.expediente.findMany({ where: expedientesConPagos(u), include: { cliente: true, abogadoResponsable: true }, orderBy: [{ anio: "desc" }, { numero: "desc" }] }),
        prisma.pago.groupBy({ by: ["expedienteId"], where: { AND: [pagosVisibles(u), { concepto: "HONORARIOS" }] }, _sum: { monto: true } }),
      ]);
      const pagado = new Map(pagos.map((p) => [p.expedienteId, Number(p._sum.monto ?? 0)]));
      const filas = expedientes
        .map((e) => ({ e, pactado: Number(e.honorariosPactados), abonado: pagado.get(e.id) ?? 0 }))
        .sort((a, b) => b.pactado - b.abonado - (a.pactado - a.abonado));
      const suma = (k: "pactado" | "abonado") => filas.reduce((s, x) => s + x[k], 0);
      return {
        titulo: "Estado de honorarios por expediente",
        subtitulo: "Honorarios pactados, pagados y saldo por cobrar",
        columnas: [
          { titulo: "Expediente" }, { titulo: "Cliente" }, { titulo: "Abogado" },
          { titulo: "Pactado", tipo: "moneda" }, { titulo: "Pagado", tipo: "moneda" }, { titulo: "Saldo", tipo: "moneda" },
        ],
        filas: filas.map(({ e, pactado, abonado }) => [e.codigo, e.cliente.nombre, e.abogadoResponsable.nombre, pactado, abonado, pactado - abonado]),
        totales: ["Total", null, null, suma("pactado"), suma("abonado"), suma("pactado") - suma("abonado")],
      };
    },
  },

  tareas: {
    permiso: "tareas:ver",
    filtros: z.object({}),
    async generar(_f: Record<string, never>, u: UsuarioActual): Promise<Reporte> {
      const filas = await prisma.tarea.findMany({
        where: { AND: [tareasVisibles(u)], estado: { in: ["PENDIENTE", "EN_PROGRESO"] } },
        orderBy: [{ fechaLimite: "asc" }, { prioridad: "desc" }],
        include: { asignadoA: true, expediente: true },
      });
      return {
        titulo: "Tareas pendientes",
        subtitulo: "Pendientes y en progreso, por fecha límite",
        columnas: [
          { titulo: "Fecha límite", tipo: "fecha" }, { titulo: "Tarea" }, { titulo: "Asignada a" },
          { titulo: "Expediente" }, { titulo: "Prioridad" }, { titulo: "Estado" },
        ],
        filas: filas.map((t) => [
          t.fechaLimite, t.titulo, t.asignadoA.nombre, t.expediente?.codigo ?? "—",
          PRIORIDADES_TAREA[t.prioridad].etiqueta, ESTADOS_TAREA[t.estado].etiqueta,
        ]),
      };
    },
  },

  "estado-cuenta": {
    permiso: "pagos:ver",
    filtros: z.object({ expediente: id }),
    async generar(f: { expediente: string }, u: UsuarioActual): Promise<Reporte | null> {
      const acceso = await accesoAExpediente(u, f.expediente);
      if (!acceso) return null; // sin acceso: 404, como si no existiera
      if (!acceso.permisos.verPagos) throw new ErrorDeAutorizacion("SIN_PERMISO");
      const e = await prisma.expediente.findUniqueOrThrow({
        where: { id: f.expediente },
        include: { cliente: true, pagos: { where: vigente, orderBy: { fecha: "asc" } } },
      });
      const honorarios = e.pagos.filter((p) => p.concepto === "HONORARIOS").reduce((s, p) => s + Number(p.monto), 0);
      const pactado = Number(e.honorariosPactados);
      return {
        titulo: `Estado de cuenta · Exp. ${e.codigo}`,
        subtitulo: `${e.cliente.nombre} (${e.cliente.tipoDocumento} ${e.cliente.numeroDocumento})`,
        datos: [
          {
            titulo: "Resumen de honorarios",
            pares: [
              ["Honorarios pactados", soles(pactado)],
              ["Pagado a cuenta de honorarios", soles(honorarios)],
              ["Saldo pendiente", soles(pactado - honorarios)],
            ],
          },
        ],
        columnas: [
          { titulo: "Fecha", tipo: "fecha" }, { titulo: "Concepto" }, { titulo: "Método" },
          { titulo: "N.° de operación" }, { titulo: "Monto", tipo: "moneda" },
        ],
        filas: e.pagos.map((p) => [p.fecha, CONCEPTOS_PAGO[p.concepto], METODOS_PAGO[p.metodo], p.numeroOperacion, Number(p.monto)]),
        totales: ["Total pagado", null, null, null, e.pagos.reduce((s, p) => s + Number(p.monto), 0)],
      };
    },
  },

  ficha: {
    permiso: "expedientes:ver",
    filtros: z.object({ expediente: id }),
    async generar(f: { expediente: string }, u: UsuarioActual): Promise<Reporte | null> {
      const acceso = await accesoAExpediente(u, f.expediente);
      if (!acceso) return null; // sin acceso: 404, como si no existiera
      const e = await prisma.expediente.findFirst({
        where: { id: f.expediente, ...vigente },
        include: {
          cliente: true, juzgado: true, abogadoResponsable: true, etapa: true,
          partes: { where: vigente, orderBy: { esCliente: "desc" } },
          audiencias: { where: vigente, orderBy: { fechaHora: "asc" } },
          resoluciones: { where: vigente, orderBy: { fechaEmision: "asc" } },
        },
      });
      if (!e) return null;
      return {
        titulo: `Ficha del expediente ${e.codigo}`,
        subtitulo: `${e.cliente.nombre} · ${NOMBRES_ESPECIALIDAD[e.especialidad]}`,
        datos: [
          {
            titulo: "Datos del proceso",
            pares: [
              ["Código", e.codigo], ["Especialidad", NOMBRES_ESPECIALIDAD[e.especialidad]], ["Materia", e.materia],
              ["Sumilla", e.sumilla ?? "—"], ["Estado", ESTADOS_EXPEDIENTE[e.estado].etiqueta], ["Etapa procesal", e.etapa.nombre],
              ["Juzgado", `${e.juzgado.nombre} (${e.juzgado.distritoJudicial})`], ["Abogado responsable", e.abogadoResponsable.nombre],
              ["Fecha de inicio", fechaDia(e.fechaInicio)],
              ...(acceso.permisos.verPagos ? [["Honorarios pactados", soles(Number(e.honorariosPactados))] as [string, string]] : []),
            ],
          },
          {
            titulo: "Partes",
            pares: e.partes.map((p) => [
              TIPOS_PARTE[p.tipo] + (p.esCliente ? " (cliente)" : ""),
              `${p.nombre}${p.tipoDocumento ? ` · ${p.tipoDocumento} ${p.numeroDocumento ?? ""}` : ""}`,
            ]),
          },
          {
            titulo: "Audiencias",
            pares: e.audiencias.length
              ? e.audiencias.map((a) => [fechaHora(a.fechaHora), `${a.tipo} · ${ESTADOS_AUDIENCIA[a.estado].etiqueta} · ${a.lugar}`])
              : [["—", "Sin audiencias"]],
          },
        ],
        columnas: [{ titulo: "Resolución N.°", tipo: "entero" }, { titulo: "Tipo" }, { titulo: "Emisión", tipo: "fecha" }, { titulo: "Sumilla" }],
        filas: e.resoluciones.map((r) => [r.numero, TIPOS_RESOLUCION[r.tipo], r.fechaEmision, r.sumilla]),
      };
    },
  },
} satisfies Record<string, { permiso: Permiso; filtros: z.ZodType; generar: (f: never, u: UsuarioActual) => Promise<Reporte | null> }>;

export type TipoReporte = keyof typeof REPORTES;
/** Reportes que solo tienen sentido en PDF. */
export const SOLO_PDF: TipoReporte[] = ["ficha"];

function rango(desde?: string, hasta?: string): string {
  const f = (s: string) => fechaDia(fechaDesdeInput(s));
  if (desde && hasta) return `Del ${f(desde)} al ${f(hasta)}`;
  if (desde) return `Desde el ${f(desde)}`;
  if (hasta) return `Hasta el ${f(hasta)}`;
  return "Todas las fechas";
}
