import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envío de correos por SMTP (p. ej. Gmail con contraseña de aplicación).
 * Si SMTP no está configurado, funciona en MODO SIMULACIÓN: registra en la
 * consola lo que enviaría y devuelve `simulado: true`, sin marcar nada como
 * enviado. Las credenciales solo se leen de variables de entorno.
 */

export type Correo = { para: string; cc?: string[]; asunto: string; texto: string; html: string };

export function correoConfigurado(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SMTP_FROM);
}

let transporte: Transporter | null = null;

function obtenerTransporte(): Transporter {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT || 465);
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: puerto,
      secure: puerto === 465, // 465 = TLS directo; 587 = STARTTLS
      requireTLS: puerto !== 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
  }
  return transporte;
}

export async function enviarCorreo(correo: Correo): Promise<{ simulado: boolean }> {
  if (!correoConfigurado()) {
    console.info(`[correo:simulado] Para: ${correo.para}${correo.cc?.length ? ` · CC: ${correo.cc.join(", ")}` : ""} · ${correo.asunto}`);
    return { simulado: true };
  }
  await obtenerTransporte().sendMail({
    from: process.env.SMTP_FROM,
    to: correo.para,
    cc: correo.cc?.length ? correo.cc : undefined,
    subject: correo.asunto,
    text: correo.texto,
    html: correo.html,
  });
  return { simulado: false };
}

/** Escapa texto para insertarlo en el HTML del correo. */
export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
