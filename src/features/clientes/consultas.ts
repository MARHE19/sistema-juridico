import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { TipoDocumentoIdentidad } from "@/generated/prisma/enums";
import { clientesVisibles, expedientesConPagos, expedientesVisibles, pagosVisibles } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { tienePermiso } from "@/lib/permisos";
import { autorizar } from "@/lib/sesion";

export type FiltrosClientes = { q?: string; tipo?: TipoDocumentoIdentidad; pagina: number };

export function leerFiltrosClientes(sp: Record<string, string | string[] | undefined>): FiltrosClientes {
  return {
    q: leerTexto(sp.q),
    tipo: leerOpcion(sp.tipo, Object.values(TipoDocumentoIdentidad)),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarClientes(filtros: FiltrosClientes) {
  const usuario = await autorizar("clientes:ver");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.ClienteWhereInput = {
    AND: [clientesVisibles(usuario)],
    tipoDocumento: filtros.tipo,
    ...(filtros.q && {
      OR: [{ nombre: contiene(filtros.q) }, { numeroDocumento: contiene(filtros.q) }, { email: contiene(filtros.q) }],
    }),
  };

  const [total, filas] = await prisma.$transaction([
    prisma.cliente.count({ where }),
    prisma.cliente.findMany({
      where,
      orderBy: { nombre: "asc" },
      ...paginar(filtros.pagina),
      select: {
        id: true,
        nombre: true,
        tipoDocumento: true,
        numeroDocumento: true,
        telefono: true,
        email: true,
        // Solo cuenta los expedientes que el usuario ve (sin indicios de los demás).
        _count: { select: { expedientes: { where: expedientesVisibles(usuario) } } },
      },
    }),
  ]);
  return { filas, total, pagina: filtros.pagina, totalPaginas: totalPaginas(total) };
}

/**
 * Ficha del cliente: null si no existe o si el usuario no puede verlo. Solo
 * muestra los expedientes del cliente que el usuario ve, y los pagos y
 * honorarios de aquellos cuyos pagos puede ver (los pagos sin expediente, solo el Admin).
 */
export async function obtenerDetalleCliente(id: string) {
  const usuario = await autorizar("clientes:ver");
  const conPagos = expedientesConPagos(usuario);
  const pagosDelCliente: Prisma.PagoWhereInput = { AND: [pagosVisibles(usuario), { clienteId: id }] };
  const c = await prisma.cliente.findFirst({
    where: { AND: [{ id }, clientesVisibles(usuario)] },
    include: {
      expedientes: {
        where: expedientesVisibles(usuario),
        orderBy: [{ anio: "desc" }, { numero: "desc" }],
        select: { id: true, codigo: true, materia: true, estado: true, abogadoResponsable: { select: { nombre: true } } },
      },
      pagos: {
        where: pagosDelCliente,
        orderBy: { fecha: "desc" },
        take: 20,
        select: { id: true, fecha: true, monto: true, metodo: true, concepto: true, expediente: { select: { codigo: true } } },
      },
    },
  });
  if (!c) return null;

  const [totalPagado, expedientesConPagosDelCliente] = await Promise.all([
    prisma.pago.aggregate({ where: pagosDelCliente, _sum: { monto: true } }),
    prisma.expediente.findMany({ where: { AND: [conPagos, { clienteId: id }] }, select: { honorariosPactados: true } }),
  ]);
  const pactado = expedientesConPagosDelCliente.reduce((s, e) => s + Number(e.honorariosPactados), 0);
  // El resumen de pagos solo se muestra si ve los pagos de alguno de sus expedientes.
  const verPagos = usuario.rol === "ADMIN" || expedientesConPagosDelCliente.length > 0;

  return {
    id: c.id,
    nombre: c.nombre,
    tipoDocumento: c.tipoDocumento,
    numeroDocumento: c.numeroDocumento,
    telefono: c.telefono,
    email: c.email,
    direccion: c.direccion,
    notas: c.notas,
    creado: c.createdAt,
    expedientes: c.expedientes,
    pagos: c.pagos.map((p) => ({ ...p, monto: p.monto.toFixed(2) })),
    resumen: verPagos ? { pactado, pagado: Number(totalPagado._sum.monto ?? 0) } : null,
    permisos: {
      editar: tienePermiso(usuario.rol, "clientes:editar"),
      eliminar: tienePermiso(usuario.rol, "clientes:eliminar"),
      crearExpediente: tienePermiso(usuario.rol, "expedientes:crear"),
    },
  };
}
