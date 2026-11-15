import { z } from "zod";

import { EstadoTarea, PrioridadTarea } from "@/generated/prisma/enums";
import { fechaRequerida, idRegistro, textoOpcional, textoRequerido } from "@/lib/validacion";

export const esquemaTarea = z.object({
  titulo: textoRequerido(3, 200, "El título"),
  descripcion: textoOpcional(2000),
  fechaLimite: fechaRequerida("Ingresa la fecha límite."),
  prioridad: z.enum(PrioridadTarea, { error: "Selecciona la prioridad." }),
  estado: z.enum(EstadoTarea, { error: "Selecciona el estado." }),
  asignadoAId: idRegistro("Selecciona a quién se asigna."),
  expedienteId: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(idRegistro("Expediente no válido.").optional()),
});

export const esquemaEstadoTarea = z.enum(EstadoTarea, { error: "Estado no válido." });

export type EntradaTarea = z.input<typeof esquemaTarea>;
