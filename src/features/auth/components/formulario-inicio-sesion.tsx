"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { iniciarSesion } from "../acciones";
import { esquemaInicioSesion } from "../esquemas";

type Entrada = z.input<typeof esquemaInicioSesion>;
type Salida = z.output<typeof esquemaInicioSesion>;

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
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Correo institucional</Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          autoFocus
          placeholder="usuario@garciaruiz.test"
          className="h-11"
          aria-invalid={Boolean(errorEmail)}
          aria-describedby={errorEmail ? "email-error" : undefined}
          {...register("email")}
        />
        {errorEmail && (
          <p id="email-error" className="text-sm font-medium text-destructive">
            {errorEmail}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <div className="relative">
          <Input
            id="password"
            type={verContrasena ? "text" : "password"}
            autoComplete="current-password"
            className="h-11 pr-11"
            aria-invalid={Boolean(errorPassword)}
            aria-describedby={errorPassword ? "password-error" : undefined}
            {...register("password")}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
            onClick={() => setVerContrasena((v) => !v)}
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {verContrasena ? <EyeOff /> : <Eye />}
          </Button>
        </div>
        {errorPassword && (
          <p id="password-error" className="text-sm font-medium text-destructive">
            {errorPassword}
          </p>
        )}
      </div>

      {estado.mensaje && (
        <Alert variant="destructive" role="alert">
          <AlertCircle />
          <AlertDescription>{estado.mensaje}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" size="lg" className="h-11 text-sm font-semibold" disabled={pendiente}>
        {pendiente && <Loader2 className="animate-spin" aria-hidden />}
        {pendiente ? "Verificando…" : "Ingresar"}
      </Button>
    </form>
  );
}
