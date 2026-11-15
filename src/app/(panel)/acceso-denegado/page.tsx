import { ShieldX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NOMBRES_ROL } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/sesion";

export const metadata: Metadata = { title: "Acceso denegado" };

export default async function PaginaAccesoDenegado() {
  const usuario = await requerirUsuario();

  return (
    <Card className="mx-auto mt-10 w-full max-w-lg">
      <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-peligro-fondo text-peligro">
          <ShieldX className="size-7" aria-hidden />
        </div>
        <h1 className="font-heading text-2xl font-bold">Acceso denegado</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tu rol (<b>{NOMBRES_ROL[usuario.rol]}</b>) no tiene permiso para ver esta sección. Si crees que es un
          error, comunícate con el administrador del estudio.
        </p>
        <Link href="/dashboard" className={buttonVariants()}>
          Volver al dashboard
        </Link>
      </CardContent>
    </Card>
  );
}
