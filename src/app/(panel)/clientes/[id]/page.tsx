import { ArrowLeft, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DialogoCliente } from "@/features/clientes/components/dialogo-cliente";
import { EliminarCliente } from "@/features/clientes/components/eliminar-cliente";
import { obtenerDetalleCliente } from "@/features/clientes/consultas";
import { InsigniaEstadoExpediente } from "@/features/expedientes/components/insignia-estado";
import { CONCEPTOS_PAGO, METODOS_PAGO, TIPOS_DOCUMENTO_IDENTIDAD } from "@/lib/etiquetas";
import { fechaDia, soles } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Ficha del cliente" };

export default async function PaginaCliente({ params }: PageProps<"/clientes/[id]">) {
  await requerirPermiso("clientes:ver");
  const { id } = await params;
  const c = await obtenerDetalleCliente(id);
  if (!c) notFound();

  const saldo = c.resumen ? c.resumen.pactado - c.resumen.pagado : 0;

  return (
    <>
      <Link href="/clientes" className="-mb-2 inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Clientes
      </Link>
      <EncabezadoPagina
        titulo={c.nombre}
        descripcion={<span className="font-mono">{TIPOS_DOCUMENTO_IDENTIDAD[c.tipoDocumento]} {c.numeroDocumento}</span>}
        acciones={
          <>
            {c.permisos.editar && (
              <DialogoCliente
                cliente={{
                  id: c.id,
                  tipoDocumento: c.tipoDocumento,
                  numeroDocumento: c.numeroDocumento,
                  nombre: c.nombre,
                  telefono: c.telefono,
                  email: c.email,
                  direccion: c.direccion,
                  notas: c.notas,
                }}
              />
            )}
            {c.permisos.eliminar && <EliminarCliente id={c.id} nombre={c.nombre} />}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contacto</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              {[
                ["Teléfono", c.telefono],
                ["Correo", c.email],
                ["Dirección", c.direccion],
                ["Notas", c.notas],
              ].map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
                  <dd className="font-medium wrap-anywhere">{valor || "—"}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Expedientes ({c.expedientes.length})</CardTitle>
            {c.permisos.crearExpediente && (
              <Link href="/expedientes/nuevo" className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Plus aria-hidden /> Nuevo expediente
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {c.expedientes.length === 0 ? (
              <EstadoVacio titulo="Sin expedientes vigentes." />
            ) : (
              <div className="-mx-1 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>N.° de expediente</TableHead>
                      <TableHead>Materia</TableHead>
                      <TableHead className="hidden md:table-cell">Abogado</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {c.expedientes.map((e) => (
                      <TableRow key={e.id} className="relative">
                        <TableCell>
                          <Link href={`/expedientes/${e.id}`} className="font-mono font-semibold whitespace-nowrap text-primary after:absolute after:inset-0">
                            {e.codigo}
                          </Link>
                        </TableCell>
                        <TableCell>{e.materia}</TableCell>
                        <TableCell className="hidden md:table-cell">{e.abogadoResponsable.nombre}</TableCell>
                        <TableCell>
                          <InsigniaEstadoExpediente estado={e.estado} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Solo si ve los pagos de alguno de los expedientes del cliente. */}
      {c.resumen && (
      <Card>
        <CardHeader>
          <CardTitle>Pagos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-3 gap-3 rounded-lg bg-muted/50 p-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Honorarios pactados</dt><dd className="font-semibold tabular-nums">{soles(c.resumen.pactado)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Total pagado</dt><dd className="font-semibold tabular-nums">{soles(c.resumen.pagado)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Saldo</dt><dd className={saldo > 0 ? "font-semibold text-peligro tabular-nums" : "font-semibold text-exito tabular-nums"}>{soles(Math.max(0, saldo))}</dd></div>
          </dl>
          {c.pagos.length === 0 ? (
            <EstadoVacio titulo="Sin pagos registrados." />
          ) : (
            <div className="-mx-1 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Expediente</TableHead>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="hidden sm:table-cell">Método</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {c.pagos.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">{fechaDia(p.fecha)}</TableCell>
                      <TableCell className="font-mono text-xs">{p.expediente?.codigo ?? "Sin expediente"}</TableCell>
                      <TableCell>{CONCEPTOS_PAGO[p.concepto]}</TableCell>
                      <TableCell className="hidden sm:table-cell">{METODOS_PAGO[p.metodo]}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{soles(p.monto)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </>
  );
}
