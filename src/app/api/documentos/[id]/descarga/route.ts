import { createHash } from "node:crypto";

import { autorizarEnExpediente } from "@/lib/acceso";
import { leerArchivo } from "@/lib/almacenamiento";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, estadoHttp } from "@/lib/errores";
import { autorizar } from "@/lib/sesion";

const NO_ENCONTRADO = () => Response.json({ error: "No encontrado" }, { status: 404 });

/**
 * Descarga de un documento. Los archivos viven fuera de `public/`, así que
 * esta es la ÚNICA forma de obtenerlos: exige sesión y ACCESO AL EXPEDIENTE
 * del documento (sin acceso responde 404, igual que si no existiera), rechaza
 * documentos eliminados y verifica la integridad (SHA-256) antes de enviar.
 */
export async function GET(_solicitud: Request, { params }: RouteContext<"/api/documentos/[id]/descarga">) {
  try {
    await autorizar("documentos:ver");
    const { id } = await params;
    if (!/^[a-z0-9]{20,32}$/.test(id)) return NO_ENCONTRADO();

    const documento = await prisma.documento.findFirst({
      where: { id, deletedAt: null },
      select: { expedienteId: true, nombreOriginal: true, claveAlmacenamiento: true, tipoMime: true, sha256: true },
    });
    if (!documento) return NO_ENCONTRADO();
    await autorizarEnExpediente(documento.expedienteId, "ver");
    return await entregar(id, documento);
  } catch (error) {
    if (error instanceof ErrorDeAutorizacion) {
      const estado = estadoHttp(error);
      return estado === 404 ? NO_ENCONTRADO() : Response.json({ error: error.message }, { status: estado });
    }
    throw error;
  }
}

async function entregar(id: string, documento: { nombreOriginal: string; claveAlmacenamiento: string; tipoMime: string; sha256: string }) {
  let contenido: Buffer;
  try {
    contenido = await leerArchivo(documento.claveAlmacenamiento);
  } catch {
    return Response.json({ error: "El archivo no está disponible." }, { status: 404 });
  }

  if (createHash("sha256").update(contenido).digest("hex") !== documento.sha256) {
    console.error(`[documentos] Integridad comprometida en el documento ${id}`);
    return Response.json({ error: "El archivo no pasó la verificación de integridad." }, { status: 500 });
  }

  const nombreAscii = documento.nombreOriginal.normalize("NFD").replace(/[^\x20-\x7E]/g, "").replace(/["\\]/g, "");
  // RFC 5987: encodeURIComponent deja sin codificar ' ( ) *, que no son válidos en filename*.
  const nombreUtf8 = encodeURIComponent(documento.nombreOriginal).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(new Uint8Array(contenido), {
    headers: {
      "Content-Type": documento.tipoMime,
      "Content-Length": String(contenido.length),
      "Content-Disposition": `attachment; filename="${nombreAscii || "documento"}"; filename*=UTF-8''${nombreUtf8}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
