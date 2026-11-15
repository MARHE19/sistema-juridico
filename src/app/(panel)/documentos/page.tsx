import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaDocumentos() {
  await requerirPermiso("documentos:ver");
  return <ModuloPendiente titulo="Documentos" descripcion="Archivos adjuntos a los expedientes." fase={5} />;
}
