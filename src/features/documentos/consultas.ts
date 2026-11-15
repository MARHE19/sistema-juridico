import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { CategoriaDocumento } from "@/generated/prisma/enums";
import { limitePlataformaMb } from "@/lib/almacenamiento";
import { prisma } from "@/lib/db";
import { leerOpcion, leerPagina, leerTexto, paginar, totalPaginas } from "@/lib/paginacion";
import { autorizar } from "@/lib/sesion";

export type FiltrosDocumentos = { q?: string; categoria?: CategoriaDocumento; pagina: number };

export function leerFiltrosDocumentos(sp: Record<string, string | string[] | undefined>): FiltrosDocumentos {
  return {
    q: leerTexto(sp.q),
    categoria: leerOpcion(sp.categoria, Object.values(CategoriaDocumento)),
    pagina: leerPagina(sp.pagina),
  };
}

export async function listarDocumentos(f: FiltrosDocumentos) {
  await autorizar("documentos:ver");
  const contiene = (v: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.DocumentoWhereInput = {
    deletedAt: null,
    expediente: { deletedAt: null },
    categoria: f.categoria,
    ...(f.q && {
      OR: [
        { nombreOriginal: contiene(f.q) },
        { descripcion: contiene(f.q) },
        { expediente: { codigo: contiene(f.q.replace(/\./g, "-")) } },
        { expediente: { cliente: { nombre: contiene(f.q) } } },
      ],
    }),
  };
  const [total, filas] = await prisma.$transaction([
    prisma.documento.count({ where }),
    prisma.documento.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginar(f.pagina),
      select: {
        id: true, nombreOriginal: true, categoria: true, descripcion: true, tamanoBytes: true, createdAt: true,
        expediente: { select: { id: true, codigo: true, cliente: { select: { nombre: true } } } },
        subidoPor: { select: { nombre: true } },
      },
    }),
  ]);
  return { filas, total, pagina: f.pagina, totalPaginas: totalPaginas(total) };
}

export async function tamanoMaximoArchivoMb(): Promise<number> {
  const c = await prisma.configuracionEstudio.findUnique({ where: { id: 1 }, select: { tamanoMaxArchivoMb: true } });
  return Math.min(c?.tamanoMaxArchivoMb ?? 20, limitePlataformaMb()); // en Vercel, 4 MB
}

export type FilaDocumento = Awaited<ReturnType<typeof listarDocumentos>>["filas"][number];
