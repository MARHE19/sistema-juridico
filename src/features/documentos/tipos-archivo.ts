/**
 * Tipos de archivo permitidos. El servidor NO confía en el tipo que declara
 * el navegador: verifica la extensión y la "firma" (primeros bytes) del
 * contenido, y asigna el tipo MIME a partir de esa verificación.
 */

type Firma = { mime: string; coincide: (b: Uint8Array) => boolean };

const empiezaCon = (b: Uint8Array, bytes: number[]) => bytes.every((x, i) => b[i] === x);
/** ¿Aparece el texto ASCII dentro de los bytes? (funciona en servidor y navegador) */
function contieneTexto(b: Uint8Array, texto: string): boolean {
  const patron = Array.from(texto, (c) => c.charCodeAt(0));
  for (let i = 0; i <= b.length - patron.length; i++) {
    if (patron.every((x, j) => b[i + j] === x)) return true;
  }
  return false;
}

const ZIP = [0x50, 0x4b, 0x03, 0x04]; // DOCX/XLSX son paquetes ZIP
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // DOC/XLS antiguos

export const TIPOS_PERMITIDOS: Record<string, Firma> = {
  pdf: { mime: "application/pdf", coincide: (b) => empiezaCon(b, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
  png: { mime: "image/png", coincide: (b) => empiezaCon(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  jpg: { mime: "image/jpeg", coincide: (b) => empiezaCon(b, [0xff, 0xd8, 0xff]) },
  jpeg: { mime: "image/jpeg", coincide: (b) => empiezaCon(b, [0xff, 0xd8, 0xff]) },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    coincide: (b) => empiezaCon(b, ZIP) && contieneTexto(b, "word/"),
  },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    coincide: (b) => empiezaCon(b, ZIP) && contieneTexto(b, "xl/"),
  },
  doc: { mime: "application/msword", coincide: (b) => empiezaCon(b, OLE) },
  xls: { mime: "application/vnd.ms-excel", coincide: (b) => empiezaCon(b, OLE) },
};

export const EXTENSIONES_PERMITIDAS = Object.keys(TIPOS_PERMITIDOS);
/** Para el atributo accept del <input type="file">. */
export const ACCEPT_ARCHIVOS = EXTENSIONES_PERMITIDAS.map((e) => `.${e}`).join(",");

export function extensionDe(nombre: string): string {
  const punto = nombre.lastIndexOf(".");
  return punto >= 0 ? nombre.slice(punto + 1).toLowerCase() : "";
}

/** Nombre seguro: sin rutas, sin caracteres de control, longitud acotada y con su extensión. */
export function nombreSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? "documento";
  // Se eliminan caracteres de control y los reservados por los sistemas de archivos.
  const limpio = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").replace(/\s+/g, " ").trim();
  const ext = extensionDe(limpio);
  const sinExt = ext ? limpio.slice(0, -(ext.length + 1)) : limpio;
  return `${(sinExt || "documento").slice(0, 150)}${ext ? `.${ext}` : ""}`;
}

/** Validación del lado del cliente (el servidor repite todo y además revisa la firma). */
export function errorArchivoCliente(archivo: File | undefined, maximoMb: number): string | null {
  if (!archivo) return "Selecciona un archivo.";
  if (archivo.size === 0) return "El archivo está vacío.";
  if (archivo.size > maximoMb * 1024 * 1024) return `El archivo supera ${maximoMb} MB.`;
  if (!EXTENSIONES_PERMITIDAS.includes(extensionDe(archivo.name))) return "Formato no permitido. Usa PDF, Word, Excel o imágenes.";
  return null;
}
