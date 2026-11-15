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

const noBloqueada = (ahora: Date) => ({ OR: [{ bloqueadoHasta: null }, { bloqueadoHasta: { lte: ahora } }] });

/**
 * Reserva un intento para la cuenta ANTES de verificar la contraseña.
 *
 * Es una sola actualización condicional (atómica): aunque lleguen muchas
 * peticiones en paralelo, solo pasan las que caben en el máximo. Contar el
 * intento después de verificar permitiría que una ráfaga simultánea probara
 * decenas de contraseñas antes de que el bloqueo se activara.
 */
export async function reservarIntentoDeCuenta(usuarioId: string): Promise<ResultadoLimite> {
  const ahora = new Date();
  const { count } = await prisma.usuario.updateMany({
    where: { id: usuarioId, intentosFallidos: { lt: LIMITE_CUENTA.maximoFallos }, ...noBloqueada(ahora) },
    data: { intentosFallidos: { increment: 1 } },
  });
  if (count === 1) return { permitido: true };

  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { bloqueadoHasta: true } });
  if (usuario?.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
    return { permitido: false, minutosRestantes: minutosHasta(usuario.bloqueadoHasta.getTime()) };
  }
  // Cupo agotado por intentos simultáneos todavía en curso: se bloquea ya.
  const hasta = new Date(ahora.getTime() + LIMITE_CUENTA.bloqueoMs);
  await prisma.usuario.updateMany({ where: { id: usuarioId, ...noBloqueada(ahora) }, data: { intentosFallidos: 0, bloqueadoHasta: hasta } });
  return { permitido: false, minutosRestantes: minutosHasta(hasta.getTime()) };
}

/** Tras una contraseña incorrecta: si se agotó el cupo, bloquea la cuenta y reinicia el contador. */
export async function registrarFalloDeCuenta(usuarioId: string): Promise<void> {
  await prisma.usuario.updateMany({
    where: { id: usuarioId, intentosFallidos: { gte: LIMITE_CUENTA.maximoFallos } },
    data: { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + LIMITE_CUENTA.bloqueoMs) },
  });
}

/** Tras un inicio de sesión correcto: limpia fallos y registra el acceso. */
export async function registrarAccesoExitoso(usuarioId: string): Promise<void> {
  await prisma.usuario.update({
    where: { id: usuarioId },
    data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() },
  });
}
