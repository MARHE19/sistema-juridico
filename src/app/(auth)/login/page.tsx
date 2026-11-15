import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Marca } from "@/components/marca";
import { FormularioInicioSesion } from "@/features/auth/components/formulario-inicio-sesion";
import { destinoSeguro } from "@/features/auth/esquemas";
import { obtenerUsuarioActual } from "@/lib/sesion";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function PaginaInicioSesion({ searchParams }: PageProps<"/login">) {
  const { callbackUrl } = await searchParams;
  const destino = destinoSeguro(callbackUrl);

  // Si ya hay una sesión válida, no tiene sentido mostrar el login.
  if (await obtenerUsuarioActual()) redirect(destino);

  return (
    <main className="grid min-h-svh place-items-center bg-background px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl border bg-card p-8 shadow-xl shadow-slate-900/10">
        <Marca subtitulo="Sistema de gestión de procesos judiciales" />
        <div>
          <h1 className="font-heading text-2xl font-bold">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-muted-foreground">Ingresa con tu cuenta del estudio.</p>
        </div>
        <FormularioInicioSesion callbackUrl={destino} />
        <p className="border-t pt-4 text-xs text-muted-foreground">
          ¿Olvidaste tu contraseña? Solicita al administrador del estudio que la restablezca.
        </p>
      </div>
    </main>
  );
}
