/**
 * Formatos de fecha y moneda del sistema (Perú, zona America/Lima).
 *
 * Importante: las columnas @db.Date (fechas sin hora) se guardan a las 00:00 UTC
 * y se muestran en UTC; las fechas con hora se muestran en hora de Lima.
 */
export const ZONA_HORARIA = "America/Lima";

const formatoFechaLarga = new Intl.DateTimeFormat("es-PE", {
  timeZone: ZONA_HORARIA,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const formatoDia = new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const formatoFechaHora = new Intl.DateTimeFormat("es-PE", {
  timeZone: ZONA_HORARIA,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const formatoSoles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

/** "Sábado 14 de noviembre de 2026" */
export function fechaLarga(fecha: Date): string {
  const texto = formatoFechaLarga.format(fecha).replace(",", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Columna @db.Date → "14 nov 2026" */
export function fechaDia(fecha: Date | null | undefined): string {
  return fecha ? formatoDia.format(fecha).replace(".", "") : "—";
}

/** Fecha con hora (Lima) → "16 nov 2026, 09:30" */
export function fechaHora(fecha: Date | null | undefined): string {
  return fecha ? formatoFechaHora.format(fecha).replace(".", "") : "—";
}

/** Columna @db.Date → "2026-11-14" (valor de <input type="date">). */
export function fechaParaInput(fecha: Date | null | undefined): string {
  return fecha ? fecha.toISOString().slice(0, 10) : "";
}

/** "2026-11-14" → Date a las 00:00 UTC (para columnas @db.Date). */
export function fechaDesdeInput(valor: string): Date {
  return new Date(`${valor}T00:00:00.000Z`);
}

/** Hoy en Lima como "YYYY-MM-DD". */
export function hoyEnLima(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date());
}

/** 1500 → "S/ 1,500.00" */
export function soles(monto: number | string | { toString(): string }): string {
  return formatoSoles.format(Number(monto.toString()));
}
