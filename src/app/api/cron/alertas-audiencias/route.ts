import { timingSafeEqual } from "node:crypto";

import { procesarAlertasDeAudiencias } from "@/features/audiencias/alertas";

/**
 * Ejecución programada de las alertas (una vez al día, 07:00 de Lima).
 * No usa sesión: se protege con CRON_SECRET en la cabecera
 *   Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron la envía automáticamente; en Windows puede usarse el
 * Programador de tareas con curl — ver README).
 */
export const dynamic = "force-dynamic";

function autorizado(solicitud: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || secreto.length < 32) return false; // sin secreto robusto, el endpoint queda cerrado
  const recibido = Buffer.from(solicitud.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${secreto}`);
  // Comparación en tiempo constante (no revela cuántos caracteres coinciden).
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

export async function GET(solicitud: Request) {
  if (!autorizado(solicitud)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const resultado = await procesarAlertasDeAudiencias();
  return Response.json({
    simulado: resultado.simulado,
    enviadas: resultado.enviadas,
    fallidas: resultado.fallidas,
    revisadas: resultado.detalle.length,
  });
}
