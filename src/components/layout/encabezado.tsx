"use client";

import { usePathname } from "next/navigation";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { UsuarioActual } from "@/lib/sesion";

import { MenuUsuario } from "./menu-usuario";
import { tituloDeRuta } from "./navegacion";
import { SelectorTema } from "./selector-tema";

export function Encabezado({ usuario }: { usuario: UsuarioActual }) {
  const titulo = tituloDeRuta(usePathname());

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <SidebarTrigger className="-ml-1" aria-label="Mostrar u ocultar menú" />
      <Separator orientation="vertical" className="mr-1 h-5" />
      <span className="truncate text-sm font-medium text-muted-foreground">{titulo}</span>
      <div className="ml-auto flex items-center gap-1">
        <SelectorTema />
        <MenuUsuario usuario={usuario} />
      </div>
    </header>
  );
}
