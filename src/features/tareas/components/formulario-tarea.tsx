"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ListPlus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EstadoTarea, PrioridadTarea } from "@/generated/prisma/enums";
import type { ExpedienteSeleccion, UsuarioSeleccion } from "@/features/catalogos/consultas";
import { ESTADOS_TAREA, opciones, PRIORIDADES_TAREA } from "@/lib/etiquetas";
import { fechaParaInput, hoyEnLima } from "@/lib/formato";
import { NOMBRES_ROL } from "@/lib/permisos";

import { crearTarea, editarTarea } from "../acciones";
import { esquemaTarea, type EntradaTarea } from "../esquemas";

export type TareaEditable = {
  id: string;
  titulo: string;
  descripcion: string | null;
  fechaLimite: Date;
  prioridad: PrioridadTarea;
  estado: EstadoTarea;
  asignadoAId: string;
  expedienteId: string | null;
};

type Valores = { [K in keyof EntradaTarea]-?: string };

export function FormularioTarea({
  tarea,
  usuarios,
  expedientes,
  usuarioActual,
  conAcceso,
  alCerrar,
}: {
  tarea?: TareaEditable;
  usuarios: UsuarioSeleccion[];
  expedientes: ExpedienteSeleccion[];
  usuarioActual: string;
  /** Para cada expediente, quiénes tienen acceso: solo a ellos se les asigna. */
  conAcceso: Record<string, string[]>;
  alCerrar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(tarea ? editarTarea.bind(null, tarea.id) : crearTarea, alCerrar);
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaTarea) as unknown as Resolver<Valores>,
    defaultValues: {
      titulo: tarea?.titulo ?? "",
      descripcion: tarea?.descripcion ?? "",
      fechaLimite: tarea ? fechaParaInput(tarea.fechaLimite) : hoyEnLima(),
      prioridad: tarea?.prioridad ?? "MEDIA",
      estado: tarea?.estado ?? "PENDIENTE",
      asignadoAId: tarea?.asignadoAId ?? usuarioActual,
      expedienteId: tarea?.expedienteId ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);
  // Con expediente, solo se ofrece a quienes tienen acceso a él (el servidor lo vuelve a verificar).
  const expedienteElegido = useWatch({ control, name: "expedienteId" });
  const permitidos = expedienteElegido ? conAcceso[expedienteElegido] : undefined;
  const asignables = permitidos ? usuarios.filter((u) => permitidos.includes(u.id)) : usuarios;

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={tarea ? "Editar tarea" : "Nueva tarea"}
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={tarea ? "Guardar cambios" : "Crear tarea"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="titulo" etiqueta="Título" error={error("titulo")} className="sm:col-span-2">
          <Input {...aria("titulo", error("titulo"))} className="h-10" placeholder="Ej. Presentar escrito de apelación" {...register("titulo")} />
        </Campo>
        <Campo id="descripcion" etiqueta="Descripción" opcional error={error("descripcion")} className="sm:col-span-2">
          <Textarea {...aria("descripcion", error("descripcion"))} rows={2} {...register("descripcion")} />
        </Campo>
        <Campo id="asignadoAId" etiqueta="Asignada a" error={error("asignadoAId")}>
          <SelectControlado
            control={control}
            nombre="asignadoAId"
            opciones={asignables.map((u) => ({ valor: u.id, etiqueta: u.nombre, detalle: NOMBRES_ROL[u.rol] }))}
            error={error("asignadoAId")}
          />
        </Campo>
        <Campo id="fechaLimite" etiqueta="Fecha límite" error={error("fechaLimite")}>
          <Input {...aria("fechaLimite", error("fechaLimite"))} type="date" className="h-10" {...register("fechaLimite")} />
        </Campo>
        <Campo id="prioridad" etiqueta="Prioridad" error={error("prioridad")}>
          <SelectControlado control={control} nombre="prioridad" opciones={opciones(PRIORIDADES_TAREA)} error={error("prioridad")} />
        </Campo>
        <Campo id="estado" etiqueta="Estado" error={error("estado")}>
          <SelectControlado control={control} nombre="estado" opciones={opciones(ESTADOS_TAREA)} error={error("estado")} />
        </Campo>
        <Campo id="expedienteId" etiqueta="Expediente relacionado" opcional error={error("expedienteId")} className="sm:col-span-2">
          <SelectControlado
            control={control}
            nombre="expedienteId"
            opciones={[{ valor: "", etiqueta: "Ninguno" }, ...expedientes.map((e) => ({ valor: e.id, etiqueta: e.codigo, detalle: e.cliente }))]}
            placeholder="Ninguno"
            error={error("expedienteId")}
          />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function BotonNuevaTarea(props: {
  usuarios: UsuarioSeleccion[];
  expedientes: ExpedienteSeleccion[];
  usuarioActual: string;
  conAcceso: Record<string, string[]>;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button size="lg" onClick={() => setAbierto(true)}>
        <ListPlus aria-hidden /> Nueva tarea
      </Button>
      {abierto && <FormularioTarea {...props} alCerrar={() => setAbierto(false)} />}
    </>
  );
}
