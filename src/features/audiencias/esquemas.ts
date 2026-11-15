import { z } from "zod";

import { EstadoAudiencia, ModalidadAudiencia } from "@/generated/prisma/enums";
import { hoyEnLima } from "@/lib/formato";
import { fechaRequerida, idRegistro, textoOpcional, textoRequerido } from "@/lib/validacion";

export const esquemaAudiencia = z
  .object({
    expedienteId: idRegistro("Selecciona el expediente."),
    tipo: textoRequerido(3, 120, "El tipo de audiencia"),
    fecha: fechaRequerida("Ingresa la fecha."),
    hora: z.string({ error: "Ingresa la hora." }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Hora no válida (HH:MM)." }),
    modalidad: z.enum(ModalidadAudiencia, { error: "Selecciona la modalidad." }),
    lugar: textoRequerido(3, 300, "El lugar o enlace"),
    estado: z.enum(EstadoAudiencia, { error: "Selecciona el estado." }),
    resultado: textoOpcional(1000),
  })
  .superRefine((d, ctx) => {
    if (d.estado === "PROGRAMADA" && d.fecha < hoyEnLima()) {
      ctx.addIssue({ code: "custom", path: ["fecha"], message: "Una audiencia programada no puede estar en el pasado. Cambia su estado." });
    }
    if (d.estado === "REALIZADA" && d.fecha > hoyEnLima()) {
      ctx.addIssue({ code: "custom", path: ["estado"], message: "No puede estar realizada si aún no llega la fecha." });
    }
    if (d.modalidad === "VIRTUAL" && /^https?:\/\//i.test(d.lugar) && !/^https:\/\/[^\s]+$/i.test(d.lugar)) {
      ctx.addIssue({ code: "custom", path: ["lugar"], message: "El enlace debe empezar con https://" });
    }
  });

export type EntradaAudiencia = z.input<typeof esquemaAudiencia>;
