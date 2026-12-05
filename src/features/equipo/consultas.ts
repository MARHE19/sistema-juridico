import "server-only";

import { Rol } from "@/generated/prisma/enums";
import { accesoAExpediente } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { autorizar } from "@/lib/sesion";

/**
 * Personas con quienes se puede compartir el expediente: abogados y
 * asistentes activos que no son el responsable ni están ya en el equipo.
 * Solo para quien puede compartir (responsable o Admin); si no, lista vacía.
 */
export async function candidatosParaEquipo(expedienteId: string) {
  const usuario = await autorizar("expedientes:ver");
  const acceso = await accesoAExpediente(usuario, expedienteId);
  if (!acceso?.permisos.compartir) return [];
  return prisma.usuario.findMany({
    where: {
      activo: true,
      rol: { in: [Rol.ABOGADO, Rol.ASISTENTE] },
      id: { not: acceso.expediente.abogadoResponsableId },
      accesos: { none: { expedienteId } },
    },
    orderBy: { nombre: "asc" },
    select: { id: true, nombre: true, rol: true },
  });
}

export type CandidatoEquipo = Awaited<ReturnType<typeof candidatosParaEquipo>>[number];
