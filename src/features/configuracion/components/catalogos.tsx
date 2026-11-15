"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Power, PowerOff } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Especialidad } from "@/generated/prisma/enums";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";

import { cambiarEstadoCatalogo, guardarEtapa, guardarJuzgado } from "../acciones";
import { esquemaEtapa, esquemaJuzgado, type EntradaEtapa, type EntradaJuzgado } from "../esquemas";

export type JuzgadoUI = { id: string; nombre: string; distritoJudicial: string; especialidad: Especialidad | null; direccion: string | null; activo: boolean; _count: { expedientes: number } };
export type EtapaUI = { id: string; nombre: string; descripcion: string | null; orden: number; especialidad: Especialidad | null; activo: boolean; _count: { expedientes: number } };

const ESPECIALIDADES = [
  { valor: "", etiqueta: "Todas / común" },
  ...Object.entries(NOMBRES_ESPECIALIDAD).map(([valor, etiqueta]) => ({ valor, etiqueta })),
];

function BotonEstado({ tipo, id, activo }: { tipo: "juzgado" | "etapa"; id: string; activo: boolean }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pendiente}
      aria-label={activo ? "Desactivar" : "Activar"}
      title={activo ? "Desactivar" : "Activar"}
      onClick={() =>
        iniciar(async () => {
          const r = await cambiarEstadoCatalogo(tipo, id, !activo);
          if (r.ok) toast.success(r.mensaje);
          else toast.error(r.mensaje);
        })
      }
    >
      {activo ? <PowerOff aria-hidden /> : <Power aria-hidden />}
    </Button>
  );
}

// ── Juzgados ─────────────────────────────────────────────────────────────────

type ValoresJuzgado = { [K in keyof EntradaJuzgado]-?: string };

