import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { Rol } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export type FiltrosUsuarios = { q?: string; rol?: Rol; estado?: "activos" | "inactivos"; pagina: number };

export function leerFiltrosUsuarios(sp: Record<string, string | string[] | undefined>): FiltrosUsuarios {
  return {
    q: leerTexto(sp.q),
    rol: leerOpcion(sp.rol, Object.values(Rol)),
    estado: leerOpcion(sp.estado, ["activos", "inactivos"] as const),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarUsuarios(f: FiltrosUsuarios) {
  const admin = await autorizar("usuarios:gestionar");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.UsuarioWhereInput = {
    rol: f.rol,
    ...(f.estado && { activo: f.estado === "activos" }),
    ...(f.q && { OR: [{ nombre: contiene(f.q) }, { email: contiene(f.q) }] }),
  };
  const [total, filas] = await prisma.$transaction([
    prisma.usuario.count({ where }),
    prisma.usuario.findMany({
      where,
      orderBy: [{ activo: "desc" }, { nombre: "asc" }],
      ...paginar(f.pagina),
      select: {
        id: true, nombre: true, email: true, rol: true, activo: true, ultimoAcceso: true, bloqueadoHasta: true, createdAt: true,
        _count: { select: { expedientesACargo: { where: { deletedAt: null } }, sesiones: { where: { expiresAt: { gt: new Date() } } } } },
      },
    }),
  ]);
  const ahora = Date.now();
  return {
    filas: filas.map(({ bloqueadoHasta, ...u }) => ({ ...u, bloqueado: Boolean(bloqueadoHasta && bloqueadoHasta.getTime() > ahora) })),
    total,
    pagina: f.pagina,
    totalPaginas: totalPaginas(total),
    adminId: admin.id,
  };
}

export type FilaUsuario = Awaited<ReturnType<typeof listarUsuarios>>["filas"][number];
