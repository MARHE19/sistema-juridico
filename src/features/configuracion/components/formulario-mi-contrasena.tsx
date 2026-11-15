"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { esquemaCambiarMiContrasena, type EntradaCambiarMiContrasena } from "@/features/usuarios/esquemas";

import { cambiarMiContrasena } from "../acciones";

type Valores = { [K in keyof EntradaCambiarMiContrasena]-?: string };

export function FormularioMiContrasena() {
  const { register, handleSubmit, formState, reset } = useForm<Valores>({
    resolver: zodResolver(esquemaCambiarMiContrasena) as unknown as Resolver<Valores>,
    defaultValues: { actual: "", contrasena: "", confirmacion: "" },
  });
  const { enviar, pendiente, errorServidor } = useAccionFormulario(cambiarMiContrasena, () => reset());
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="grid max-w-xl gap-4 sm:grid-cols-2">
      <Campo id="actual" etiqueta="Contraseña actual" error={error("actual")} className="sm:col-span-2">
        <Input {...aria("actual", error("actual"))} type="password" autoComplete="current-password" className="h-10" {...register("actual")} />
      </Campo>
      <Campo id="contrasena" etiqueta="Nueva contraseña" error={error("contrasena")} ayuda="Mínimo 10 caracteres, con letras y números.">
        <Input {...aria("contrasena", error("contrasena"))} type="password" autoComplete="new-password" className="h-10" {...register("contrasena")} />
      </Campo>
      <Campo id="confirmacion" etiqueta="Confirmar nueva contraseña" error={error("confirmacion")}>
        <Input {...aria("confirmacion", error("confirmacion"))} type="password" autoComplete="new-password" className="h-10" {...register("confirmacion")} />
      </Campo>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pendiente}>
          {pendiente && <Loader2 className="animate-spin" aria-hidden />}
          Cambiar contraseña
        </Button>
      </div>
    </form>
  );
}
