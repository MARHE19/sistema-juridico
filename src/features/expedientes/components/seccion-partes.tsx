"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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
import type { TipoDocumentoIdentidad, TipoParte } from "@/generated/prisma/enums";
import { opciones, TIPOS_DOCUMENTO_IDENTIDAD, TIPOS_PARTE } from "@/lib/etiquetas";

import { crearParte, editarParte, eliminarParte } from "../acciones-detalle";
import { esquemaParte, type EntradaParte } from "../esquemas";

export type ParteDTO = {
  id: string;
  tipo: TipoParte;
  nombre: string;
  tipoDocumento: TipoDocumentoIdentidad | null;
  numeroDocumento: string | null;
  esCliente: boolean;
  abogado: string | null;
};

type Valores = { [K in keyof EntradaParte]-?: string };

export function SeccionPartes({
  expedienteId,
  partes,
  puedeEditar,
  puedeEliminar,
}: {
  expedienteId: string;
  partes: ParteDTO[];
  puedeEditar: boolean;
  puedeEliminar: boolean;
}) {
  const [dialogo, setDialogo] = useState<{ parte?: ParteDTO } | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {puedeEditar && (
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => setDialogo({})}>
            <Plus aria-hidden /> Agregar parte
          </Button>
        </div>
      )}

      {partes.length === 0 ? (
        <EstadoVacio titulo="Sin partes registradas." />
      ) : (
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rol</TableHead>
                <TableHead>Nombre o razón social</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead className="hidden md:table-cell">Abogado</TableHead>
                {(puedeEditar || puedeEliminar) && <TableHead className="w-24 text-right">Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {partes.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Insignia tono={p.tipo === "DEMANDANTE" ? "info" : "violeta"}>{TIPOS_PARTE[p.tipo]}</Insignia>
                  </TableCell>
                  <TableCell className="font-medium">
                    {p.nombre}
                    {p.esCliente && <Insignia tono="exito" className="ml-2">Cliente</Insignia>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.tipoDocumento ? `${p.tipoDocumento} ${p.numeroDocumento ?? ""}` : "—"}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{p.abogado ?? "—"}</TableCell>
                  {(puedeEditar || puedeEliminar) && (
                    <TableCell className="text-right whitespace-nowrap">
                      {puedeEditar && (
                        <Button variant="ghost" size="icon" aria-label={`Editar ${p.nombre}`} onClick={() => setDialogo({ parte: p })}>
                          <Pencil aria-hidden />
                        </Button>
                      )}
                      {puedeEliminar && !p.esCliente && (
                        <ConfirmarAccion
                          disparador={
                            <Button variant="ghost" size="icon" aria-label={`Eliminar ${p.nombre}`} className="text-destructive">
                              <Trash2 aria-hidden />
                            </Button>
                          }
                          titulo="¿Eliminar esta parte?"
                          descripcion={<>Se quitará a <b>{p.nombre}</b> del expediente. El cambio queda registrado en la auditoría.</>}
                          accion={() => eliminarParte(p.id)}
                        />
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogo !== null} onOpenChange={(abierto) => !abierto && setDialogo(null)}>
        <DialogContent className="sm:max-w-lg">
          {dialogo && (
            <FormularioParte
              key={dialogo.parte?.id ?? "nueva"}
              parte={dialogo.parte}
              accion={dialogo.parte ? editarParte.bind(null, dialogo.parte.id) : crearParte.bind(null, expedienteId)}
              alTerminar={() => setDialogo(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FormularioParte({
  parte,
  accion,
  alTerminar,
}: {
  parte?: ParteDTO;
  accion: Parameters<typeof useAccionFormulario>[0];
  alTerminar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(accion, alTerminar);
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaParte) as unknown as Resolver<Valores>,
    defaultValues: {
      tipo: parte?.tipo ?? "DEMANDADO",
      nombre: parte?.nombre ?? "",
      tipoDocumento: parte?.tipoDocumento ?? "",
      numeroDocumento: parte?.numeroDocumento ?? "",
      abogado: parte?.abogado ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);
  const soloRol = parte?.esCliente ?? false;

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{parte ? "Editar parte" : "Agregar parte"}</DialogTitle>
        <DialogDescription>
          {soloRol
            ? "Es el cliente del estudio: sus datos se editan en el módulo Clientes. Aquí solo cambia su rol."
            : "Demandante o demandado del proceso."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="tipo" etiqueta="Rol" error={error("tipo")}>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => <CampoSelect id="tipo" opciones={opciones(TIPOS_PARTE)} valor={field.value} alCambiar={field.onChange} />}
          />
        </Campo>
        <Campo id="nombre" etiqueta="Nombre o razón social" error={error("nombre")} className="sm:col-span-2">
          <Input {...aria("nombre", error("nombre"))} readOnly={soloRol} className="h-10" {...register("nombre")} />
        </Campo>
        <Campo id="tipoDocumento" etiqueta="Tipo de documento" opcional error={error("tipoDocumento")}>
          <Controller
            control={control}
            name="tipoDocumento"
            render={({ field }) => (
              <CampoSelect
                id="tipoDocumento"
                opciones={opciones(TIPOS_DOCUMENTO_IDENTIDAD)}
                valor={field.value}
                alCambiar={field.onChange}
                placeholder="Sin documento"
                deshabilitado={soloRol}
              />
            )}
          />
        </Campo>
        <Campo id="numeroDocumento" etiqueta="Número" opcional error={error("numeroDocumento")}>
          <Input {...aria("numeroDocumento", error("numeroDocumento"))} readOnly={soloRol} className="h-10" {...register("numeroDocumento")} />
        </Campo>
        {!soloRol && (
          <Campo id="abogado" etiqueta="Abogado de la parte" opcional error={error("abogado")} className="sm:col-span-2">
            <Input {...aria("abogado", error("abogado"))} className="h-10" {...register("abogado")} />
          </Campo>
        )}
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
