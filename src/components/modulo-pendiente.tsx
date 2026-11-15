import { Construction } from "lucide-react";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { Card, CardContent } from "@/components/ui/card";

/** Marcador temporal para los módulos que se construyen en fases posteriores. */
export function ModuloPendiente({
  titulo,
  descripcion,
  fase,
}: {
  titulo: string;
  descripcion: string;
  fase: number;
}) {
  return (
    <>
      <EncabezadoPagina titulo={titulo} descripcion={descripcion} />
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <div className="grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground">
            <Construction className="size-6" aria-hidden />
          </div>
          <p className="font-medium">Este módulo se implementa en la fase {fase}.</p>
          <p className="max-w-md text-sm text-muted-foreground">
            El acceso ya está protegido por rol en el servidor; aquí aparecerá la funcionalidad completa.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
