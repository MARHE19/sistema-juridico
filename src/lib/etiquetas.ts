import type {
  CategoriaDocumento,
  ConceptoPago,
  EstadoAudiencia,
  EstadoExpediente,
  EstadoTarea,
  MetodoPago,
  ModalidadAudiencia,
  PrioridadTarea,
  TipoDocumentoIdentidad,
  TipoParte,
  TipoResolucion,
} from "@/generated/prisma/enums";

/** Etiquetas en español de los enums y su estilo visual (clases de Tailwind). */

export type Tono = "info" | "alerta" | "violeta" | "exito" | "peligro" | "neutro";

export const ESTADOS_EXPEDIENTE: Record<EstadoExpediente, { etiqueta: string; tono: Tono }> = {
  EN_TRAMITE: { etiqueta: "En trámite", tono: "info" },
  PARA_SENTENCIA: { etiqueta: "Para sentencia", tono: "alerta" },
  APELACION: { etiqueta: "Apelación", tono: "violeta" },
  CONCLUIDO: { etiqueta: "Concluido", tono: "exito" },
};

export const ESTADOS_AUDIENCIA: Record<EstadoAudiencia, { etiqueta: string; tono: Tono }> = {
  PROGRAMADA: { etiqueta: "Programada", tono: "info" },
  REALIZADA: { etiqueta: "Realizada", tono: "exito" },
  REPROGRAMADA: { etiqueta: "Reprogramada", tono: "alerta" },
  SUSPENDIDA: { etiqueta: "Suspendida", tono: "neutro" },
  CANCELADA: { etiqueta: "Cancelada", tono: "peligro" },
};

export const ESTADOS_TAREA: Record<EstadoTarea, { etiqueta: string; tono: Tono }> = {
  PENDIENTE: { etiqueta: "Pendiente", tono: "alerta" },
  EN_PROGRESO: { etiqueta: "En progreso", tono: "info" },
  COMPLETADA: { etiqueta: "Completada", tono: "exito" },
  CANCELADA: { etiqueta: "Cancelada", tono: "neutro" },
};

export const PRIORIDADES_TAREA: Record<PrioridadTarea, { etiqueta: string; tono: Tono }> = {
  BAJA: { etiqueta: "Baja", tono: "neutro" },
  MEDIA: { etiqueta: "Media", tono: "info" },
  ALTA: { etiqueta: "Alta", tono: "peligro" },
};

export const TIPOS_PARTE: Record<TipoParte, string> = {
  DEMANDANTE: "Demandante",
  DEMANDADO: "Demandado",
};

export const TIPOS_DOCUMENTO_IDENTIDAD: Record<TipoDocumentoIdentidad, string> = {
  DNI: "DNI",
  RUC: "RUC",
  CE: "Carné de extranjería",
  PASAPORTE: "Pasaporte",
};

export const TIPOS_RESOLUCION: Record<TipoResolucion, string> = {
  DECRETO: "Decreto",
  AUTO: "Auto",
  SENTENCIA: "Sentencia",
};

export const MODALIDADES_AUDIENCIA: Record<ModalidadAudiencia, string> = {
  PRESENCIAL: "Presencial",
  VIRTUAL: "Virtual",
};

export const METODOS_PAGO: Record<MetodoPago, string> = {
  EFECTIVO: "Efectivo",
  YAPE: "Yape",
  PLIN: "Plin",
  TRANSFERENCIA: "Transferencia",
  DEPOSITO: "Depósito",
};

export const CONCEPTOS_PAGO: Record<ConceptoPago, string> = {
  HONORARIOS: "Honorarios",
  GASTOS_JUDICIALES: "Gastos judiciales",
  OTROS: "Otros",
};

export const CATEGORIAS_DOCUMENTO: Record<CategoriaDocumento, string> = {
  DEMANDA: "Demanda",
  ESCRITO: "Escrito",
  RESOLUCION: "Resolución",
  PRUEBA: "Prueba",
  CONTRATO: "Contrato",
  OTRO: "Otro",
};

/** Convierte un Record de etiquetas en opciones para un <select>. */
export function opciones<K extends string>(mapa: Record<K, string | { etiqueta: string }>) {
  return (Object.entries(mapa) as [K, string | { etiqueta: string }][]).map(([valor, e]) => ({
    valor,
    etiqueta: typeof e === "string" ? e : e.etiqueta,
  }));
}
