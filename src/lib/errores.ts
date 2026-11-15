/**
 * Error de autorización lanzado por la capa de acceso a datos cuando el
 * usuario no tiene sesión o no tiene el permiso requerido.
 * Las server actions lo convierten en un mensaje amigable para la interfaz.
 */
export class ErrorDeAutorizacion extends Error {
  constructor(public readonly motivo: "NO_AUTENTICADO" | "SIN_PERMISO") {
    super(
      motivo === "NO_AUTENTICADO"
        ? "Tu sesión expiró. Vuelve a iniciar sesión."
        : "No tienes permiso para realizar esta acción.",
    );
    this.name = "ErrorDeAutorizacion";
  }
}

/** Resultado estándar de una server action con formulario. */
export type EstadoFormulario<Campos extends string = string> = {
  ok?: boolean;
  mensaje?: string;
  id?: string; // registro creado o modificado
  errores?: Partial<Record<Campos, string[]>>;
};
