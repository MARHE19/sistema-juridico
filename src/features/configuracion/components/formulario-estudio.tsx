"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { guardarConfiguracion } from "../acciones";
import { esquemaEstudio, type EntradaEstudio } from "../esquemas";

type Valores = { [K in keyof EntradaEstudio]-?: string };

export function FormularioEstudio({ inicial }: { inicial: Valores }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(guardarConfiguracion);
  const { register, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaEstudio) as unknown as Resolver<Valores>,
    defaultValues: inicial,
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="grid gap-4 md:grid-cols-2">
      <Campo id="nombre" etiqueta="Nombre del estudio" error={error("nombre")} className="md:col-span-2" ayuda="Aparece en el membrete de los reportes y en los correos.">
        <Input {...aria("nombre", error("nombre"))} className="h-10" {...register("nombre")} />
      </Campo>
      <Campo id="ruc" etiqueta="RUC" opcional error={error("ruc")}>
        <Input {...aria("ruc", error("ruc"))} inputMode="numeric" className="h-10 font-mono" {...register("ruc")} />
      </Campo>
      <Campo id="telefono" etiqueta="Teléfono" opcional error={error("telefono")}>
        <Input {...aria("telefono", error("telefono"))} className="h-10" {...register("telefono")} />
      </Campo>
      <Campo id="direccion" etiqueta="Dirección" opcional error={error("direccion")}>
        <Input {...aria("direccion", error("direccion"))} className="h-10" {...register("direccion")} />
      </Campo>
      <Campo id="email" etiqueta="Correo de contacto" opcional error={error("email")}>
        <Input {...aria("email", error("email"))} type="email" className="h-10" {...register("email")} />
      </Campo>
      <Campo id="tamanoMaxArchivoMb" etiqueta="Tamaño máximo de archivo (MB)" error={error("tamanoMaxArchivoMb")} ayuda="Entre 1 y 20 MB.">
        <Input {...aria("tamanoMaxArchivoMb", error("tamanoMaxArchivoMb"))} inputMode="numeric" className="h-10" {...register("tamanoMaxArchivoMb")} />
      </Campo>
      <Campo id="diasAnticipacionAlerta" etiqueta="Aviso de audiencias (días antes)" error={error("diasAnticipacionAlerta")} ayuda="Entre 1 y 7 días.">
        <Input {...aria("diasAnticipacionAlerta", error("diasAnticipacionAlerta"))} inputMode="numeric" className="h-10" {...register("diasAnticipacionAlerta")} />
      </Campo>
      <div className="md:col-span-2">
        <Button type="submit" disabled={pendiente}>
          {pendiente && <Loader2 className="animate-spin" aria-hidden />}
          Guardar configuración
        </Button>
      </div>
    </form>
  );
}
