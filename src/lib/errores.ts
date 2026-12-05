/**
 * Error de autorización lanzado por la capa de acceso a datos cuando el
 * usuario no tiene sesión o no tiene el permiso requerido.
 * Las server actions lo convierten en un mensaje amigable para la interfaz.
 */
export class ErrorDeAutorizacion extends Error {
  constructor(public readonly motivo: "NO_AUTENTICADO" | "SIN_PERMISO" | "NO_ENCONTRADO") {
    super(MENSAJES_AUTORIZACION[motivo]);
    this.name = "ErrorDeAutorizacion";
  }
}

/**
 * NO_ENCONTRADO se usa tanto si el registro no existe como si el usuario no
 * tiene acceso a su expediente: el mensaje es idéntico para que no se pueda
 * deducir la existencia de expedientes ajenos (equivale a un 404, no a un 403).
 */
const MENSAJES_AUTORIZACION = {
  NO_AUTENTICADO: "Tu sesión expiró. Vuelve a iniciar sesión.",
  SIN_PERMISO: "No tienes permiso para realizar esta acción.",
  NO_ENCONTRADO: "El registro no existe o fue eliminado.",
} as const;

/** Estado HTTP equivalente, para los route handlers. */
export function estadoHttp(error: ErrorDeAutorizacion): 401 | 403 | 404 {
  return error.motivo === "NO_AUTENTICADO" ? 401 : error.motivo === "SIN_PERMISO" ? 403 : 404;
}

/** Resultado estándar de una server action con formulario. */
export type EstadoFormulario<Campos extends string = string> = {
  ok?: boolean;
  mensaje?: string;
  id?: string; // registro creado o modificado
  errores?: Partial<Record<Campos, string[]>>;
};
