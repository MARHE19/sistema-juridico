import "server-only";

import { Rol } from "@/generated/prisma/enums";
import { accesoVigente, clientesVisibles, expedientesConPagos, expedientesDondePuede, expedientesVisibles } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { autorizar } from "@/lib/sesion";

/**
 * Listas para los selectores de los formularios (solo registros vigentes y
 * solo los que el usuario puede usar). Que una opción no aparezca no basta:
 * las server actions vuelven a verificar el permiso.
 */

/** Para qué se elige el expediente; cada uso exige un permiso distinto. */
export type UsoExpediente = "ver" | "verPagos" | "editarContenido" | "crearTareas" | "gestionarPagos";

export async function expedientesParaSeleccion(uso: UsoExpediente) {
  const usuario = await autorizar("expedientes:ver");
  const filas = await prisma.expediente.findMany({
    where:
      uso === "ver" ? expedientesVisibles(usuario) : uso === "verPagos" ? expedientesConPagos(usuario) : expedientesDondePuede(usuario, uso),
    orderBy: [{ anio: "desc" }, { numero: "desc" }],
    select: { id: true, codigo: true, estado: true, clienteId: true, cliente: { select: { nombre: true } } },
  });
  return filas.map((e) => ({ id: e.id, codigo: e.codigo, estado: e.estado, clienteId: e.clienteId, cliente: e.cliente.nombre }));
}

export async function clientesParaSeleccion() {
  const usuario = await autorizar("clientes:ver");
  return prisma.cliente.findMany({
    where: clientesVisibles(usuario),
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, tipoDocumento: true, numeroDocumento: true },
  });
}

/**
 * Personas a quienes se puede asignar una tarea. `expedientes` indica, para
 * cada expediente del selector, quiénes tienen acceso (Admin, responsable o
 * acceso vigente): una tarea con expediente solo se asigna a ellos. Sin
 * expediente, a cualquier usuario activo.
 */
export async function usuariosParaTareas(expedienteIds: string[]) {
  await autorizar("tareas:ver");
  const [usuarios, expedientes] = await Promise.all([
    prisma.usuario.findMany({ where: { activo: true }, orderBy: { nombre: "asc" }, select: { id: true, nombre: true, rol: true } }),
    prisma.expediente.findMany({
      where: { id: { in: expedienteIds } },
      select: { id: true, abogadoResponsableId: true, accesos: { where: accesoVigente(), select: { usuarioId: true } } },
    }),
  ]);
  const admins = usuarios.filter((u) => u.rol === Rol.ADMIN).map((u) => u.id);
  const conAcceso: Record<string, string[]> = Object.fromEntries(
    expedientes.map((e) => [e.id, [...new Set([...admins, e.abogadoResponsableId, ...e.accesos.map((a) => a.usuarioId)])]]),
  );
  return { usuarios, conAcceso };
}

export type ExpedienteSeleccion = Awaited<ReturnType<typeof expedientesParaSeleccion>>[number];
export type ClienteSeleccion = Awaited<ReturnType<typeof clientesParaSeleccion>>[number];
export type UsuarioSeleccion = Awaited<ReturnType<typeof usuariosParaTareas>>["usuarios"][number];
