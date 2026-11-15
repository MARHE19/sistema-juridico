import { z } from "zod";

/** Validación del inicio de sesión: se usa en el formulario y en la server action. */
export const esquemaInicioSesion = z.object({
  email: z
    .string({ error: "Ingresa tu correo." })
    .trim()
    .toLowerCase()
    .min(1, { error: "Ingresa tu correo." })
    .pipe(z.email({ error: "Ingresa un correo válido." })),
  password: z
    .string({ error: "Ingresa tu contraseña." })
    .min(1, { error: "Ingresa tu contraseña." })
    .max(128, { error: "La contraseña es demasiado larga." }),
});

export type DatosInicioSesion = z.infer<typeof esquemaInicioSesion>;

const ORIGEN_INTERNO = "http://interno.invalid";

/**
 * Solo se aceptan rutas internas como destino tras el login (evita
 * redirecciones abiertas del tipo ?callbackUrl=https://sitio-malicioso.com).
 *
 * Se interpreta con el mismo analizador de URL que usa el navegador, así que
 * también se rechazan variantes como "//sitio.com", "/\sitio.com" o
 * "/<tab>/sitio.com" (el navegador elimina tabulaciones y saltos de línea).
 */
export function destinoSeguro(valor: unknown): string {
  if (typeof valor !== "string" || !valor.startsWith("/") || valor.length > 512) return "/dashboard";
  let url: URL;
  try {
    url = new URL(valor, ORIGEN_INTERNO);
  } catch {
    return "/dashboard";
  }
  if (url.origin !== ORIGEN_INTERNO || url.pathname === "/login") return "/dashboard";
  return `${url.pathname}${url.search}${url.hash}`;
}
