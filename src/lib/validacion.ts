import { z } from "zod";

/**
 * Piezas de validación reutilizables. Todos los formularios envían texto,
 * así que estas reglas parten de strings y los convierten con cuidado.
 */

/** Texto opcional: "" o solo espacios → undefined. */
export const textoOpcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, { error: `Máximo ${maximo} caracteres.` })
    .optional()
    .transform((v) => (v ? v : undefined));

/** Texto obligatorio con límites. */
export const textoRequerido = (minimo: number, maximo: number, nombre = "Este campo") =>
  z
    .string({ error: `${nombre} es obligatorio.` })
    .trim()
    .min(minimo, { error: minimo <= 1 ? `${nombre} es obligatorio.` : `Mínimo ${minimo} caracteres.` })
    .max(maximo, { error: `Máximo ${maximo} caracteres.` });

/** Identificador de un registro seleccionado (cuid). */
export const idRegistro = (mensaje = "Selecciona una opción.") =>
  z.string({ error: mensaje }).regex(/^[a-z0-9]{20,32}$/, { error: mensaje });

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const esFechaValida = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
};

/** Fecha "YYYY-MM-DD" válida (rechaza 2026-02-30). */
export const fechaRequerida = (mensaje = "Ingresa una fecha válida.") =>
  z.string({ error: mensaje }).regex(FECHA, { error: mensaje }).refine(esFechaValida, { error: mensaje });

export const fechaOpcional = (mensaje = "Ingresa una fecha válida.") =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || (FECHA.test(v) && esFechaValida(v)), { error: mensaje });

/** Monto en soles: hasta 10 dígitos enteros y 2 decimales, sin negativos. */
export const montoSoles = (mensaje = "Ingresa un monto válido (ej. 1500 o 1500.50).") =>
  z
    .string({ error: mensaje })
    .trim()
    .transform((v) => v.replace(/,/g, ""))
    .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, { error: mensaje }));

/** Correo opcional. */
export const correoOpcional = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(z.email({ error: "Correo no válido." }).optional());

/** Reglas del documento de identidad peruano. Devuelve el mensaje de error o null. */
export function errorDocumentoIdentidad(tipo: string | undefined, numero: string | undefined): string | null {
  if (!tipo || !numero) return null;
  if (tipo === "DNI" && !/^\d{8}$/.test(numero)) return "El DNI tiene 8 dígitos.";
  if (tipo === "RUC" && !/^(10|15|17|20)\d{9}$/.test(numero)) return "El RUC tiene 11 dígitos (10…, 15…, 17… o 20…).";
  if (tipo === "CE" && !/^[A-Za-z0-9]{8,12}$/.test(numero)) return "El carné de extranjería tiene de 8 a 12 caracteres.";
  if (tipo === "PASAPORTE" && !/^[A-Za-z0-9]{6,12}$/.test(numero)) return "El pasaporte tiene de 6 a 12 caracteres.";
  return null;
}

/** Teléfono opcional: fijo o celular peruano, admite espacios y prefijo +51. */
export const telefonoOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/\s+/g, " ") : undefined))
  .refine((v) => v === undefined || /^(\+51 ?)?[\d ]{7,13}$/.test(v), { error: "Teléfono no válido (ej. 987 654 321 o 01 276 4410)." });

/** Convierte un objeto plano en FormData (para enviar a una server action). */
export function aFormData(datos: Record<string, unknown>): FormData {
  const fd = new FormData();
  for (const [clave, valor] of Object.entries(datos)) {
    if (valor === undefined || valor === null) continue;
    if (typeof Blob !== "undefined" && valor instanceof Blob) fd.set(clave, valor); // archivos
    else fd.set(clave, String(valor));
  }
  return fd;
}

/** FormData → objeto con strings (lo que valida Zod en el servidor). */
export function desdeFormData(fd: FormData): Record<string, string> {
  const datos: Record<string, string> = {};
  for (const [clave, valor] of fd.entries()) if (typeof valor === "string") datos[clave] = valor;
  return datos;
}
