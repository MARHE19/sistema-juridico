"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { iniciarSesion } from "../acciones";
import { esquemaInicioSesion } from "../esquemas";

type Entrada = z.input<typeof esquemaInicioSesion>;
type Salida = z.output<typeof esquemaInicioSesion>;

// Colores fijos del diseño del login (no dependen del tema claro/oscuro del panel).
// Alto 52px y texto de 16px para que iOS no haga zoom al enfocar.
const claseInput =
  "h-13 w-full rounded-xl border border-[#CDD2DC] bg-white px-4 text-base text-[#0E1C44] transition-colors placeholder:text-[#8A92A6] focus-visible:border-[#1E40AF] focus-visible:outline-2 focus-visible:outline-[#1E40AF] aria-invalid:border-[#B42318]";

export function FormularioInicioSesion({ callbackUrl }: { callbackUrl?: string }) {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, {});
  const [verContrasena, setVerContrasena] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaInicioSesion),
    defaultValues: { email: "", password: "" },
  });

  // Validación en el cliente primero; el servidor vuelve a validar todo.
  const enviar = handleSubmit((datos) => {
    const formData = new FormData();
    formData.set("email", datos.email);
    formData.set("password", datos.password);
    if (callbackUrl) formData.set("callbackUrl", callbackUrl);
    startTransition(() => accion(formData));
  });

  const errorEmail = errors.email?.message ?? estado.errores?.email?.[0];
  const errorPassword = errors.password?.message ?? estado.errores?.password?.[0];

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5 lg:gap-[clamp(14px,2.4dvh,20px)]">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-sm font-semibold">
          Correo institucional
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          autoFocus
          placeholder="usuario@garciaruiz.test"
          className={claseInput}
          aria-invalid={Boolean(errorEmail)}
          aria-describedby={errorEmail ? "email-error" : undefined}
          {...register("email")}
        />
        {errorEmail && (
          <p id="email-error" className="text-sm font-medium text-[#B42318]">
            {errorEmail}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-sm font-semibold">
          Contraseña
        </label>
        <div className="relative">
          <input
            id="password"
            type={verContrasena ? "text" : "password"}
            autoComplete="current-password"
            className={`${claseInput} pr-14`}
            aria-invalid={Boolean(errorPassword)}
            aria-describedby={errorPassword ? "password-error" : undefined}
            {...register("password")}
          />
          <button
            type="button"
            className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-[#4B5468] transition-colors hover:bg-[#F3F4F7] hover:text-[#0E1C44] focus-visible:outline-2 focus-visible:outline-[#1E40AF]"
            onClick={() => setVerContrasena((v) => !v)}
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {verContrasena ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
        {errorPassword && (
          <p id="password-error" className="text-sm font-medium text-[#B42318]">
            {errorPassword}
          </p>
        )}
      </div>

      {estado.mensaje && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#F4C7C3] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{estado.mensaje}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={pendiente}
        className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#1E40AF] text-base font-semibold text-white transition-colors hover:bg-[#172F80] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pendiente && <Loader2 className="size-5 animate-spin" aria-hidden />}
        {pendiente ? "Verificando…" : "Ingresar"}
      </button>
    </form>
  );
}
