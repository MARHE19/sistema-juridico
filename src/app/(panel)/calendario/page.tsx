import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Calendario" };

export default async function PaginaCalendario() {
  await requerirPermiso("calendario:ver");
  return <ModuloPendiente titulo="Calendario" descripcion="Vista mensual de audiencias y vencimientos." fase={6} />;
}
