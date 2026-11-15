import { z } from "zod";

import { TipoDocumentoIdentidad } from "@/generated/prisma/enums";
import { correoOpcional, errorDocumentoIdentidad, telefonoOpcional, textoOpcional, textoRequerido } from "@/lib/validacion";

export const esquemaCliente = z
  .object({
    tipoDocumento: z.enum(TipoDocumentoIdentidad, { error: "Selecciona el tipo de documento." }),
    numeroDocumento: z
      .string({ error: "Ingresa el número de documento." })
      .trim()
      .toUpperCase()
      .min(1, { error: "Ingresa el número de documento." }),
    nombre: textoRequerido(3, 200, "El nombre o razón social"),
    telefono: telefonoOpcional,
    email: correoOpcional,
    direccion: textoOpcional(250),
    notas: textoOpcional(1000),
  })
  .superRefine((d, ctx) => {
    const error = errorDocumentoIdentidad(d.tipoDocumento, d.numeroDocumento);
    if (error) ctx.addIssue({ code: "custom", path: ["numeroDocumento"], message: error });
  });

export type EntradaCliente = z.input<typeof esquemaCliente>;
