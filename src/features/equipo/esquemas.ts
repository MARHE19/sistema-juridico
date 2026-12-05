import { z } from "zod";

import { NivelAcceso } from "@/generated/prisma/enums";
import { hoyEnLima } from "@/lib/formato";
import { fechaOpcional, idRegistro } from "@/lib/validacion";

/**
 * Acceso compartido a un expediente (pestaña «Equipo»). Se valida igual en el
 * navegador y en el servidor.
 */
const camposAcceso = {
  nivel: z.enum(NivelAcceso, { error: "Elige el nivel de acceso." }),
  verPagos: z.enum(["si", "no"], { error: "Indica si puede ver los pagos." }).transform((v) => v === "si"),
  venceEl: fechaOpcional().refine((v) => v === undefined || v >= hoyEnLima(), {
    error: "El vencimiento no puede estar en el pasado.",
  }),
};

export const esquemaNuevoAcceso = z.object({ usuarioId: idRegistro("Elige a la persona."), ...camposAcceso });
export const esquemaEdicionAcceso = z.object(camposAcceso);

export type EntradaNuevoAcceso = z.input<typeof esquemaNuevoAcceso>;
