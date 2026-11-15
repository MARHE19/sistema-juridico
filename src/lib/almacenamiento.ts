import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { del, get, list, put } from "@vercel/blob";

/**
 * Almacenamiento de archivos de documentos. Toda la aplicación pasa por
 * estas funciones; hay dos destinos posibles:
 *
 *  - **Vercel Blob (privado)**, si hay credenciales de Blob (ver usaBlob). Es el que se
 *    usa en Vercel, cuyo disco es temporal. Conviene usarlo también en local
 *    con el mismo token: como la base de datos es una sola, así ambos lados
 *    ven los mismos archivos.
 *  - **Disco del servidor**, en una carpeta privada fuera de `public/`, si no
 *    hay token (desarrollo o servidor propio).
 *
 * En ambos casos los archivos solo se entregan mediante el route handler de
 * descarga, que verifica la sesión, y nunca se exponen URL públicas.
 */
export const DIRECTORIO_DOCUMENTOS = path.join(process.cwd(), "storage", "documentos");

/** Carpeta dentro del almacén de Vercel Blob. */
const PREFIJO_BLOB = "documentos/";

/** Las claves son UUID generados por el servidor: impide rutas como "../../.env". */
const CLAVE_VALIDA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function validarClave(clave: string): string {
  if (!CLAVE_VALIDA.test(clave)) {
    throw new Error("Clave de almacenamiento inválida.");
  }
  return clave;
}

const rutaEnDisco = (clave: string) => path.join(DIRECTORIO_DOCUMENTOS, validarClave(clave));
const rutaEnBlob = (clave: string) => `${PREFIJO_BLOB}${validarClave(clave)}`;

/**
 * ¿Se guardan los archivos en Vercel Blob? El SDK acepta dos credenciales:
 *  - BLOB_READ_WRITE_TOKEN: token fijo (el que se copia al .env local);
 *  - BLOB_STORE_ID + OIDC: la que usa Vercel al conectar el almacén desde el
 *    panel; la plataforma firma cada petición con un token temporal.
 */
export function usaBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

/**
 * Tamaño máximo de subida que admite la plataforma. Vercel rechaza cuerpos de
 * más de 4,5 MB en sus funciones; en un servidor propio el límite es 20 MB.
 */
export function limitePlataformaMb(): number {
  return process.env.VERCEL ? 4 : 20;
}

export type ArchivoGuardado = {
  clave: string;
  sha256: string;
  tamanoBytes: number;
};

/** Guarda un archivo con una clave nueva. Nunca sobrescribe uno existente. */
export async function guardarArchivo(contenido: Buffer, clave: string = randomUUID()): Promise<ArchivoGuardado> {
  if (usaBlob()) {
    await put(rutaEnBlob(clave), contenido, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "application/octet-stream", // el tipo real lo decide la descarga
    });
  } else {
    await mkdir(DIRECTORIO_DOCUMENTOS, { recursive: true });
    await writeFile(rutaEnDisco(clave), contenido, { flag: "wx" }); // "wx": falla si ya existe
  }
  return {
    clave,
    sha256: createHash("sha256").update(contenido).digest("hex"),
    tamanoBytes: contenido.length,
  };
}

export async function leerArchivo(clave: string): Promise<Buffer> {
  if (!usaBlob()) return readFile(rutaEnDisco(clave));

  const resultado = await get(rutaEnBlob(clave), { access: "private" });
  if (!resultado || resultado.statusCode !== 200) {
    throw new Error(`El archivo ${clave} no existe en el almacenamiento.`);
  }
  return Buffer.from(await new Response(resultado.stream).arrayBuffer());
}

export async function eliminarArchivo(clave: string): Promise<void> {
  if (usaBlob()) await del(rutaEnBlob(clave));
  else await rm(rutaEnDisco(clave), { force: true });
}

/** Borra TODOS los documentos guardados. Solo lo usa el seed. */
export async function vaciarAlmacenamiento(): Promise<void> {
  if (!usaBlob()) {
    await rm(DIRECTORIO_DOCUMENTOS, { recursive: true, force: true });
    return;
  }
  let cursor: string | undefined;
  do {
    const pagina = await list({ prefix: PREFIJO_BLOB, cursor, limit: 1000 });
    if (pagina.blobs.length) await del(pagina.blobs.map((b) => b.pathname));
    cursor = pagina.hasMore ? pagina.cursor : undefined;
  } while (cursor);
}
