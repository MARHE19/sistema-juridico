"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Marca } from "@/components/marca";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { NOMBRES_ROL, tienePermiso } from "@/lib/permisos";
import type { UsuarioActual } from "@/lib/sesion";

import { iniciales } from "./iniciales";
import { NAVEGACION } from "./navegacion";

export function BarraLateral({
  usuario,
  audienciasProximas,
}: {
  usuario: UsuarioActual;
  audienciasProximas: number;
}) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  // La interfaz solo muestra lo que el rol puede usar; el servidor igual lo verifica.
  const grupos = NAVEGACION.map((g) => ({
    ...g,
    items: g.items.filter((i) => tienePermiso(usuario.rol, i.permiso)),
  })).filter((g) => g.items.length > 0);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4">
        <Marca invertida className="group-data-[collapsible=icon]:hidden" />
      </SidebarHeader>

      <SidebarContent>
        {grupos.map((grupo) => (
          <SidebarGroup key={grupo.titulo}>
            <SidebarGroupLabel className="text-sidebar-foreground/60">{grupo.titulo}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {grupo.items.map((item) => {
                  const activo = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={activo}
                        tooltip={item.titulo}
                        className="h-10"
                        render={
                          <Link
                            href={item.href}
                            aria-current={activo ? "page" : undefined}
                            onClick={() => isMobile && setOpenMobile(false)}
                          />
                        }
                      >
                        <item.icono aria-hidden />
                        <span>{item.titulo}</span>
                      </SidebarMenuButton>
                      {item.href === "/audiencias" && audienciasProximas > 0 && (
                        <SidebarMenuBadge
                          className="bg-sello text-sello-foreground"
                          aria-label={`${audienciasProximas} audiencias en los próximos 2 días`}
                        >
                          {audienciasProximas}
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <div className="flex items-center gap-3 rounded-lg bg-sidebar-accent p-2.5 group-data-[collapsible=icon]:hidden">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#3a4d7a] text-xs font-bold text-white">
            {iniciales(usuario.nombre)}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-semibold text-white">{usuario.nombre}</div>
            <div className="text-xs text-sidebar-foreground/75">{NOMBRES_ROL[usuario.rol]}</div>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