function FormularioJuzgado({ juzgado, alCerrar }: { juzgado?: JuzgadoUI; alCerrar: () => void }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(guardarJuzgado.bind(null, juzgado?.id ?? null), alCerrar);
  const { register, control, handleSubmit, formState } = useForm<ValoresJuzgado>({
    resolver: zodResolver(esquemaJuzgado) as unknown as Resolver<ValoresJuzgado>,
    defaultValues: {
      nombre: juzgado?.nombre ?? "", distritoJudicial: juzgado?.distritoJudicial ?? "Lima Sur",
      especialidad: juzgado?.especialidad ?? "", direccion: juzgado?.direccion ?? "",
    },
  });
  const error = (c: keyof ValoresJuzgado) => formState.errors[c]?.message ?? errorServidor(c);
  return (
    <DialogoFormulario abierto alCerrar={alCerrar} titulo={juzgado ? "Editar juzgado" : "Nuevo juzgado"} alEnviar={handleSubmit(enviar)} pendiente={pendiente}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="nombre" etiqueta="Nombre" error={error("nombre")} className="sm:col-span-2">
          <Input {...aria("nombre", error("nombre"))} className="h-10" {...register("nombre")} />
        </Campo>
        <Campo id="distritoJudicial" etiqueta="Distrito judicial" error={error("distritoJudicial")}>
          <Input {...aria("distritoJudicial", error("distritoJudicial"))} className="h-10" {...register("distritoJudicial")} />
        </Campo>
        <Campo id="especialidad" etiqueta="Especialidad" opcional error={error("especialidad")}>
          <SelectControlado control={control} nombre="especialidad" opciones={ESPECIALIDADES} placeholder="Todas / común" />
        </Campo>
        <Campo id="direccion" etiqueta="Dirección" opcional error={error("direccion")} className="sm:col-span-2">
          <Input {...aria("direccion", error("direccion"))} className="h-10" {...register("direccion")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function SeccionJuzgados({ juzgados }: { juzgados: JuzgadoUI[] }) {
  const [dialogo, setDialogo] = useState<{ juzgado?: JuzgadoUI } | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Juzgados ({juzgados.length})</CardTitle>
        <Button variant="outline" onClick={() => setDialogo({})}>
          <Plus aria-hidden /> Agregar juzgado
        </Button>
      </CardHeader>
      <CardContent>
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Juzgado</TableHead>
                <TableHead className="hidden sm:table-cell">Especialidad</TableHead>
                <TableHead className="text-right">Expedientes</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {juzgados.map((j) => (
                <TableRow key={j.id} className={j.activo ? "" : "opacity-60"}>
                  <TableCell>
                    <div className="font-medium">{j.nombre}</div>
                    <div className="text-xs text-muted-foreground">Distrito judicial de {j.distritoJudicial}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{j.especialidad ? NOMBRES_ESPECIALIDAD[j.especialidad] : "Común"}</TableCell>
                  <TableCell className="text-right tabular-nums">{j._count.expedientes}</TableCell>
                  <TableCell><Insignia tono={j.activo ? "exito" : "neutro"}>{j.activo ? "Activo" : "Inactivo"}</Insignia></TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" aria-label={`Editar ${j.nombre}`} onClick={() => setDialogo({ juzgado: j })}>
                      <Pencil aria-hidden />
                    </Button>
                    <BotonEstado tipo="juzgado" id={j.id} activo={j.activo} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {dialogo && <FormularioJuzgado juzgado={dialogo.juzgado} alCerrar={() => setDialogo(null)} />}
    </Card>
  );
}

// ── Etapas procesales ────────────────────────────────────────────────────────

type ValoresEtapa = { [K in keyof EntradaEtapa]-?: string };

function FormularioEtapa({ etapa, alCerrar }: { etapa?: EtapaUI; alCerrar: () => void }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(guardarEtapa.bind(null, etapa?.id ?? null), alCerrar);
  const { register, control, handleSubmit, formState } = useForm<ValoresEtapa>({
    resolver: zodResolver(esquemaEtapa) as unknown as Resolver<ValoresEtapa>,
    defaultValues: { nombre: etapa?.nombre ?? "", descripcion: etapa?.descripcion ?? "", orden: String(etapa?.orden ?? 1), especialidad: etapa?.especialidad ?? "" },
  });
  const error = (c: keyof ValoresEtapa) => formState.errors[c]?.message ?? errorServidor(c);
  return (
    <DialogoFormulario abierto alCerrar={alCerrar} titulo={etapa ? "Editar etapa" : "Nueva etapa procesal"} alEnviar={handleSubmit(enviar)} pendiente={pendiente}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="nombre" etiqueta="Nombre" error={error("nombre")} className="sm:col-span-2">
          <Input {...aria("nombre", error("nombre"))} className="h-10" {...register("nombre")} />
        </Campo>
        <Campo id="especialidad" etiqueta="Especialidad" opcional error={error("especialidad")} ayuda="Vacío = común a todas.">
          <SelectControlado control={control} nombre="especialidad" opciones={ESPECIALIDADES} placeholder="Todas / común" />
        </Campo>
        <Campo id="orden" etiqueta="Orden" error={error("orden")}>
          <Input {...aria("orden", error("orden"))} inputMode="numeric" className="h-10" {...register("orden")} />
        </Campo>
        <Campo id="descripcion" etiqueta="Descripción" opcional error={error("descripcion")} className="sm:col-span-2">
          <Input {...aria("descripcion", error("descripcion"))} className="h-10" {...register("descripcion")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function SeccionEtapas({ etapas }: { etapas: EtapaUI[] }) {
  const [dialogo, setDialogo] = useState<{ etapa?: EtapaUI } | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Etapas procesales ({etapas.length})</CardTitle>
        <Button variant="outline" onClick={() => setDialogo({})}>
          <Plus aria-hidden /> Agregar etapa
        </Button>
      </CardHeader>
      <CardContent>
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">Orden</TableHead>
                <TableHead>Etapa</TableHead>
                <TableHead>Aplica a</TableHead>
                <TableHead className="text-right">Expedientes</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {etapas.map((e) => (
                <TableRow key={e.id} className={e.activo ? "" : "opacity-60"}>
                  <TableCell className="tabular-nums">{e.orden}</TableCell>
                  <TableCell className="font-medium">
                    {e.nombre}
                    {!e.activo && <Insignia tono="neutro" className="ml-2">Inactiva</Insignia>}
                  </TableCell>
                  <TableCell>{e.especialidad ? NOMBRES_ESPECIALIDAD[e.especialidad] : "Común"}</TableCell>
                  <TableCell className="text-right tabular-nums">{e._count.expedientes}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" aria-label={`Editar ${e.nombre}`} onClick={() => setDialogo({ etapa: e })}>
                      <Pencil aria-hidden />
                    </Button>
                    <BotonEstado tipo="etapa" id={e.id} activo={e.activo} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {dialogo && <FormularioEtapa etapa={dialogo.etapa} alCerrar={() => setDialogo(null)} />}
    </Card>
  );
}
