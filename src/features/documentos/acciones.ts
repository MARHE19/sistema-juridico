"use server";

import { revalidatePath } from "next/cache";

import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { eliminarArchivo, guardarArchivo, limitePlataformaMb } from "@/lib/almacenamiento";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaEdicionDocumento, esquemaSubida } from "./esquemas";
import { extensionDe, nombreSeguro, TIPOS_PERMITIDOS } from "./tipos-archivo";

function refrescar(expedienteId: string) {
  revalidatePath("/documentos");
  revalidatePath(`/expedientes/${expedienteId}`);
}

export async function subirDocumento(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("documentos:subir");
    const r = esquemaSubida.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    // ── Validación del archivo en el servidor ──
    const archivo = fd.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) throw new ErrorDeNegocio("Selecciona un archivo.", "archivo");
    const config = await prisma.configuracionEstudio.findUnique({ where: { id: 1 }, select: { tamanoMaxArchivoMb: true } });
    const maximoMb = Math.min(config?.tamanoMaxArchivoMb ?? 20, limitePlataformaMb());
    if (archivo.size > maximoMb * 1024 * 1024) throw new ErrorDeNegocio(`El archivo supera ${maximoMb} MB.`, "archivo");

    const nombre = nombreSeguro(archivo.name);
    const tipo = TIPOS_PERMITIDOS[extensionDe(nombre)];
    if (!tipo) throw new ErrorDeNegocio("Formato no permitido. Usa PDF, Word, Excel o imágenes.", "archivo");
    const contenido = Buffer.from(await archivo.arrayBuffer());
    if (!tipo.coincide(contenido)) {
      throw new ErrorDeNegocio("El contenido del archivo no corresponde a su extensión.", "archivo");
    }

    const expediente = await prisma.expediente.findFirst({ where: { id: r.data.expedienteId, deletedAt: null }, select: { id: true } });
    if (!expediente) throw new ErrorDeNegocio("El expediente no existe o fue eliminado.", "expedienteId");

    // Primero el disco, luego la BD; si la BD falla, se borra el archivo (sin huérfanos).
    const guardado = await guardarArchivo(contenido);
    try {
      await prisma.$transaction(async (tx) => {
        const doc = await tx.documento.create({
          data: {
            expedienteId: r.data.expedienteId,
            nombreOriginal: nombre,
            claveAlmacenamiento: guardado.clave,
            tipoMime: tipo.mime, // decidido por el servidor, no por el navegador
            tamanoBytes: guardado.tamanoBytes,
            sha256: guardado.sha256,
            categoria: r.data.categoria,
            descripcion: r.data.descripcion ?? null,
            subidoPorId: usuario.id,
          },
        });
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "CREAR", entidad: "DOCUMENTO", entidadId: doc.id, cambios: { despues: instantanea(doc) } });
      });
    } catch (error) {
      await eliminarArchivo(guardado.clave);
      throw error;
    }

    refrescar(r.data.expedienteId);
    return { ok: true, mensaje: `Documento "${nombre}" subido.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarDocumento(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("documentos:editar");
    const r = esquemaEdicionDocumento.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.documento.findFirst({ where: { id, deletedAt: null, expediente: { deletedAt: null } } });
      if (!actual) throw new ErrorDeNegocio("El documento ya no existe o fue eliminado.");
      // Al renombrar se conserva siempre la extensión original (el contenido no cambia).
      const ext = extensionDe(actual.nombreOriginal);
      const base = nombreSeguro(r.data.nombre).replace(new RegExp(`\\.${ext}$`, "i"), "");
      const actualizado = await tx.documento.update({
        where: { id },
        data: { nombreOriginal: `${base}.${ext}`, categoria: r.data.categoria, descripcion: r.data.descripcion ?? null },
      });
      const cambios = diferencias(actual, actualizado);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "DOCUMENTO", entidadId: id, cambios });
      }
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Documento actualizado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

/** Borrado lógico: el archivo se conserva en disco (puede restaurarse), pero ya no se descarga. */
export async function eliminarDocumento(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("documentos:eliminar");
    const expedienteId = await prisma.$transaction(async (tx) => {
      const actual = await tx.documento.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El documento ya no existe o fue eliminado.");
      await tx.documento.update({ where: { id }, data: { deletedAt: new Date() } });
      await tx.resolucion.updateMany({ where: { documentoId: id }, data: { documentoId: null } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ELIMINAR", entidad: "DOCUMENTO", entidadId: id, cambios: { antes: instantanea(actual) } });
      return actual.expedienteId;
    });
    refrescar(expedienteId);
    return { ok: true, mensaje: "Documento eliminado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}
