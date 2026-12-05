import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { TipoDocumentoIdentidad } from "@/generated/prisma/enums";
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
  await autorizar("clientes:ver");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.ClienteWhereInput = {
    deletedAt: null,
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
        _count: { select: { expedientes: { where: { deletedAt: null } } } },
      },
    }),
  ]);
  return { filas, total, pagina: filtros.pagina, totalPaginas: totalPaginas(total) };
}

export async function obtenerDetalleCliente(id: string) {
  const usuario = await autorizar("clientes:ver");
  const c = await prisma.cliente.findFirst({
    where: { id, deletedAt: null },
    include: {
      expedientes: {
        where: { deletedAt: null },
        orderBy: [{ anio: "desc" }, { numero: "desc" }],
        select: { id: true, codigo: true, materia: true, estado: true, honorariosPactados: true, abogadoResponsable: { select: { nombre: true } } },
      },
      pagos: {
        where: { deletedAt: null },
        orderBy: { fecha: "desc" },
        take: 20,
        select: { id: true, fecha: true, monto: true, metodo: true, concepto: true, expediente: { select: { codigo: true } } },
      },
    },
  });
  if (!c) return null;

  const totalPagado = await prisma.pago.aggregate({ where: { clienteId: id, deletedAt: null }, _sum: { monto: true } });
  const pactado = c.expedientes.reduce((s, e) => s + Number(e.honorariosPactados), 0);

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
    expedientes: c.expedientes.map((e) => ({ ...e, honorariosPactados: Number(e.honorariosPactados) })),
    pagos: c.pagos.map((p) => ({ ...p, monto: p.monto.toFixed(2) })),
    resumen: { pactado, pagado: Number(totalPagado._sum.monto ?? 0) },
    permisos: {
      editar: tienePermiso(usuario.rol, "clientes:editar"),
      eliminar: tienePermiso(usuario.rol, "clientes:eliminar"),
      crearExpediente: tienePermiso(usuario.rol, "expedientes:crear"),
    },
  };
}
