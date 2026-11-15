import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Audiencias" };

export default async function PaginaAudiencias() {
  await requerirPermiso("audiencias:ver");
  return <ModuloPendiente titulo="Audiencias" descripcion="Audiencias programadas y realizadas, con alertas por correo." fase={5} />;
}
