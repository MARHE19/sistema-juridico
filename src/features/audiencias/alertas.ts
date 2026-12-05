import "server-only";

import { correoConfigurado, enviarCorreo, escaparHtml } from "@/lib/correo";
import { prisma } from "@/lib/db";
import { fechaHora, fechaHoraDesdeInputs, hoyEnLima } from "@/lib/formato";

/**
 * Recordatorio por correo al abogado responsable (con copia a los
 * administradores) de cada audiencia programada que ocurre dentro de los
 * próximos N días (N = Configuración → días de anticipación; por defecto 2).
 *
 * Es idempotente y seguro ante ejecuciones simultáneas: antes de enviar,
 * "reclama" cada audiencia con un UPDATE condicional (alertaEnviadaAt IS NULL);
 * si el envío falla, libera el reclamo para reintentar en la siguiente corrida.
 */

export type ResultadoAlertas = {
  simulado: boolean;
  enviadas: number;
  fallidas: number;
  detalle: { audiencia: string; expediente: string; para: string; fecha: string; estado: "enviada" | "simulada" | "fallida" }[];
};

/** Fin del día (Lima) dentro de `dias` días: una audiencia del día D se avisa desde D − N. */
function limiteDeAviso(dias: number): Date {
  const [a, m, d] = hoyEnLima().split("-").map(Number) as [number, number, number];
  const destino = new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
  return fechaHoraDesdeInputs(destino, "23:59");
}

/** Sin filtro (cron y Admin): todas. Con responsableId: solo los expedientes de ese abogado. */
export async function procesarAlertasDeAudiencias(filtro?: { responsableId: string }): Promise<ResultadoAlertas> {
  const config = await prisma.configuracionEstudio.findUnique({ where: { id: 1 }, select: { diasAnticipacionAlerta: true, nombre: true } });
  const dias = config?.diasAnticipacionAlerta ?? 2;
  const ahora = new Date();
  const simulado = !correoConfigurado();

  const [candidatas, administradores] = await Promise.all([
    prisma.audiencia.findMany({
      where: {
        deletedAt: null,
        estado: "PROGRAMADA",
        alertaEnviadaAt: null,
        fechaHora: { gte: ahora, lte: limiteDeAviso(dias) },
        expediente: { deletedAt: null, ...(filtro && { abogadoResponsableId: filtro.responsableId }) },
      },
      orderBy: { fechaHora: "asc" },
      include: {
        expediente: {
          select: {
            codigo: true,
            cliente: { select: { nombre: true } },
            juzgado: { select: { nombre: true } },
            abogadoResponsable: { select: { nombre: true, email: true, activo: true } },
          },
        },
      },
    }),
    prisma.usuario.findMany({ where: { rol: "ADMIN", activo: true }, select: { email: true } }),
  ]);

  const resultado: ResultadoAlertas = { simulado, enviadas: 0, fallidas: 0, detalle: [] };

  for (const a of candidatas) {
    const { expediente: e } = a;
    const para = e.abogadoResponsable.email;
    const cc = administradores.map((x) => x.email).filter((x) => x !== para);
    const cuando = fechaHora(a.fechaHora);
    const fila = { audiencia: a.tipo, expediente: e.codigo, para, fecha: cuando };

    // En simulación no se marca nada: así, al configurar SMTP, se envían de verdad.
    if (!simulado) {
      const reclamo = await prisma.audiencia.updateMany({ where: { id: a.id, alertaEnviadaAt: null }, data: { alertaEnviadaAt: ahora } });
      if (reclamo.count === 0) continue; // otra ejecución ya la tomó
    }

    const asunto = `Recordatorio: ${a.tipo} · ${cuando} · Exp. ${e.codigo}`;
    const lineas = [
      `Hola, ${e.abogadoResponsable.nombre}:`,
      "",
      `Tienes una audiencia programada:`,
      `• ${a.tipo}`,
      `• Fecha y hora: ${cuando} (hora de Lima)`,
      `• Expediente: ${e.codigo} · Cliente: ${e.cliente.nombre}`,
      `• Juzgado: ${e.juzgado.nombre}`,
      `• Lugar: ${a.lugar}`,
      "",
      `${config?.nombre ?? "Estudio Jurídico"} · Mensaje automático del sistema de gestión de expedientes.`,
    ];
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#172033">${lineas
      .map((l) => (l ? `<p style="margin:0 0 6px">${escaparHtml(l)}</p>` : "<br>"))
      .join("")}</div>`;

    try {
      const { simulado: fueSimulado } = await enviarCorreo({ para, cc, asunto, texto: lineas.join("\n"), html });
      resultado.detalle.push({ ...fila, estado: fueSimulado ? "simulada" : "enviada" });
      if (!fueSimulado) resultado.enviadas++;
    } catch (error) {
      console.error(`[alertas] No se pudo enviar el recordatorio de la audiencia ${a.id}`, error);
      await prisma.audiencia.update({ where: { id: a.id }, data: { alertaEnviadaAt: null } });
      resultado.fallidas++;
      resultado.detalle.push({ ...fila, estado: "fallida" });
    }
  }
  return resultado;
}
