import { z } from "zod";

import { CategoriaDocumento } from "@/generated/prisma/enums";
import { idRegistro, textoOpcional, textoRequerido } from "@/lib/validacion";

/** Metadatos de la subida (el archivo se valida aparte, en tipos-archivo.ts). */
export const esquemaSubida = z.object({
  expedienteId: idRegistro("Selecciona el expediente."),
  categoria: z.enum(CategoriaDocumento, { error: "Selecciona la categoría." }),
  descripcion: textoOpcional(300),
});

export const esquemaEdicionDocumento = z.object({
  nombre: textoRequerido(1, 150, "El nombre"),
  categoria: z.enum(CategoriaDocumento, { error: "Selecciona la categoría." }),
  descripcion: textoOpcional(300),
});

export type EntradaSubida = z.input<typeof esquemaSubida>;
export type EntradaEdicionDocumento = z.input<typeof esquemaEdicionDocumento>;
