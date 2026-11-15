import type { Especialidad } from "@/generated/prisma/enums";

export const NOMBRES_ESPECIALIDAD: Record<Especialidad, string> = {
  CI: "Civil",
  LA: "Laboral",
  PE: "Penal",
  CO: "Constitucional",
  FA: "Familia",
  FT: "Familia tutelar",
};

/** Formato del estudio: número[-incidente]-año-especialidad. Ej.: 2234-0-2026-CI */
export const CODIGO_EXPEDIENTE_REGEX = /^\d{1,6}(-\d{1,2})?-\d{4}-(CI|LA|PE|CO|FA|FT)$/;

export function construirCodigoExpediente(datos: {
  numero: string;
  incidente?: string | null;
  anio: number;
  especialidad: Especialidad;
}): string {
  const incidente = datos.incidente ? `-${datos.incidente}` : "";
  return `${datos.numero}${incidente}-${datos.anio}-${datos.especialidad}`;
}
