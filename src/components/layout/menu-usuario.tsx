"use client";

import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cerrarSesion } from "@/features/auth/acciones";
import { NOMBRES_ROL } from "@/lib/permisos";
import type { UsuarioActual } from "@/lib/sesion";

import { iniciales } from "./iniciales";

export function MenuUsuario({ usuario }: { usuario: UsuarioActual }) {
  const [saliendo, iniciarSalida] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-10 gap-2 px-2" aria-label="Menú de usuario" />}
      >
        <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {iniciales(usuario.nombre)}
        </span>
        <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">{usuario.nombre}</span>
        <ChevronDown className="hidden text-muted-foreground sm:block" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="truncate text-sm font-semibold text-foreground">{usuario.nombre}</span>
            <span className="truncate font-normal">{usuario.email}</span>
            <span className="font-normal">{NOMBRES_ROL[usuario.rol]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/configuracion" />}>
          <KeyRound aria-hidden /> Mi cuenta
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={saliendo}
          onClick={() => iniciarSalida(() => cerrarSesion())}
        >
          <LogOut aria-hidden /> {saliendo ? "Cerrando sesión…" : "Cerrar sesión"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
