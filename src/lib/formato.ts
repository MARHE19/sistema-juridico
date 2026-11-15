/** Formatos de fecha y moneda del sistema (Perú, zona America/Lima). */
export const ZONA_HORARIA = "America/Lima";

const formatoFechaLarga = new Intl.DateTimeFormat("es-PE", {
  timeZone: ZONA_HORARIA,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const formatoSoles = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
});

/** "sábado, 14 de noviembre de 2026" → "Sábado 14 de noviembre de 2026" */
export function fechaLarga(fecha: Date): string {
  const texto = formatoFechaLarga.format(fecha).replace(",", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** 1500 → "S/ 1,500.00" */
export function soles(monto: number | string | { toString(): string }): string {
  return formatoSoles.format(Number(monto.toString()));
}
