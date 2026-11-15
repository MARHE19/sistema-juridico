import { Insignia } from "@/components/insignia";
import type { EstadoExpediente } from "@/generated/prisma/enums";
import { ESTADOS_EXPEDIENTE } from "@/lib/etiquetas";

export function InsigniaEstadoExpediente({ estado }: { estado: EstadoExpediente }) {
  const { etiqueta, tono } = ESTADOS_EXPEDIENTE[estado];
  return <Insignia tono={tono}>{etiqueta}</Insignia>;
}
