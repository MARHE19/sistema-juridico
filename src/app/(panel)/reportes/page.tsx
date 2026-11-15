import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Reportes" };

export default async function PaginaReportes() {
  await requerirPermiso("reportes:ver");
  return <ModuloPendiente titulo="Reportes" descripcion="Reportes exportables en PDF y Excel." fase={6} />;
}
