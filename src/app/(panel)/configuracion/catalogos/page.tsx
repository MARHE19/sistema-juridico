import type { Metadata } from "next";

import { SeccionEtapas, SeccionJuzgados } from "@/features/configuracion/components/catalogos";
import { obtenerCatalogos } from "@/features/configuracion/consultas";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Catálogos" };

export default async function PaginaCatalogos() {
  await requerirPermiso("configuracion:estudio");
  const { juzgados, etapas } = await obtenerCatalogos();
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <SeccionJuzgados juzgados={juzgados} />
      <SeccionEtapas etapas={etapas} />
    </div>
  );
}
