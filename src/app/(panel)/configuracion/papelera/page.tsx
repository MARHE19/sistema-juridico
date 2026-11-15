import type { Metadata } from "next";

import { EstadoVacio } from "@/components/estado-vacio";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BotonRestaurar } from "@/features/configuracion/components/boton-restaurar";
import { obtenerPapelera } from "@/features/configuracion/consultas";
import { fechaHora } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Papelera" };

export default async function PaginaPapelera() {
  await requerirPermiso("configuracion:estudio");
  const { expedientes, clientes } = await obtenerPapelera();

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Expedientes eliminados</CardTitle>
          <CardDescription>Borrado lógico: la información se conserva y puede restaurarse.</CardDescription>
        </CardHeader>
        <CardContent>
          {expedientes.length === 0 ? (
            <EstadoVacio titulo="No hay expedientes eliminados." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Expediente</TableHead>
                  <TableHead className="hidden sm:table-cell">Eliminado</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {expedientes.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="font-mono font-semibold">{e.codigo}</div>
                      <div className="text-xs text-muted-foreground">
                        {e.cliente.nombre}
                        {e.cliente.deletedAt && " (cliente eliminado)"} · {e.materia}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-sm whitespace-nowrap sm:table-cell">{fechaHora(e.deletedAt)}</TableCell>
                    <TableCell className="text-right">
                      <BotonRestaurar tipo="expediente" id={e.id} nombre={e.codigo} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Clientes eliminados</CardTitle>
          <CardDescription>Un expediente de un cliente eliminado se restaura después del cliente.</CardDescription>
        </CardHeader>
        <CardContent>
          {clientes.length === 0 ? (
            <EstadoVacio titulo="No hay clientes eliminados." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="hidden sm:table-cell">Eliminado</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="font-semibold">{c.nombre}</div>
                      <div className="font-mono text-xs text-muted-foreground">{c.tipoDocumento} {c.numeroDocumento}</div>
                    </TableCell>
                    <TableCell className="hidden text-sm whitespace-nowrap sm:table-cell">{fechaHora(c.deletedAt)}</TableCell>
                    <TableCell className="text-right">
                      <BotonRestaurar tipo="cliente" id={c.id} nombre={c.nombre} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
