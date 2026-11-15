"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import type { EstadoFormulario } from "@/lib/errores";
import { aFormData } from "@/lib/validacion";

/**
 * Conecta un formulario (ya validado en el cliente con Zod) a una server
 * action: envía los valores como FormData, muestra avisos y ejecuta
 * `alExito` cuando el servidor confirma. El servidor vuelve a validar todo.
 */
export function useAccionFormulario(
  accion: (previo: EstadoFormulario, fd: FormData) => Promise<EstadoFormulario>,
  alExito?: (estado: EstadoFormulario) => void,
) {
  const [estado, ejecutar, pendiente] = useActionState(accion, {});
  const alExitoRef = useRef(alExito);

  useEffect(() => {
    alExitoRef.current = alExito;
  });

  useEffect(() => {
    if (estado.ok) {
      if (estado.mensaje) toast.success(estado.mensaje);
      alExitoRef.current?.(estado);
    } else if (estado.mensaje && !estado.errores) {
      toast.error(estado.mensaje);
    }
  }, [estado]);

  const enviar = (valores: Record<string, unknown>) => startTransition(() => ejecutar(aFormData(valores)));

  /** Error de un campo: primero el del cliente, si no el que devolvió el servidor. */
  const errorServidor = (campo: string) => estado.errores?.[campo]?.[0];

  return { estado, enviar, pendiente, errorServidor };
}
