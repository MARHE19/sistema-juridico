import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Tareas" };

export default async function PaginaTareas() {
  await requerirPermiso("tareas:ver");
  return <ModuloPendiente titulo="Tareas" descripcion="Pendientes asignados al equipo, con fecha límite." fase={5} />;
}
