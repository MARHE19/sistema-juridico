import { z } from "zod";

import { ConceptoPago, MetodoPago } from "@/generated/prisma/enums";
import { hoyEnLima } from "@/lib/formato";
import { fechaRequerida, idRegistro, montoSoles, textoOpcional } from "@/lib/validacion";

export const esquemaPago = z
  .object({
    clienteId: idRegistro("Selecciona el cliente."),
    expedienteId: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(idRegistro("Expediente no válido.").optional()),
    monto: montoSoles().refine((v) => Number(v) > 0, { error: "El monto debe ser mayor que cero." }),
    fecha: fechaRequerida("Ingresa la fecha del pago.").refine((f) => f <= hoyEnLima(), { error: "No puede ser una fecha futura." }),
    metodo: z.enum(MetodoPago, { error: "Selecciona el método." }),
    concepto: z.enum(ConceptoPago, { error: "Selecciona el concepto." }),
    numeroOperacion: textoOpcional(40),
    observaciones: textoOpcional(500),
  })
  .superRefine((d, ctx) => {
    // Trazabilidad: todo pago que no sea en efectivo debe tener su n.° de operación.
    if (d.metodo !== "EFECTIVO" && !d.numeroOperacion) {
      ctx.addIssue({ code: "custom", path: ["numeroOperacion"], message: "Indica el número de operación." });
    }
  });

export type EntradaPago = z.input<typeof esquemaPago>;
