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

/**
 * Solo se aceptan rutas internas como destino tras el login (evita
 * redirecciones abiertas del tipo ?callbackUrl=https://sitio-malicioso.com).
 */
export function destinoSeguro(valor: unknown): string {
  if (typeof valor !== "string") return "/dashboard";
  const esRutaInterna = valor.startsWith("/") && !valor.startsWith("//") && !valor.startsWith("/\\");
  return esRutaInterna && valor !== "/login" ? valor : "/dashboard";
}
