/** Estructura común de un reporte tabular, independiente del formato de salida. */

export type TipoColumna = "texto" | "moneda" | "fecha" | "fechaHora" | "entero";

export type Columna = { titulo: string; tipo?: TipoColumna; ancho?: number };

export type Celda = string | number | Date | null;

export type Reporte = {
  titulo: string;
  subtitulo?: string;
  columnas: Columna[];
  filas: Celda[][];
  /** Fila final de totales (mismas columnas; null = vacío). */
  totales?: Celda[];
  horizontal?: boolean;
  /** Secciones previas de "campo: valor" (fichas). */
  datos?: { titulo: string; pares: [string, string][] }[];
};

export type Membrete = { estudio: string; direccion?: string | null; generadoPor: string };
