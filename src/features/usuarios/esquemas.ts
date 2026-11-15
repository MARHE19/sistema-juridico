import { z } from "zod";

import { Rol } from "@/generated/prisma/enums";
import { textoRequerido } from "@/lib/validacion";

/** Política de contraseñas: 10 a 128 caracteres, con al menos una letra y un número. */
export const contrasenaSegura = z
  .string({ error: "Ingresa una contraseña." })
  .min(10, { error: "Mínimo 10 caracteres." })
  .max(128, { error: "Máximo 128 caracteres." })
  .regex(/[A-Za-zÁÉÍÓÚáéíóúÑñ]/, { error: "Incluye al menos una letra." })
  .regex(/\d/, { error: "Incluye al menos un número." });

const confirmar = <T extends { contrasena: string; confirmacion: string }>(d: T, ctx: z.RefinementCtx) => {
  if (d.contrasena !== d.confirmacion) ctx.addIssue({ code: "custom", path: ["confirmacion"], message: "Las contraseñas no coinciden." });
};

const correo = z.string({ error: "Ingresa el correo." }).trim().toLowerCase().max(120).pipe(z.email({ error: "Correo no válido." }));

export const esquemaEditarUsuario = z.object({
  nombre: textoRequerido(3, 120, "El nombre"),
  email: correo,
  rol: z.enum(Rol, { error: "Selecciona el rol." }),
});

export const esquemaCrearUsuario = esquemaEditarUsuario
  .extend({ contrasena: contrasenaSegura, confirmacion: z.string() })
  .superRefine(confirmar);

export const esquemaRestablecer = z.object({ contrasena: contrasenaSegura, confirmacion: z.string() }).superRefine(confirmar);

export const esquemaCambiarMiContrasena = z
  .object({ actual: z.string().min(1, { error: "Ingresa tu contraseña actual." }), contrasena: contrasenaSegura, confirmacion: z.string() })
  .superRefine(confirmar)
  .refine((d) => d.actual !== d.contrasena, { path: ["contrasena"], error: "Debe ser distinta de la actual." });

export type EntradaCrearUsuario = z.input<typeof esquemaCrearUsuario>;
export type EntradaEditarUsuario = z.input<typeof esquemaEditarUsuario>;
export type EntradaRestablecer = z.input<typeof esquemaRestablecer>;
export type EntradaCambiarMiContrasena = z.input<typeof esquemaCambiarMiContrasena>;
