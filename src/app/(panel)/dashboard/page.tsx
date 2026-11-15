import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { ModuloPendiente } from "@/components/modulo-pendiente";
import { fechaLarga } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Dashboard" };

export default async function PaginaDashboard() {
  const usuario = await requerirPermiso("dashboard:ver");
  const primerNombre = usuario.nombre.split(" ")[0];

  return (
    <>
      <EncabezadoPagina titulo={`Hola, ${primerNombre}`} descripcion={fechaLarga(new Date())} />
      <ModuloPendiente
        titulo="Resumen del estudio"
        descripcion="Indicadores, gráficos, audiencias próximas y tareas pendientes."
        fase={6}
      />
    </>
  );
}
