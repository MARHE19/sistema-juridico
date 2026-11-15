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

/** "2026-11-16" + "09:30" (hora de Lima, UTC-5 sin horario de verano) → Date. */
export function fechaHoraDesdeInputs(fecha: string, hora: string): Date {
  return new Date(`${fecha}T${hora}:00-05:00`);
}

/** Date → { fecha: "2026-11-16", hora: "09:30" } en hora de Lima (para inputs). */
export function partesFechaHoraLima(fecha: Date): { fecha: string; hora: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONA_HORARIA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(fecha).map((x) => [x.type, x.value]),
  );
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}

/** Días calendario (en Lima) desde hoy hasta la fecha: 0 = hoy, 1 = mañana, -1 = ayer. */
export function diasDesdeHoy(fecha: Date): number {
  const dia = (d: Date) => Date.parse(`${partesFechaHoraLima(d).fecha}T00:00:00Z`);
  return Math.round((dia(fecha) - dia(new Date())) / 86_400_000);
}

/** Hora de Lima → "09:30" */
export function horaLima(fecha: Date): string {
  return partesFechaHoraLima(fecha).hora;
}

/** Fecha (Lima) dentro de `dias` días como "YYYY-MM-DD" (negativo = días atrás). */
export function diaRelativo(dias: number): string {
  const [a, m, d] = hoyEnLima().split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Hoy en Lima como "YYYY-MM-DD". */
export function hoyEnLima(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date());
}

/** 1500 → "S/ 1,500.00" */
export function soles(monto: number | string | { toString(): string }): string {
  return formatoSoles.format(Number(monto.toString()));
}
