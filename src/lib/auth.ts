import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";

import { hashearContrasena, verificarContrasena } from "@/lib/contrasena";
import { prisma } from "@/lib/db";

/** Prefijo de las cookies de sesión (también lo usa el proxy). */
export const PREFIJO_COOKIES = "sj";

/** Duración máxima de una sesión: una jornada laboral. */
const DURACION_SESION_SEGUNDOS = 60 * 60 * 8;

/** Mensaje interno con el que se rechaza la sesión de un usuario desactivado. */
export const ERROR_USUARIO_INACTIVO = "USUARIO_INACTIVO";

/**
 * Better Auth se usa SOLO dentro del servidor (server actions y DAL).
 * No se expone ninguna ruta HTTP /api/auth: el inicio de sesión pasa por una
 * server action que valida con Zod y aplica el límite de intentos.
 */
export const auth = betterAuth({
  appName: "Sistema Jurídico García Ruiz",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  database: prismaAdapter(prisma, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // solo el Administrador crea usuarios
    minPasswordLength: 8,
    maxPasswordLength: 72, // límite real de bcrypt (ver features/usuarios/esquemas.ts)
    password: { hash: hashearContrasena, verify: verificarContrasena }, // bcrypt
  },

  // Mapeo a los modelos en español de prisma/schema.prisma
  user: {
    modelName: "usuario",
    fields: { name: "nombre" },
    additionalFields: {
      rol: { type: "string", required: false, input: false },
      activo: { type: "boolean", required: false, input: false },
    },
  },
  session: {
    modelName: "sesion",
    fields: { userId: "usuarioId" },
    expiresIn: DURACION_SESION_SEGUNDOS,
    disableSessionRefresh: true, // vencimiento absoluto: 8 h desde el login
    cookieCache: { enabled: false }, // cada petición consulta la BD: desactivar a alguien es inmediato
  },
  account: { modelName: "cuenta", fields: { userId: "usuarioId" } },
  verification: { modelName: "verificacion" },

  advanced: {
    cookiePrefix: PREFIJO_COOKIES,
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", path: "/" },
    database: { generateId: false }, // los ids los genera Prisma (cuid)
  },

  databaseHooks: {
    session: {
      create: {
        // Defensa en profundidad: ningún usuario desactivado obtiene sesión.
        before: async (sesion) => {
          const usuario = await prisma.usuario.findUnique({
            where: { id: sesion.userId },
            select: { activo: true },
          });
          if (!usuario?.activo) {
            throw new APIError("FORBIDDEN", { message: ERROR_USUARIO_INACTIVO });
          }
          return { data: sesion };
        },
      },
    },
  },

  plugins: [nextCookies()], // permite que las server actions escriban la cookie
});
