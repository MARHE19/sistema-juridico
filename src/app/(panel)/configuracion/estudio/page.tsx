import type { Metadata } from "next";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormularioEstudio } from "@/features/configuracion/components/formulario-estudio";
import { obtenerConfiguracion } from "@/features/configuracion/consultas";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Datos del estudio" };

export default async function PaginaEstudio() {
  await requerirPermiso("configuracion:estudio");
  const c = await obtenerConfiguracion();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del estudio y parámetros</CardTitle>
      </CardHeader>
      <CardContent>
        <FormularioEstudio
          inicial={{
            nombre: c?.nombre ?? "",
            ruc: c?.ruc ?? "",
            direccion: c?.direccion ?? "",
            telefono: c?.telefono ?? "",
            email: c?.email ?? "",
            tamanoMaxArchivoMb: String(c?.tamanoMaxArchivoMb ?? 20),
            diasAnticipacionAlerta: String(c?.diasAnticipacionAlerta ?? 2),
          }}
        />
      </CardContent>
    </Card>
  );
}
