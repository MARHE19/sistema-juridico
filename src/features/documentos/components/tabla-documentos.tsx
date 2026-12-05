"use client";

import { Download, FileText, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORIAS_DOCUMENTO } from "@/lib/etiquetas";
import { fechaHora } from "@/lib/formato";

import { eliminarDocumento } from "../acciones";
import { FormularioEdicionDocumento, type DocumentoEditable } from "./formularios-documento";

export type FilaDocumentoUI = DocumentoEditable & {
  tamanoBytes: number;
  createdAt: Date;
  expediente: { id: string; codigo: string; cliente: { nombre: string } };
  subidoPor: { nombre: string };
  /** Permisos de ESTE usuario en esta fila (según su relación con el expediente). */
  permisos: { editar: boolean; eliminar: boolean };
};

const tamano = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function TablaDocumentos({
  filas,
  hayFiltros,
}: {
  filas: FilaDocumentoUI[];
  hayFiltros: boolean;
}) {
  const [editando, setEditando] = useState<DocumentoEditable | null>(null);
  if (filas.length === 0) {
    return <EstadoVacio titulo={hayFiltros ? "No hay documentos con esos filtros." : "Aún no hay documentos."} />;
  }

  return (
    <>
      <div className="-mx-1 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Documento</TableHead>
              <TableHead>Expediente</TableHead>
              <TableHead className="hidden sm:table-cell">Categoría</TableHead>
              <TableHead className="hidden text-right md:table-cell">Tamaño</TableHead>
              <TableHead className="hidden lg:table-cell">Subido</TableHead>
              <TableHead className="w-28" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0">
                      <div className="font-medium wrap-anywhere">{d.nombreOriginal}</div>
                      {d.descripcion && <div className="text-xs text-muted-foreground">{d.descripcion}</div>}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Link href={`/expedientes/${d.expediente.id}`} className="font-mono text-xs font-semibold whitespace-nowrap text-primary hover:underline">
                    {d.expediente.codigo}
                  </Link>
                  <div className="text-xs text-muted-foreground">{d.expediente.cliente.nombre}</div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <Insignia tono="neutro">{CATEGORIAS_DOCUMENTO[d.categoria]}</Insignia>
                </TableCell>
                <TableCell className="hidden text-right tabular-nums md:table-cell">{tamano(d.tamanoBytes)}</TableCell>
                <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                  {fechaHora(d.createdAt)}
                  <br />
                  {d.subidoPor.nombre}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <a
                    href={`/api/documentos/${d.id}/descarga`}
                    className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
                    aria-label={`Descargar ${d.nombreOriginal}`}
                  >
                    <Download className="size-4" aria-hidden />
                  </a>
                  {d.permisos.editar && (
                    <Button variant="ghost" size="icon" aria-label={`Editar ${d.nombreOriginal}`} onClick={() => setEditando(d)}>
                      <Pencil aria-hidden />
                    </Button>
                  )}
                  {d.permisos.eliminar && (
                    <ConfirmarAccion
                      disparador={
                        <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Eliminar ${d.nombreOriginal}`}>
                          <Trash2 aria-hidden />
                        </Button>
                      }
                      titulo="¿Eliminar este documento?"
                      descripcion={`"${d.nombreOriginal}" dejará de estar disponible. Es un borrado lógico y queda en la auditoría.`}
                      accion={() => eliminarDocumento(d.id)}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editando && <FormularioEdicionDocumento documento={editando} alCerrar={() => setEditando(null)} />}
    </>
  );
}
