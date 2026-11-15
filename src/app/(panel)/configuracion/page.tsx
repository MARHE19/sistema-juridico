import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Configuración" };

export default async function PaginaConfiguracion() {
  await requerirPermiso("dashboard:ver");
  return <ModuloPendiente titulo="Configuración" descripcion="Mi cuenta, datos del estudio y catálogos." fase={6} />;
}
