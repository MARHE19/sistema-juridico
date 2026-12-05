import { REPORTES, SOLO_PDF, type TipoReporte } from "@/features/reportes/definiciones";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, estadoHttp } from "@/lib/errores";
import { generarExcel } from "@/lib/exportar/excel";
import { generarPdf } from "@/lib/exportar/pdf";
import { hoyEnLima } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { autorizar, type UsuarioActual } from "@/lib/sesion";

/**
 * Descarga de reportes: /api/reportes/<tipo>?formato=pdf|xlsx&<filtros>
 * Exige "reportes:ver" y, además, el permiso propio de los datos del reporte.
 * Los filtros se validan con Zod; los valores inválidos se ignoran.
 */
export async function GET(solicitud: Request, { params }: RouteContext<"/api/reportes/[tipo]">) {
  let usuario: UsuarioActual;
  try {
    usuario = await autorizar("reportes:ver");
  } catch (error) {
    if (error instanceof ErrorDeAutorizacion) {
      return Response.json({ error: error.message }, { status: estadoHttp(error) });
    }
    throw error;
  }

  const { tipo } = await params;
  if (!Object.hasOwn(REPORTES, tipo)) return Response.json({ error: "Reporte no encontrado" }, { status: 404 });
  const definicion = REPORTES[tipo as TipoReporte];
  if (!tienePermiso(usuario.rol, definicion.permiso)) return Response.json({ error: "Sin permiso" }, { status: 403 });

  const url = new URL(solicitud.url);
  const formato = url.searchParams.get("formato") === "xlsx" ? "xlsx" : "pdf";
  if (formato === "xlsx" && SOLO_PDF.includes(tipo as TipoReporte)) {
    return Response.json({ error: "Este reporte solo está disponible en PDF." }, { status: 400 });
  }

  const filtros = definicion.filtros.safeParse(Object.fromEntries(url.searchParams));
  if (!filtros.success) return Response.json({ error: "Filtros no válidos." }, { status: 400 });

  // Cada reporte se limita a los datos visibles para el usuario.
  let reporte;
  try {
    reporte = await (definicion.generar as (f: unknown, u: typeof usuario) => ReturnType<typeof definicion.generar>)(filtros.data, usuario);
  } catch (error) {
    if (error instanceof ErrorDeAutorizacion) return Response.json({ error: error.message }, { status: estadoHttp(error) });
    throw error;
  }
  if (!reporte) return Response.json({ error: "No encontrado" }, { status: 404 });

  const config = await prisma.configuracionEstudio.findUnique({ where: { id: 1 }, select: { nombre: true, direccion: true } });
  const membrete = { estudio: config?.nombre ?? "Estudio Jurídico", direccion: config?.direccion, generadoPor: usuario.nombre };

  const contenido = formato === "pdf" ? generarPdf(reporte, membrete) : await generarExcel(reporte, membrete);
  const nombre = `${tipo}_${hoyEnLima()}.${formato}`;
  return new Response(new Uint8Array(contenido), {
    headers: {
      "Content-Type": formato === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Content-Length": String(contenido.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
