"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EstadoAudiencia, ModalidadAudiencia } from "@/generated/prisma/enums";
import type { ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { ESTADOS_AUDIENCIA, MODALIDADES_AUDIENCIA, opciones } from "@/lib/etiquetas";
import { hoyEnLima, partesFechaHoraLima } from "@/lib/formato";

import { crearAudiencia, editarAudiencia } from "../acciones";
import { esquemaAudiencia, type EntradaAudiencia } from "../esquemas";

export type AudienciaEditable = {
  id: string;
  expedienteId: string;
  tipo: string;
  fechaHora: Date;
  modalidad: ModalidadAudiencia;
  lugar: string;
  estado: EstadoAudiencia;
  resultado: string | null;
};

type Valores = { [K in keyof EntradaAudiencia]-?: string };

export function FormularioAudiencia({
  audiencia,
  expedientes,
  expedienteFijo,
  alCerrar,
}: {
  audiencia?: AudienciaEditable;
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: string;
  alCerrar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(
    audiencia ? editarAudiencia.bind(null, audiencia.id) : crearAudiencia,
    alCerrar,
  );
  const inicial = audiencia ? partesFechaHoraLima(audiencia.fechaHora) : { fecha: hoyEnLima(), hora: "09:00" };
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaAudiencia) as unknown as Resolver<Valores>,
    defaultValues: {
      expedienteId: audiencia?.expedienteId ?? expedienteFijo ?? "",
      tipo: audiencia?.tipo ?? "",
      fecha: inicial.fecha,
      hora: inicial.hora,
      modalidad: audiencia?.modalidad ?? "PRESENCIAL",
      lugar: audiencia?.lugar ?? "",
      estado: audiencia?.estado ?? "PROGRAMADA",
      resultado: audiencia?.resultado ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);
  const modalidad = useWatch({ control, name: "modalidad" });

  // Para programar se ofrecen solo expedientes no concluidos (al editar, el actual).
  const lista = expedientes
    .filter((e) => e.estado !== "CONCLUIDO" || e.id === audiencia?.expedienteId)
    .map((e) => ({ valor: e.id, etiqueta: e.codigo, detalle: e.cliente }));

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={audiencia ? "Editar audiencia" : "Programar audiencia"}
      descripcion="El abogado responsable recibe un recordatorio por correo antes de la fecha."
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={audiencia ? "Guardar cambios" : "Programar"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="expedienteId" etiqueta="Expediente" error={error("expedienteId")} className="sm:col-span-2">
          <SelectControlado
            control={control}
            nombre="expedienteId"
            opciones={lista}
            error={error("expedienteId")}
            deshabilitado={Boolean(audiencia || expedienteFijo)}
          />
        </Campo>
        <Campo id="tipo" etiqueta="Tipo de audiencia" error={error("tipo")} className="sm:col-span-2">
          <Input {...aria("tipo", error("tipo"))} placeholder="Ej. Audiencia única, Vista de la causa" className="h-10" {...register("tipo")} />
        </Campo>
        <Campo id="fecha" etiqueta="Fecha" error={error("fecha")}>
          <Input {...aria("fecha", error("fecha"))} type="date" className="h-10" {...register("fecha")} />
        </Campo>
        <Campo id="hora" etiqueta="Hora (Lima)" error={error("hora")}>
          <Input {...aria("hora", error("hora"))} type="time" className="h-10" {...register("hora")} />
        </Campo>
        <Campo id="modalidad" etiqueta="Modalidad" error={error("modalidad")}>
          <SelectControlado control={control} nombre="modalidad" opciones={opciones(MODALIDADES_AUDIENCIA)} error={error("modalidad")} />
        </Campo>
        <Campo id="estado" etiqueta="Estado" error={error("estado")}>
          <SelectControlado control={control} nombre="estado" opciones={opciones(ESTADOS_AUDIENCIA)} error={error("estado")} />
        </Campo>
        <Campo
          id="lugar"
          etiqueta={modalidad === "VIRTUAL" ? "Enlace o plataforma" : "Lugar"}
          error={error("lugar")}
          className="sm:col-span-2"
        >
          <Input
            {...aria("lugar", error("lugar"))}
            placeholder={modalidad === "VIRTUAL" ? "https://meet.google.com/… o “Enlace remitido por el juzgado”" : "Sala de audiencias, sede…"}
            className="h-10"
            {...register("lugar")}
          />
        </Campo>
        <Campo id="resultado" etiqueta="Resultado u observaciones" opcional error={error("resultado")} className="sm:col-span-2">
          <Textarea {...aria("resultado", error("resultado"))} rows={2} {...register("resultado")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

/** Botón "Programar audiencia" (en la lista o en la ficha del expediente). */
export function BotonProgramarAudiencia({
  expedientes,
  expedienteFijo,
  variante = "default",
}: {
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: string;
  variante?: "default" | "outline";
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button size={variante === "default" ? "lg" : "default"} variant={variante} onClick={() => setAbierto(true)}>
        <CalendarPlus aria-hidden /> Programar audiencia
      </Button>
      {abierto && <FormularioAudiencia expedientes={expedientes} expedienteFijo={expedienteFijo} alCerrar={() => setAbierto(false)} />}
    </>
  );
}
