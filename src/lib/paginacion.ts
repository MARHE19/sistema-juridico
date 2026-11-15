/** Paginación del lado del servidor a partir de los parámetros de la URL. */
export const TAMANO_PAGINA = 10;

export type ResultadoPaginado<T> = {
  filas: T[];
  total: number;
  pagina: number;
  totalPaginas: number;
};

/** "?pagina=3" → 3; valores inválidos o negativos → 1. */
export function leerPagina(valor: unknown): number {
  const numero = Number(typeof valor === "string" ? valor : 1);
  return Number.isInteger(numero) && numero > 0 ? Math.min(numero, 10_000) : 1;
}

export function paginar(pagina: number, tamano = TAMANO_PAGINA) {
  return { skip: (pagina - 1) * tamano, take: tamano };
}

export function totalPaginas(total: number, tamano = TAMANO_PAGINA) {
  return Math.max(1, Math.ceil(total / tamano));
}

/** Lee un parámetro de texto de searchParams (ignora arreglos y vacíos). */
export function leerTexto(valor: unknown, maximo = 100): string | undefined {
  if (typeof valor !== "string") return undefined;
  const texto = valor.trim().slice(0, maximo);
  return texto || undefined;
}

/** Lee un parámetro que debe pertenecer a una lista cerrada (enums). */
export function leerOpcion<T extends string>(valor: unknown, opciones: readonly T[]): T | undefined {
  return typeof valor === "string" && (opciones as readonly string[]).includes(valor) ? (valor as T) : undefined;
}
