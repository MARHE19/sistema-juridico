import {
  CalendarClock,
  CalendarDays,
  ChartColumn,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { Permiso } from "@/lib/permisos";

export type ItemNavegacion = {
  titulo: string;
  href: string;
  icono: LucideIcon;
  permiso: Permiso;
};

export type GrupoNavegacion = { titulo: string; items: ItemNavegacion[] };

/** Módulos del sidebar. Cada uno declara el permiso que exige para verse. */
export const NAVEGACION: GrupoNavegacion[] = [
  {
    titulo: "Principal",
    items: [{ titulo: "Dashboard", href: "/dashboard", icono: LayoutDashboard, permiso: "dashboard:ver" }],
  },
  {
    titulo: "Gestión",
    items: [
      { titulo: "Clientes", href: "/clientes", icono: Users, permiso: "clientes:ver" },
      { titulo: "Expedientes", href: "/expedientes", icono: FolderOpen, permiso: "expedientes:ver" },
      { titulo: "Audiencias", href: "/audiencias", icono: CalendarClock, permiso: "audiencias:ver" },
      { titulo: "Pagos", href: "/pagos", icono: Wallet, permiso: "pagos:ver" },
      { titulo: "Documentos", href: "/documentos", icono: FileText, permiso: "documentos:ver" },
      { titulo: "Tareas", href: "/tareas", icono: ListChecks, permiso: "tareas:ver" },
    ],
  },
  {
    titulo: "Seguimiento",
    items: [
      { titulo: "Calendario", href: "/calendario", icono: CalendarDays, permiso: "calendario:ver" },
      { titulo: "Reportes", href: "/reportes", icono: ChartColumn, permiso: "reportes:ver" },
    ],
  },
  {
    titulo: "Administración",
    items: [
      { titulo: "Usuarios", href: "/usuarios", icono: ShieldCheck, permiso: "usuarios:gestionar" },
      { titulo: "Configuración", href: "/configuracion", icono: Settings, permiso: "cuenta:cambiarContrasena" },
    ],
  },
];

/** Título del módulo actual para el encabezado (según la ruta). */
export function tituloDeRuta(pathname: string): string {
  for (const grupo of NAVEGACION) {
    for (const item of grupo.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return item.titulo;
    }
  }
  return "";
}
