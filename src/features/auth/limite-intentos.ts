import "server-only";

import { prisma } from "@/lib/db";

/**
 * Límite de intentos de inicio de sesión en dos capas:
 *  1. Por IP: frena a quien prueba muchas cuentas desde un mismo origen.
 *  2. Por cuenta: frena a quien prueba muchas contraseñas contra una cuenta,
 *     aunque cambie de IP.
 * Ambos se guardan en PostgreSQL, por lo que sobreviven a reinicios del
 * servidor y funcionan con varias instancias.
 */
export const LIMITE_IP = { maximo: 20, ventanaMs: 15 * 60 * 1000 };
export const LIMITE_CUENTA = { maximoFallos: 5, bloqueoMs: 15 * 60 * 1000 };

export type ResultadoLimite = { permitido: true } | { permitido: false; minutosRestantes: number };

const minutosHasta = (instante: number) => Math.max(1, Math.ceil((instante - Date.now()) / 60_000));

/** Cuenta un intento desde la IP. Operación atómica (un solo UPSERT). */
export async function registrarIntentoDesdeIp(ip: string): Promise<ResultadoLimite> {
  const ahora = BigInt(Date.now());
  const inicioVentana = ahora - BigInt(LIMITE_IP.ventanaMs);
  const clave = `login:ip:${ip}`;

  const [fila] = await prisma.$queryRaw<{ count: number; lastRequest: bigint }[]>`
    INSERT INTO limites_solicitud (id, key, count, "lastRequest")
    VALUES (gen_random_uuid()::text, ${clave}, 1, ${ahora})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN limites_solicitud."lastRequest" < ${inicioVentana}
                   THEN 1 ELSE limites_solicitud.count + 1 END,
      "lastRequest" = CASE WHEN limites_solicitud."lastRequest" < ${inicioVentana}
                   THEN ${ahora} ELSE limites_solicitud."lastRequest" END
    RETURNING count, "lastRequest"`;

  if (fila && fila.count > LIMITE_IP.maximo) {
    return { permitido: false, minutosRestantes: minutosHasta(Number(fila.lastRequest) + LIMITE_IP.ventanaMs) };
  }
  return { permitido: true };
}

/** ¿La cuenta está bloqueada temporalmente? */
export function verificarBloqueoCuenta(bloqueadoHasta: Date | null): ResultadoLimite {
  if (bloqueadoHasta && bloqueadoHasta.getTime() > Date.now()) {
    return { permitido: false, minutosRestantes: minutosHasta(bloqueadoHasta.getTime()) };
  }
  return { permitido: true };
}

/** Suma un fallo; al llegar al máximo, bloquea la cuenta y reinicia el contador. */
export async function registrarFalloDeCuenta(usuarioId: string): Promise<void> {
  const { intentosFallidos } = await prisma.usuario.update({
    where: { id: usuarioId },
    data: { intentosFallidos: { increment: 1 } },
    select: { intentosFallidos: true },
  });
  if (intentosFallidos >= LIMITE_CUENTA.maximoFallos) {
    await prisma.usuario.update({
      where: { id: usuarioId },
      data: { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + LIMITE_CUENTA.bloqueoMs) },
    });
  }
}

/** Tras un inicio de sesión correcto: limpia fallos y registra el acceso. */
export async function registrarAccesoExitoso(usuarioId: string): Promise<void> {
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() },
  });
}

/**
 * IP del cliente. Detrás de un proxy inverso (Vercel, Nginx) la primera IP de
 * x-forwarded-for la fija el proxy; en desarrollo puede no existir.
 */
export function obtenerIpCliente(cabeceras: Headers): string {
  const reenviada = cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || cabeceras.get("x-real-ip")?.trim() || "desconocida";
}
