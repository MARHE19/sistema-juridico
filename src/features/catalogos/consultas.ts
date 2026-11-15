import "server-only";

import { prisma } from "@/lib/db";
import { autorizar } from "@/lib/sesion";

/** Listas para los selectores de los formularios (solo registros vigentes). */

export async function expedientesParaSeleccion() {
  await autorizar("expedientes:ver");
  const filas = await prisma.expediente.findMany({
    where: { deletedAt: null },
    orderBy: [{ anio: "desc" }, { numero: "desc" }],
    select: { id: true, codigo: true, estado: true, clienteId: true, cliente: { select: { nombre: true } } },
  });
  return filas.map((e) => ({ id: e.id, codigo: e.codigo, estado: e.estado, clienteId: e.clienteId, cliente: e.cliente.nombre }));
}

export async function clientesParaSeleccion() {
  await autorizar("clientes:ver");
  return prisma.cliente.findMany({
    where: { deletedAt: null },
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, tipoDocumento: true, numeroDocumento: true },
  });
}

export async function usuariosActivos() {
  await autorizar("tareas:ver");
  return prisma.usuario.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, rol: true },
  });
}

export type ExpedienteSeleccion = Awaited<ReturnType<typeof expedientesParaSeleccion>>[number];
export type ClienteSeleccion = Awaited<ReturnType<typeof clientesParaSeleccion>>[number];
export type UsuarioSeleccion = Awaited<ReturnType<typeof usuariosActivos>>[number];
