import { z } from "zod";

import {
  Especialidad,
  EstadoExpediente,
  TipoDocumentoIdentidad,
  TipoParte,
  TipoResolucion,
} from "@/generated/prisma/enums";
import {
  fechaOpcional,
  fechaRequerida,
  idRegistro,
  montoSoles,
  textoOpcional,
  textoRequerido,
} from "@/lib/validacion";

import { CODIGO_EXPEDIENTE_REGEX, construirCodigoExpediente } from "./codigo";

/** Esquemas Zod del módulo: los usa el formulario (cliente) y la server action (servidor). */

const ANIO_MAXIMO = new Date().getFullYear() + 1;

const camposExpediente = {
  numero: z
    .string({ error: "Ingresa el número." })
    .trim()
    .regex(/^\d{1,6}$/, { error: "De 1 a 6 dígitos (ej. 2234 o 0871)." }),
  incidente: z
    .string()
    .trim()
    .regex(/^\d{0,2}$/, { error: "Hasta 2 dígitos." })
    .optional()
    .transform((v) => (v ? v : undefined)),
  anio: z
    .string({ error: "Ingresa el año." })
    .trim()
    .regex(/^\d{4}$/, { error: "Año de 4 dígitos." })
    .transform(Number)
    .refine((a) => a >= 1990 && a <= ANIO_MAXIMO, { error: `Entre 1990 y ${ANIO_MAXIMO}.` }),
  especialidad: z.enum(Especialidad, { error: "Selecciona la especialidad." }),
  materia: textoRequerido(3, 200, "La materia"),
  sumilla: textoOpcional(500),
  clienteId: idRegistro("Selecciona el cliente."),
  juzgadoId: idRegistro("Selecciona el juzgado."),
  abogadoId: idRegistro("Selecciona el abogado responsable."),
  etapaId: idRegistro("Selecciona la etapa procesal."),
  estado: z.enum(EstadoExpediente, { error: "Selecciona el estado." }),
  honorariosPactados: montoSoles(),
  fechaInicio: fechaRequerida("Ingresa la fecha de inicio."),
  fechaConclusion: fechaOpcional(),
  observaciones: textoOpcional(2000),
};

/** Reglas que involucran varios campos (se aplican al crear y al editar). */
function reglasCruzadas(
  datos: { numero: string; incidente?: string; anio: number; especialidad: Especialidad; fechaInicio: string; fechaConclusion?: string; estado: EstadoExpediente },
  ctx: z.RefinementCtx,
) {
  if (!CODIGO_EXPEDIENTE_REGEX.test(construirCodigoExpediente(datos))) {
    ctx.addIssue({ code: "custom", path: ["numero"], message: "El número de expediente no tiene el formato correcto." });
  }
  if (datos.fechaConclusion && datos.fechaConclusion < datos.fechaInicio) {
    ctx.addIssue({ code: "custom", path: ["fechaConclusion"], message: "No puede ser anterior a la fecha de inicio." });
  }
  if (datos.estado === "CONCLUIDO" && !datos.fechaConclusion) {
    ctx.addIssue({ code: "custom", path: ["fechaConclusion"], message: "Indica la fecha de conclusión." });
  }
}

export const esquemaEditarExpediente = z.object(camposExpediente).superRefine(reglasCruzadas);

/** Al crear se registra también la parte contraria (opcional) y el rol del cliente. */
export const esquemaCrearExpediente = z
  .object({
    ...camposExpediente,
    rolCliente: z.enum(TipoParte, { error: "Indica si el cliente demanda o es demandado." }),
    contrariaNombre: textoOpcional(200),
    contrariaTipoDocumento: z
      .union([z.enum(TipoDocumentoIdentidad), z.literal("")])
      .optional()
      .transform((v) => (v ? v : undefined)),
    contrariaNumeroDocumento: textoOpcional(20),
    contrariaAbogado: textoOpcional(150),
  })
  .superRefine(reglasCruzadas);

export type EntradaCrearExpediente = z.input<typeof esquemaCrearExpediente>;
export type EntradaEditarExpediente = z.input<typeof esquemaEditarExpediente>;

// ── Partes ────────────────────────────────────────────────────────────────────

export const esquemaParte = z
  .object({
    tipo: z.enum(TipoParte, { error: "Indica si es demandante o demandado." }),
    nombre: textoRequerido(2, 200, "El nombre"),
    tipoDocumento: z
      .union([z.enum(TipoDocumentoIdentidad), z.literal("")])
      .optional()
      .transform((v) => (v ? v : undefined)),
    numeroDocumento: textoOpcional(20),
    abogado: textoOpcional(150),
  })
  .superRefine((d, ctx) => {
    if (d.numeroDocumento && !d.tipoDocumento) {
      ctx.addIssue({ code: "custom", path: ["tipoDocumento"], message: "Indica el tipo de documento." });
    }
    if (d.tipoDocumento === "DNI" && d.numeroDocumento && !/^\d{8}$/.test(d.numeroDocumento)) {
      ctx.addIssue({ code: "custom", path: ["numeroDocumento"], message: "El DNI tiene 8 dígitos." });
    }
    if (d.tipoDocumento === "RUC" && d.numeroDocumento && !/^(10|15|17|20)\d{9}$/.test(d.numeroDocumento)) {
      ctx.addIssue({ code: "custom", path: ["numeroDocumento"], message: "El RUC tiene 11 dígitos (10…, 20…)." });
    }
  });

export type EntradaParte = z.input<typeof esquemaParte>;

// ── Resoluciones ──────────────────────────────────────────────────────────────

export const esquemaResolucion = z
  .object({
    numero: z
      .string({ error: "Ingresa el número." })
      .trim()
      .regex(/^\d{1,4}$/, { error: "Número entero (ej. 3)." })
      .transform(Number)
      .refine((n) => n >= 1, { error: "Debe ser mayor que cero." }),
    tipo: z.enum(TipoResolucion, { error: "Selecciona el tipo." }),
    fechaEmision: fechaRequerida("Ingresa la fecha de emisión."),
    fechaNotificacion: fechaOpcional(),
    sumilla: textoRequerido(3, 500, "La sumilla"),
  })
  .superRefine((d, ctx) => {
    if (d.fechaNotificacion && d.fechaNotificacion < d.fechaEmision) {
      ctx.addIssue({ code: "custom", path: ["fechaNotificacion"], message: "No puede ser anterior a la emisión." });
    }
  });

export type EntradaResolucion = z.input<typeof esquemaResolucion>;
