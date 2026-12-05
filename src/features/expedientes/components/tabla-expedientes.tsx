import Link from "next/link";

import { EstadoVacio } from "@/components/estado-vacio";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Especialidad, EstadoExpediente } from "@/generated/prisma/enums";

import { NOMBRES_ESPECIALIDAD } from "../codigo";
import { InsigniaEstadoExpediente } from "./insignia-estado";

export type FilaExpediente = {
  id: string;
  codigo: string;
  materia: string;
  especialidad: Especialidad;
  estado: EstadoExpediente;
  cliente: { nombre: string };
  juzgado: { nombre: string };
  abogadoResponsable: { nombre: string };
  etapa: { nombre: string };
};

export function TablaExpedientes({ filas, hayFiltros }: { filas: FilaExpediente[]; hayFiltros: boolean }) {
  if (filas.length === 0) {
    return (
      <EstadoVacio
        titulo={hayFiltros ? "No se encontraron expedientes con esos filtros." : "Aún no hay expedientes registrados."}
        descripcion={hayFiltros ? "Prueba con otro número, cliente o quita algún filtro." : undefined}
      />
    );
  }

  return (
    <div className="-mx-1 overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>N.° de expediente</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Proceso</TableHead>
            <TableHead className="hidden lg:table-cell">Juzgado</TableHead>
            <TableHead className="hidden md:table-cell">Abogado</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((e) => (
            // La fila entera es clicable gracias al enlace "estirado" del código.
            <TableRow key={e.id} className="relative cursor-pointer">
              <TableCell>
                <Link
                  href={`/expedientes/${e.id}`}
                  className="font-mono font-semibold whitespace-nowrap text-primary after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {e.codigo}
                </Link>
              </TableCell>
              <TableCell className="font-medium">{e.cliente.nombre}</TableCell>
              <TableCell className="max-w-72">
                <div className="truncate">{e.materia}</div>
                <div className="text-xs text-muted-foreground">
                  {NOMBRES_ESPECIALIDAD[e.especialidad]} · {e.etapa.nombre}
                </div>
              </TableCell>
              <TableCell className="hidden max-w-64 truncate lg:table-cell">{e.juzgado.nombre}</TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">{e.abogadoResponsable.nombre}</TableCell>
              <TableCell>
                <InsigniaEstadoExpediente estado={e.estado} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
