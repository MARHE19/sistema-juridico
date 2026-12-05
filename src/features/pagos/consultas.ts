import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { ConceptoPago, MetodoPago } from "@/generated/prisma/enums";
import { Rol } from "@/generated/prisma/enums";
import { expedientesConPagos, pagosVisibles, permisosPorExpediente } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export type FiltrosPagos = { q?: string; metodo?: MetodoPago; concepto?: ConceptoPago; pagina: number };

export function leerFiltrosPagos(sp: Record<string, string | string[] | undefined>): FiltrosPagos {
  return {
    q: leerTexto(sp.q),
    metodo: leerOpcion(sp.metodo, Object.values(MetodoPago)),
    concepto: leerOpcion(sp.concepto, Object.values(ConceptoPago)),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarPagos(f: FiltrosPagos) {
  const usuario = await autorizar("pagos:ver");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.PagoWhereInput = {
    AND: [pagosVisibles(usuario)],
    cliente: { deletedAt: null },
    metodo: f.metodo,
    concepto: f.concepto,
    ...(f.q && {
      OR: [
        { cliente: { nombre: contiene(f.q) } },
        { expediente: { codigo: contiene(f.q.replace(/\./g, "-")) } },
        { numeroOperacion: contiene(f.q) },
      ],
    }),
  };
  const [total, filas] = await prisma.$transaction([
    prisma.pago.count({ where }),
    prisma.pago.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
      ...paginar(f.pagina),
      select: {
        id: true, clienteId: true, expedienteId: true, monto: true, fecha: true, metodo: true, concepto: true,
        numeroOperacion: true, observaciones: true,
        cliente: { select: { nombre: true } },
        expediente: { select: { id: true, codigo: true, deletedAt: true } },
        registradoPor: { select: { nombre: true } },
      },
    }),
  ]);
  // Editar: responsable del expediente o Admin (sin expediente, solo Admin). Eliminar: solo Admin.
  const permisos = await permisosPorExpediente(usuario, filas.flatMap((p) => (p.expedienteId ? [p.expedienteId] : [])));
  const esAdmin = usuario.rol === Rol.ADMIN;
  return {
    filas: filas.map((p) => ({
      ...p,
      monto: p.monto.toFixed(2),
      permisos: {
        editar: p.expedienteId ? Boolean(permisos.get(p.expedienteId)?.gestionarPagos) : esAdmin,
        eliminar: esAdmin,
      },
    })),
    total,
    pagina: f.pagina,
    totalPaginas: totalPaginas(total),
  };
}

/** Indicadores y expedientes con mayor saldo por cobrar (solo de los expedientes cuyos pagos puede ver). */
export async function resumenPagos() {
  const usuario = await autorizar("pagos:ver");
  const inicioMes = fechaDesdeInput(`${hoyEnLima().slice(0, 7)}-01`);
  const conPagos = expedientesConPagos(usuario);
  const visibles = pagosVisibles(usuario);

  const [expedientes, pagadoPorExpediente, totalCobrado, cobradoMes] = await Promise.all([
    prisma.expediente.findMany({
      where: { AND: [conPagos, { honorariosPactados: { gt: 0 } }] },
      select: { id: true, codigo: true, honorariosPactados: true, cliente: { select: { nombre: true } } },
    }),
    prisma.pago.groupBy({
      by: ["expedienteId"],
      where: { deletedAt: null, concepto: "HONORARIOS", expedienteId: { not: null }, expediente: conPagos },
      _sum: { monto: true },
    }),
    prisma.pago.aggregate({ where: visibles, _sum: { monto: true } }),
    prisma.pago.aggregate({ where: { AND: [visibles, { fecha: { gte: inicioMes } }] }, _sum: { monto: true }, _count: true }),
  ]);

  const pagado = new Map(pagadoPorExpediente.map((g) => [g.expedienteId, Number(g._sum.monto ?? 0)]));
  const saldos = expedientes
    .map((e) => {
      const pactado = Number(e.honorariosPactados);
      const abonado = pagado.get(e.id) ?? 0;
      return { id: e.id, codigo: e.codigo, cliente: e.cliente.nombre, pactado, pagado: abonado, saldo: pactado - abonado };
    })
    .filter((s) => s.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo);

  const pactadoTotal = expedientes.reduce((s, e) => s + Number(e.honorariosPactados), 0);
  return {
    pactadoTotal,
    cobradoTotal: Number(totalCobrado._sum.monto ?? 0),
    porCobrar: saldos.reduce((s, x) => s + x.saldo, 0),
    cobradoMes: Number(cobradoMes._sum.monto ?? 0),
    pagosMes: cobradoMes._count,
    saldos: saldos.slice(0, 8),
    expedientesConSaldo: saldos.length,
  };
}

export type FilaPago = Awaited<ReturnType<typeof listarPagos>>["filas"][number];
