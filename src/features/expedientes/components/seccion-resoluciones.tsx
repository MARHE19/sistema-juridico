"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { aria, Campo } from "@/components/formulario/campo";
import { CampoSelect } from "@/components/formulario/campo-select";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { TipoResolucion } from "@/generated/prisma/enums";
import { opciones, TIPOS_RESOLUCION } from "@/lib/etiquetas";
import { fechaDia, fechaParaInput } from "@/lib/formato";

import { crearResolucion, editarResolucion, eliminarResolucion } from "../acciones-detalle";
import { esquemaResolucion, type EntradaResolucion } from "../esquemas";

export type ResolucionDTO = {
  id: string;
  numero: number;
  tipo: TipoResolucion;
  fechaEmision: Date;
  fechaNotificacion: Date | null;
  sumilla: string;
  documentoId: string | null;
};

type Valores = { [K in keyof EntradaResolucion]-?: string };

const TONO_TIPO = { DECRETO: "neutro", AUTO: "info", SENTENCIA: "alerta" } as const;

export function SeccionResoluciones({
  expedienteId,
  resoluciones,
  puedeEditar,
  puedeEliminar,
}: {
  expedienteId: string;
  resoluciones: ResolucionDTO[];
  puedeEditar: boolean;
  puedeEliminar: boolean;
}) {
  const [dialogo, setDialogo] = useState<{ resolucion?: ResolucionDTO } | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {puedeEditar && (
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => setDialogo({})}>
            <Plus aria-hidden /> Registrar resolución
          </Button>
        </div>
      )}

      {resoluciones.length === 0 ? (
        <EstadoVacio titulo="Sin resoluciones registradas." />
      ) : (
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N.°</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Sumilla</TableHead>
                <TableHead>Emisión</TableHead>
                <TableHead className="hidden md:table-cell">Notificación</TableHead>
                <TableHead className="w-28 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resoluciones.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono font-semibold">{r.numero}</TableCell>
                  <TableCell>
                    <Insignia tono={TONO_TIPO[r.tipo]}>{TIPOS_RESOLUCION[r.tipo]}</Insignia>
                  </TableCell>
                  <TableCell className="max-w-96 min-w-56 whitespace-normal">{r.sumilla}</TableCell>
                  <TableCell className="whitespace-nowrap">{fechaDia(r.fechaEmision)}</TableCell>
                  <TableCell className="hidden whitespace-nowrap md:table-cell">{fechaDia(r.fechaNotificacion)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {r.documentoId && (
                      <a
                        href={`/api/documentos/${r.documentoId}/descarga`}
                        className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
                        aria-label={`Descargar resolución N.° ${r.numero}`}
                      >
                        <Download className="size-4" aria-hidden />
                      </a>
                    )}
                    {puedeEditar && (
                      <Button variant="ghost" size="icon" aria-label={`Editar resolución N.° ${r.numero}`} onClick={() => setDialogo({ resolucion: r })}>
                        <Pencil aria-hidden />
                      </Button>
                    )}
                    {puedeEliminar && (
                      <ConfirmarAccion
                        disparador={
                          <Button variant="ghost" size="icon" aria-label={`Eliminar resolución N.° ${r.numero}`} className="text-destructive">
                            <Trash2 aria-hidden />
                          </Button>
                        }
                        titulo={`¿Eliminar la resolución N.° ${r.numero}?`}
                        descripcion="Se quitará del expediente. El cambio queda registrado en la auditoría."
                        accion={() => eliminarResolucion(r.id)}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogo !== null} onOpenChange={(abierto) => !abierto && setDialogo(null)}>
        <DialogContent className="sm:max-w-lg">
          {dialogo && (
            <FormularioResolucion
              key={dialogo.resolucion?.id ?? "nueva"}
              resolucion={dialogo.resolucion}
              accion={
                dialogo.resolucion
                  ? editarResolucion.bind(null, dialogo.resolucion.id)
                  : crearResolucion.bind(null, expedienteId)
              }
              alTerminar={() => setDialogo(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormularioResolucion({
  resolucion,
  accion,
  alTerminar,
}: {
  resolucion?: ResolucionDTO;
  accion: Parameters<typeof useAccionFormulario>[0];
  alTerminar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(accion, alTerminar);
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaResolucion) as unknown as Resolver<Valores>,
    defaultValues: {
      numero: resolucion ? String(resolucion.numero) : "",
      tipo: resolucion?.tipo ?? "DECRETO",
      fechaEmision: fechaParaInput(resolucion?.fechaEmision),
      fechaNotificacion: fechaParaInput(resolucion?.fechaNotificacion),
      sumilla: resolucion?.sumilla ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{resolucion ? `Editar resolución N.° ${resolucion.numero}` : "Registrar resolución"}</DialogTitle>
        <DialogDescription>Decretos, autos y sentencias emitidos por el juzgado.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="numero" etiqueta="Número" error={error("numero")}>
          <Input {...aria("numero", error("numero"))} inputMode="numeric" className="h-10" {...register("numero")} />
        </Campo>
        <Campo id="tipo" etiqueta="Tipo" error={error("tipo")}>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => <CampoSelect id="tipo" opciones={opciones(TIPOS_RESOLUCION)} valor={field.value} alCambiar={field.onChange} />}
          />
        </Campo>
        <Campo id="fechaEmision" etiqueta="Fecha de emisión" error={error("fechaEmision")}>
          <Input {...aria("fechaEmision", error("fechaEmision"))} type="date" className="h-10" {...register("fechaEmision")} />
        </Campo>
        <Campo id="fechaNotificacion" etiqueta="Fecha de notificación" opcional error={error("fechaNotificacion")}>
          <Input {...aria("fechaNotificacion", error("fechaNotificacion"))} type="date" className="h-10" {...register("fechaNotificacion")} />
        </Campo>
        <Campo id="sumilla" etiqueta="Sumilla" error={error("sumilla")} className="sm:col-span-2">
          <Textarea {...aria("sumilla", error("sumilla"))} rows={3} placeholder="Ej. Admite a trámite la demanda." {...register("sumilla")} />
        </Campo>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={alTerminar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente && <Loader2 className="animate-spin" aria-hidden />}
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}
