"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export type SeccionConfiguracion = { href: string; titulo: string };

/** Pestañas de Configuración (solo las secciones que el rol puede usar). */
export function NavegacionConfiguracion({ secciones }: { secciones: SeccionConfiguracion[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones de configuración" className="-mx-1 overflow-x-auto px-1">
      <ul className="flex w-max gap-1 rounded-lg bg-muted p-1">
        {secciones.map((s) => {
          const activa = s.href === "/configuracion" ? ruta === s.href : ruta.startsWith(s.href);
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={activa ? "page" : undefined}
                className={cn(
                  "block rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
                  activa && "bg-card text-foreground shadow-sm",
                )}
              >
                {s.titulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
