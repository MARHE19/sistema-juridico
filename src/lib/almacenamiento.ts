import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacenamiento de archivos de documentos.
 *
 * Hoy los archivos se guardan en disco, en una carpeta privada fuera de
 * `public/`, y solo se entregan mediante un route handler que verifica la
 * sesión. Toda la aplicación pasa por estas funciones: para migrar a un
 * almacenamiento en la nube basta con reimplementarlas.
 */
export const DIRECTORIO_DOCUMENTOS = path.join(process.cwd(), "storage", "documentos");

/** Las claves son UUID generados por el servidor: impide rutas como "../../.env". */
const CLAVE_VALIDA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function rutaDeClave(clave: string): string {
  if (!CLAVE_VALIDA.test(clave)) {
    throw new Error("Clave de almacenamiento inválida.");
  }
  return path.join(DIRECTORIO_DOCUMENTOS, clave);
}

export type ArchivoGuardado = {
  clave: string;
  sha256: string;
  tamanoBytes: number;
};

export async function guardarArchivo(contenido: Buffer): Promise<ArchivoGuardado> {
  await mkdir(DIRECTORIO_DOCUMENTOS, { recursive: true });
  const clave = randomUUID();
  // "wx": falla si el archivo ya existiera; nunca sobrescribe.
  await writeFile(rutaDeClave(clave), contenido, { flag: "wx" });
  return {
    clave,
    sha256: createHash("sha256").update(contenido).digest("hex"),
    tamanoBytes: contenido.length,
  };
}

export function leerArchivo(clave: string): Promise<Buffer> {
  return readFile(rutaDeClave(clave));
}

export async function eliminarArchivo(clave: string): Promise<void> {
  await rm(rutaDeClave(clave), { force: true });
}
