"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth, ERROR_USUARIO_INACTIVO } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";

import { destinoSeguro, esquemaInicioSesion } from "./esquemas";
import { obtenerIpCliente } from "@/lib/red";

import {
  registrarAccesoExitoso,
  registrarFalloDeCuenta,
  registrarIntentoDesdeIp,
  reservarIntentoDeCuenta,
} from "./limite-intentos";

const CREDENCIALES_INVALIDAS = "Correo o contraseña incorrectos.";

/**
 * Inicio de sesión. Orden de controles:
 *  1. Validación Zod de la entrada.
 *  2. Límite de intentos por IP.
 *  3. Bloqueo temporal de la cuenta (el intento se reserva de forma atómica).
 *  4. Verificación de contraseña (bcrypt) y creación de sesión por Better Auth,
 *     que rechaza usuarios desactivados.
 * Los mensajes no revelan si un correo existe o no.
 */
export async function iniciarSesion(
  _estadoAnterior: EstadoFormulario<"email" | "password">,
  formData: FormData,
): Promise<EstadoFormulario<"email" | "password">> {
  const datos = esquemaInicioSesion.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!datos.success) {
    return { errores: z.flattenError(datos.error).fieldErrors };
  }
  const { email, password } = datos.data;
  const cabeceras = await headers();

  const limiteIp = await registrarIntentoDesdeIp(obtenerIpCliente(cabeceras));
  if (!limiteIp.permitido) {
    return { mensaje: `Demasiados intentos desde tu red. Intenta de nuevo en ${limiteIp.minutosRestantes} min.` };
  }

  const usuario = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });

  if (usuario) {
    const bloqueo = await reservarIntentoDeCuenta(usuario.id);
    if (!bloqueo.permitido) {
      return {
        mensaje: `Por seguridad, el acceso a esta cuenta está pausado. Intenta de nuevo en ${bloqueo.minutosRestantes} min.`,
      };
    }
  }

  try {
    await auth.api.signInEmail({ body: { email, password }, headers: cabeceras });
  } catch (error) {
    if (error instanceof APIError && error.message === ERROR_USUARIO_INACTIVO) {
      // La contraseña era correcta: se puede informar sin filtrar nada nuevo.
      return { mensaje: "Tu cuenta está desactivada. Comunícate con el administrador del estudio." };
    }
    if (error instanceof APIError && usuario) {
      await registrarFalloDeCuenta(usuario.id);
    }
    if (error instanceof APIError) {
      return { mensaje: CREDENCIALES_INVALIDAS };
    }
    throw error;
  }

  if (usuario) await registrarAccesoExitoso(usuario.id);
  redirect(destinoSeguro(formData.get("callbackUrl")));
}

/** Cierra la sesión actual (la elimina de la base de datos y borra la cookie). */
export async function cerrarSesion(): Promise<void> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Si la sesión ya había vencido no hay nada que cerrar.
    if (!(error instanceof APIError)) throw error;
  }
  redirect("/login");
}
