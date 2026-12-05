import { z } from "zod";

import { NivelAcceso } from "@/generated/prisma/enums";
import { hoyEnLima } from "@/lib/formato";
import { fechaOpcional, idRegistro } from "@/lib/validacion";

/**
 * Acceso compartido a un expediente (pestaña «Equipo»).
 *
 * «Ver pagos» es el único campo booleano y por eso tiene DOS esquemas:
 *  - Cliente: un booleano de verdad (el Select muestra «Sí»/«No» y guarda true/false).
 *  - Servidor: el FormData siempre llega como TEXTO ("true"/"false"). Se valida
 *    con z.stringbool, que acepta solo esos valores (y "si"/"no") y rechaza el
 *    resto. No se usa z.coerce.boolean(): convertiría "false" en true.
 *
 * Error que lo motivó (bitácora §6.6): con un esquema único `z.enum(["si","no"])
 * .transform(...)`, zodResolver entregaba el valor YA transformado (true/false)
 * al enviar, el FormData llevaba "true"/"false" y el servidor lo rechazaba siempre.
 */
const camposComunes = {
  nivel: z.enum(NivelAcceso, { error: "Elige el nivel de acceso." }),
  venceEl: fechaOpcional().refine((v) => v === undefined || v >= hoyEnLima(), {
    error: "El vencimiento no puede estar en el pasado.",
  }),
};
const persona = { usuarioId: idRegistro("Elige a la persona.") };
const MENSAJE_PAGOS = "Indica si puede ver los pagos.";

// ── Navegador (react-hook-form) ──────────────────────────────────────────────
const verPagosCliente = z.boolean({ error: MENSAJE_PAGOS });
export const esquemaNuevoAccesoCliente = z.object({ ...persona, ...camposComunes, verPagos: verPagosCliente });
export const esquemaEdicionAccesoCliente = z.object({ ...camposComunes, verPagos: verPagosCliente });

// ── Servidor (server actions, FormData = texto) ──────────────────────────────
const verPagosServidor = z.stringbool({ truthy: ["true", "si"], falsy: ["false", "no"], error: MENSAJE_PAGOS });
export const esquemaNuevoAcceso = z.object({ ...persona, ...camposComunes, verPagos: verPagosServidor });
export const esquemaEdicionAcceso = z.object({ ...camposComunes, verPagos: verPagosServidor });
