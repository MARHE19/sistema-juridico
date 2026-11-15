import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DialogoCliente } from "@/features/clientes/components/dialogo-cliente";
import { leerFiltrosClientes, listarClientes } from "@/features/clientes/consultas";
import { opciones, TIPOS_DOCUMENTO_IDENTIDAD } from "@/lib/etiquetas";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Clientes" };

export default async function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  const usuario = await requerirPermiso("clientes:ver");
  const filtros = leerFiltrosClientes(await searchParams);
  const { filas, total, pagina, totalPaginas } = await listarClientes(filtros);
  const parametros = { q: filtros.q, tipo: filtros.tipo };
  const hayFiltros = Boolean(filtros.q || filtros.tipo);

  return (
    <>
      <EncabezadoPagina
        titulo="Clientes"
        descripcion="Personas naturales y jurídicas que representa el estudio."
        acciones={tienePermiso(usuario.rol, "clientes:crear") && <DialogoCliente />}
      />
      <Card>
        <CardContent className="flex flex-col gap-5">
          <FiltrosUrl
            placeholderBusqueda="Nombre, DNI/RUC o correo…"
            filtros={[{ nombre: "tipo", etiqueta: "Documento", opciones: opciones(TIPOS_DOCUMENTO_IDENTIDAD) }]}
          />
          {filas.length === 0 ? (
            <EstadoVacio titulo={hayFiltros ? "No se encontraron clientes con esos filtros." : "Aún no hay clientes registrados."} />
          ) : (
            <div className="-mx-1 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Documento</TableHead>
                    <TableHead className="hidden md:table-cell">Teléfono</TableHead>
                    <TableHead className="hidden lg:table-cell">Correo</TableHead>
                    <TableHead className="text-right">Expedientes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((c) => (
                    <TableRow key={c.id} className="relative">
                      <TableCell>
                        <Link
                          href={`/clientes/${c.id}`}
                          className="font-semibold after:absolute after:inset-0 hover:text-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                        >
                          {c.nombre}
                        </Link>
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {c.tipoDocumento} {c.numeroDocumento}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap md:table-cell">{c.telefono ?? "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell">{c.email ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{c._count.expedientes}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Paginacion ruta="/clientes" parametros={parametros} pagina={pagina} totalPaginas={totalPaginas} total={total} unidad={["cliente", "clientes"]} />
        </CardContent>
      </Card>
    </>
  );
}
