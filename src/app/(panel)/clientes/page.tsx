import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Clientes" };

export default async function PaginaClientes() {
  await requerirPermiso("clientes:ver");
  return <ModuloPendiente titulo="Clientes" descripcion="Personas naturales y jurídicas que representa el estudio." fase={5} />;
}
