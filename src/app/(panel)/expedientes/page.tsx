import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Expedientes" };

export default async function PaginaExpedientes() {
  await requerirPermiso("expedientes:ver");
  return <ModuloPendiente titulo="Expedientes" descripcion="Procesos judiciales a cargo del estudio." fase={4} />;
}
