import type { Metadata } from "next";

import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AccionAuditoria, EntidadAuditada } from "@/generated/prisma/enums";
import { leerFiltrosAuditoria, listarAuditoria } from "@/features/configuracion/consultas";
import { fechaHora } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Auditoría" };

const ACCIONES: Record<AccionAuditoria, { etiqueta: string; tono: "exito" | "info" | "peligro" | "violeta" }> = {
  CREAR: { etiqueta: "Creación", tono: "exito" },
  ACTUALIZAR: { etiqueta: "Edición", tono: "info" },
  ELIMINAR: { etiqueta: "Eliminación", tono: "peligro" },
  RESTAURAR: { etiqueta: "Restauración", tono: "violeta" },
};
const ENTIDADES: Record<EntidadAuditada, string> = {
  USUARIO: "Usuario", CLIENTE: "Cliente", EXPEDIENTE: "Expediente", PARTE: "Parte", AUDIENCIA: "Audiencia",
  RESOLUCION: "Resolución", PAGO: "Pago", DOCUMENTO: "Documento", TAREA: "Tarea", JUZGADO: "Juzgado",
  ETAPA_PROCESAL: "Etapa procesal", CONFIGURACION: "Configuración", ACCESO_EXPEDIENTE: "Acceso a expediente",
};

export default async function PaginaAuditoria({ searchParams }: PageProps<"/configuracion/auditoria">) {
  await requerirPermiso("auditoria:ver");
  const filtros = leerFiltrosAuditoria(await searchParams);
  const r = await listarAuditoria(filtros);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registro de auditoría</CardTitle>
        <CardDescription>
          Cada creación, edición, eliminación y restauración: quién, cuándo, desde qué IP y qué cambió. Es de solo lectura.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <FiltrosUrl
          placeholderBusqueda="Usuario o id del registro…"
          filtros={[
            { nombre: "entidad", etiqueta: "Entidad", todos: "Todas", opciones: Object.entries(ENTIDADES).map(([valor, etiqueta]) => ({ valor, etiqueta })) },
            { nombre: "accion", etiqueta: "Acción", todos: "Todas", opciones: Object.entries(ACCIONES).map(([valor, a]) => ({ valor, etiqueta: a.etiqueta })) },
          ]}
        />
        {r.filas.length === 0 ? (
          <EstadoVacio titulo="Sin registros para esos filtros." />
        ) : (
          <div className="-mx-1 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Entidad</TableHead>
                  <TableHead className="hidden lg:table-cell">IP</TableHead>
                  <TableHead>Cambios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.filas.map((a) => (
                  <TableRow key={a.id} className="align-top">
                    <TableCell className="text-sm whitespace-nowrap">{fechaHora(a.fecha)}</TableCell>
                    <TableCell className="whitespace-nowrap">{a.usuario.nombre}</TableCell>
                    <TableCell><Insignia tono={ACCIONES[a.accion].tono}>{ACCIONES[a.accion].etiqueta}</Insignia></TableCell>
                    <TableCell>
                      <div>{ENTIDADES[a.entidad]}</div>
                      <div className="font-mono text-[0.7rem] text-muted-foreground">{a.entidadId}</div>
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs lg:table-cell">{a.ip ?? "—"}</TableCell>
                    <TableCell className="max-w-md min-w-48">
                      {a.cambios ? (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-primary">Ver detalle</summary>
                          <pre className="mt-1 max-h-60 overflow-auto rounded-md bg-muted p-2 font-mono text-[0.7rem] whitespace-pre-wrap">
                            {JSON.stringify(a.cambios, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Paginacion
          ruta="/configuracion/auditoria"
          parametros={{ q: filtros.q, entidad: filtros.entidad, accion: filtros.accion }}
          pagina={r.pagina}
          totalPaginas={r.totalPaginas}
          total={r.total}
          unidad={["registro", "registros"]}
        />
      </CardContent>
    </Card>
  );
}
