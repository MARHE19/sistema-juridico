import { ArrowLeft, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { HistorialAuditoria } from "@/components/historial-auditoria";
import { Insignia } from "@/components/insignia";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BotonProgramarAudiencia } from "@/features/audiencias/components/formulario-audiencia";
import type { ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { BotonSubirDocumento } from "@/features/documentos/components/formularios-documento";
import { SeccionEquipo } from "@/features/equipo/components/seccion-equipo";
import { candidatosParaEquipo } from "@/features/equipo/consultas";
import { tamanoMaximoArchivoMb } from "@/features/documentos/consultas";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";
import { BotonRegistrarPago } from "@/features/pagos/components/formulario-pago";
import { AccionesExpediente } from "@/features/expedientes/components/acciones-expediente";
import { InsigniaEstadoExpediente } from "@/features/expedientes/components/insignia-estado";
import { SeccionPartes } from "@/features/expedientes/components/seccion-partes";
import { SeccionResoluciones } from "@/features/expedientes/components/seccion-resoluciones";
import { obtenerDetalleExpediente, obtenerHistorialExpediente } from "@/features/expedientes/consultas";
import {
  CATEGORIAS_DOCUMENTO,
  CONCEPTOS_PAGO,
  ESTADOS_AUDIENCIA,
  METODOS_PAGO,
  MODALIDADES_AUDIENCIA,
} from "@/lib/etiquetas";
import { fechaDia, fechaHora, soles } from "@/lib/formato";
import { NOMBRES_RELACION } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Ficha del expediente" };

const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

function Dato({ etiqueta, children, ancho }: { etiqueta: string; children: React.ReactNode; ancho?: boolean }) {
  return (
    <div className={ancho ? "flex min-w-0 flex-col gap-0.5 sm:col-span-2" : "flex min-w-0 flex-col gap-0.5"}>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}

export default async function PaginaExpediente({ params }: PageProps<"/expedientes/[id]">) {
  await requerirPermiso("expedientes:ver");
  const { id } = await params;
  const e = await obtenerDetalleExpediente(id);
  if (!e) notFound();
  const [historial, maximoMb, candidatos] = await Promise.all([
    e.permisos.verHistorial ? obtenerHistorialExpediente(id) : Promise.resolve([]),
    tamanoMaximoArchivoMb(),
    e.permisos.compartir ? candidatosParaEquipo(id) : Promise.resolve([]),
  ]);

  // Este expediente como opción fija para los formularios de audiencia, documento y pago.
  const esteExpediente: ExpedienteSeleccion = {
    id: e.id, codigo: e.codigo, estado: e.estado, clienteId: e.cliente.id, cliente: e.cliente.nombre,
  };
  const barraAccion = (contenido: React.ReactNode) => <div className="mb-3 flex justify-end">{contenido}</div>;

  const { pactado, pagado, saldo } = e.honorarios ?? { pactado: 0, pagado: 0, saldo: 0 };
  const avance = pactado > 0 ? Math.min(100, Math.round((pagado / pactado) * 100)) : 0;

  return (
    <>
      <Link href="/expedientes" className="-mb-2 inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Expedientes
      </Link>
      <EncabezadoPagina
        titulo={e.codigo}
        descripcion={
          <span className="flex flex-wrap items-center gap-2">
            <InsigniaEstadoExpediente estado={e.estado} />
            <Insignia tono={e.relacion === "LECTURA" ? "neutro" : "violeta"}>Tu acceso: {NOMBRES_RELACION[e.relacion]}</Insignia>
            {e.cliente.nombre} · {NOMBRES_ESPECIALIDAD[e.especialidad]} · {e.materia}
          </span>
        }
        acciones={
          <AccionesExpediente
            id={e.id}
            codigo={e.codigo}
            puedeEditar={e.permisos.editar}
            puedeEliminar={e.permisos.eliminar}
            puedeVerPagos={e.permisos.verPagos}
          />
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Datos del proceso</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Dato etiqueta="Especialidad">{e.especialidad} · {NOMBRES_ESPECIALIDAD[e.especialidad]}</Dato>
              <Dato etiqueta="Etapa procesal">{e.etapa.nombre}</Dato>
              <Dato etiqueta="Juzgado" ancho>
                {e.juzgado.nombre}
                <span className="block text-xs font-normal text-muted-foreground">Distrito judicial de {e.juzgado.distritoJudicial}</span>
              </Dato>
              <Dato etiqueta="Abogado responsable">{e.abogadoResponsable.nombre}</Dato>
              <Dato etiqueta="Fecha de inicio">{fechaDia(e.fechaInicio)}</Dato>
              {e.fechaConclusion && <Dato etiqueta="Fecha de conclusión">{fechaDia(e.fechaConclusion)}</Dato>}
              {e.sumilla && <Dato etiqueta="Sumilla" ancho>{e.sumilla}</Dato>}
              {e.observaciones && <Dato etiqueta="Observaciones" ancho><span className="whitespace-pre-line">{e.observaciones}</span></Dato>}
            </dl>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3">
                <Dato etiqueta="Nombre o razón social">{e.cliente.nombre}</Dato>
                <Dato etiqueta="Documento"><span className="font-mono">{e.cliente.tipoDocumento} {e.cliente.numeroDocumento}</span></Dato>
                {e.cliente.telefono && <Dato etiqueta="Teléfono">{e.cliente.telefono}</Dato>}
                {e.cliente.email && <Dato etiqueta="Correo">{e.cliente.email}</Dato>}
              </dl>
            </CardContent>
          </Card>

          {/* Honorarios y pagos: solo con permiso para verlos (responsable, Admin o "Ver pagos"). */}
          {e.honorarios && (
          <Card>
            <CardHeader>
              <CardTitle>Honorarios</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <Dato etiqueta="Pactado"><span className="tabular-nums">{soles(pactado)}</span></Dato>
                <Dato etiqueta="Pagado"><span className="tabular-nums">{soles(pagado)}</span></Dato>
                <Dato etiqueta="Saldo">
                  <span className={saldo > 0 ? "text-peligro tabular-nums" : "text-exito tabular-nums"}>{soles(saldo)}</span>
                </Dato>
              </dl>
              <div className="flex items-center gap-2" aria-label={`Avance de pago: ${avance}%`}>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-exito" style={{ width: `${avance}%` }} />
                </div>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{avance}%</span>
              </div>
            </CardContent>
          </Card>
          )}
        </div>
      </div>

      <Card>
        <CardContent>
          <Tabs defaultValue="partes">
            <div className="-mx-1 overflow-x-auto px-1 pb-1">
              <TabsList>
                <TabsTrigger value="partes">Partes ({e.partes.length})</TabsTrigger>
                <TabsTrigger value="audiencias">Audiencias ({e.audiencias.length})</TabsTrigger>
                <TabsTrigger value="resoluciones">Resoluciones ({e.resoluciones.length})</TabsTrigger>
                <TabsTrigger value="documentos">Documentos ({e.documentos.length})</TabsTrigger>
                {e.permisos.verPagos && <TabsTrigger value="pagos">Pagos ({e.pagos.length})</TabsTrigger>}
                <TabsTrigger value="equipo">Equipo ({e.equipo.length + 1})</TabsTrigger>
                {e.permisos.verHistorial && <TabsTrigger value="historial">Historial</TabsTrigger>}
              </TabsList>
            </div>

            <TabsContent value="partes" className="pt-3">
              <SeccionPartes
                expedienteId={e.id}
                partes={e.partes}
                puedeEditar={e.permisos.editarContenido}
                puedeEliminar={e.permisos.eliminarContenido}
              />
            </TabsContent>

            <TabsContent value="audiencias" className="pt-3">
              {e.permisos.programarAudiencia &&
                barraAccion(<BotonProgramarAudiencia expedientes={[esteExpediente]} expedienteFijo={e.id} variante="outline" />)}
              {e.audiencias.length === 0 ? (
                <EstadoVacio titulo="Sin audiencias registradas." />
              ) : (
                <div className="-mx-1 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha y hora</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="hidden md:table-cell">Lugar</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {e.audiencias.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="whitespace-nowrap">{fechaHora(a.fechaHora)}</TableCell>
                          <TableCell>
                            <div className="font-medium">{a.tipo}</div>
                            {a.resultado && <div className="text-xs text-muted-foreground">{a.resultado}</div>}
                          </TableCell>
                          <TableCell className="hidden max-w-72 md:table-cell">
                            <span className="text-xs text-muted-foreground">{MODALIDADES_AUDIENCIA[a.modalidad]} · </span>
                            {a.lugar}
                          </TableCell>
                          <TableCell>
                            <Insignia tono={ESTADOS_AUDIENCIA[a.estado].tono}>{ESTADOS_AUDIENCIA[a.estado].etiqueta}</Insignia>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="resoluciones" className="pt-3">
              <SeccionResoluciones
                expedienteId={e.id}
                resoluciones={e.resoluciones}
                puedeEditar={e.permisos.editarContenido}
                puedeEliminar={e.permisos.eliminarContenido}
              />
            </TabsContent>

            <TabsContent value="documentos" className="pt-3">
              {e.permisos.editarContenido &&
                barraAccion(
                  <BotonSubirDocumento expedientes={[esteExpediente]} expedienteFijo={e.id} maximoMb={maximoMb} variante="outline" />,
                )}
              {e.documentos.length === 0 ? (
                <EstadoVacio titulo="Sin documentos adjuntos." />
              ) : (
                <div className="-mx-1 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Documento</TableHead>
                        <TableHead className="hidden sm:table-cell">Categoría</TableHead>
                        <TableHead className="text-right">Tamaño</TableHead>
                        <TableHead className="hidden md:table-cell">Subido</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {e.documentos.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-medium wrap-anywhere">{d.nombreOriginal}</TableCell>
                          <TableCell className="hidden sm:table-cell">{CATEGORIAS_DOCUMENTO[d.categoria]}</TableCell>
                          <TableCell className="text-right tabular-nums">{kb(d.tamanoBytes)}</TableCell>
                          <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                            {fechaHora(d.createdAt)} · {d.subidoPor.nombre}
                          </TableCell>
                          <TableCell>
                            <a
                              href={`/api/documentos/${d.id}/descarga`}
                              className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
                              aria-label={`Descargar ${d.nombreOriginal}`}
                            >
                              <Download className="size-4" aria-hidden />
                            </a>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            {e.permisos.verPagos && (
            <TabsContent value="pagos" className="pt-3">
              {e.permisos.gestionarPagos &&
                barraAccion(
                  <BotonRegistrarPago
                    clientes={[{ id: e.cliente.id, nombre: e.cliente.nombre, tipoDocumento: e.cliente.tipoDocumento, numeroDocumento: e.cliente.numeroDocumento }]}
                    expedientes={[esteExpediente]}
                    expedienteFijo={esteExpediente}
                    permitirSinExpediente={false}
                    variante="outline"
                  />,
                )}
              {e.pagos.length === 0 ? (
                <EstadoVacio titulo="Sin pagos registrados." />
              ) : (
                <div className="-mx-1 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Concepto</TableHead>
                        <TableHead>Método</TableHead>
                        <TableHead className="hidden md:table-cell">N.° de operación</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {e.pagos.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="whitespace-nowrap">{fechaDia(p.fecha)}</TableCell>
                          <TableCell>{CONCEPTOS_PAGO[p.concepto]}</TableCell>
                          <TableCell>{METODOS_PAGO[p.metodo]}</TableCell>
                          <TableCell className="hidden font-mono text-xs md:table-cell">{p.numeroOperacion ?? "—"}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">{soles(p.monto)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
            )}

            <TabsContent value="equipo" className="pt-3">
              <SeccionEquipo
                expedienteId={e.id}
                responsable={e.abogadoResponsable}
                equipo={e.equipo}
                candidatos={candidatos}
                puedeCompartir={e.permisos.compartir}
              />
            </TabsContent>

            {e.permisos.verHistorial && (
              <TabsContent value="historial" className="pt-3">
                <HistorialAuditoria eventos={historial} />
              </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </>
  );
}
