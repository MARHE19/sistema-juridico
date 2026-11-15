import { z } from "zod";

import { Especialidad } from "@/generated/prisma/enums";
import { correoOpcional, telefonoOpcional, textoOpcional, textoRequerido } from "@/lib/validacion";

const enteroEntre = (min: number, max: number, nombre: string) =>
  z
    .string({ error: `Ingresa ${nombre}.` })
    .trim()
    .regex(/^\d+$/, { error: "Número entero." })
    .transform(Number)
    .refine((n) => n >= min && n <= max, { error: `Entre ${min} y ${max}.` });

export const esquemaEstudio = z.object({
  nombre: textoRequerido(3, 150, "El nombre del estudio"),
  ruc: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || /^(10|20)\d{9}$/.test(v), { error: "RUC de 11 dígitos (10… o 20…)." }),
  direccion: textoOpcional(250),
  telefono: telefonoOpcional,
  email: correoOpcional,
  tamanoMaxArchivoMb: enteroEntre(1, 20, "el tamaño máximo"),
  diasAnticipacionAlerta: enteroEntre(1, 7, "los días de anticipación"),
});

const especialidadOpcional = z
  .union([z.enum(Especialidad), z.literal("")])
  .optional()
  .transform((v) => (v ? v : undefined));

export const esquemaJuzgado = z.object({
  nombre: textoRequerido(5, 150, "El nombre del juzgado"),
  distritoJudicial: textoRequerido(3, 80, "El distrito judicial"),
  especialidad: especialidadOpcional,
  direccion: textoOpcional(250),
});

export const esquemaEtapa = z.object({
  nombre: textoRequerido(3, 80, "El nombre de la etapa"),
  descripcion: textoOpcional(300),
  orden: enteroEntre(1, 50, "el orden"),
  especialidad: especialidadOpcional,
});

export type EntradaEstudio = z.input<typeof esquemaEstudio>;
export type EntradaJuzgado = z.input<typeof esquemaJuzgado>;
export type EntradaEtapa = z.input<typeof esquemaEtapa>;
