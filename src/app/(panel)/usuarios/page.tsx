import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Usuarios" };

export default async function PaginaUsuarios() {
  await requerirPermiso("usuarios:gestionar");
  return <ModuloPendiente titulo="Usuarios" descripcion="Cuentas del equipo, roles y estado de acceso." fase={6} />;
}
