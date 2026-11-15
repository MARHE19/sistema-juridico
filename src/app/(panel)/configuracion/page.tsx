import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormularioMiContrasena } from "@/features/configuracion/components/formulario-mi-contrasena";
import { NOMBRES_ROL } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/sesion";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function PaginaMiCuenta() {
  const usuario = await requerirUsuario();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle>Mi cuenta</CardTitle>
          <CardDescription>Tus datos los actualiza el Administrador.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd className="font-medium">{usuario.nombre}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Correo</dt><dd className="font-medium">{usuario.email}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Rol</dt><dd className="font-medium">{NOMBRES_ROL[usuario.rol]}</dd></div>
          </dl>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Cambiar contraseña</CardTitle>
          <CardDescription>Al cambiarla se cierran tus sesiones en otros dispositivos.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormularioMiContrasena />
        </CardContent>
      </Card>
    </div>
  );
}
