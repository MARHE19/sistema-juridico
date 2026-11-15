"use client";

import { Loader2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { CampoSelect, type Opcion } from "@/components/formulario/campo-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Hook que lee y escribe filtros en la URL (?q=&estado=&pagina=).
 * El servidor lee esos parámetros y consulta solo la página pedida.
 * Cambiar un filtro siempre vuelve a la página 1.
 */
function useFiltrosUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const parametros = useSearchParams();
  const [pendiente, iniciar] = useTransition();

  const cambiar = (cambios: Record<string, string | undefined>) => {
    const nuevos = new URLSearchParams(parametros.toString());
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor) nuevos.set(clave, valor);
      else nuevos.delete(clave);
    }
    nuevos.delete("pagina");
    const consulta = nuevos.toString();
    iniciar(() => router.replace(consulta ? `${pathname}?${consulta}` : pathname, { scroll: false }));
  };

  return { parametros, cambiar, pendiente };
}

export type DefinicionFiltro = { nombre: string; etiqueta: string; opciones: Opcion[]; todos?: string };

/** Barra de búsqueda (con espera de 350 ms) + filtros desplegables. */
export function FiltrosUrl({
  placeholderBusqueda,
  filtros,
}: {
  placeholderBusqueda: string;
  filtros: DefinicionFiltro[];
}) {
  const { parametros, cambiar, pendiente } = useFiltrosUrl();
  const qActual = parametros.get("q") ?? "";
  const [texto, setTexto] = useState(qActual);
  const ultimoEnviado = useRef(qActual);

  useEffect(() => {
    if (texto.trim() === ultimoEnviado.current) return;
    const temporizador = setTimeout(() => {
      ultimoEnviado.current = texto.trim();
      cambiar({ q: texto.trim() || undefined });
    }, 350);
    return () => clearTimeout(temporizador);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `cambiar` cambia en cada render
  }, [texto]);

  const hayFiltros = Boolean(qActual) || filtros.some((f) => parametros.get(f.nombre));

  return (
    <div role="search" className="grid gap-3 md:grid-cols-[minmax(0,2fr)_repeat(var(--n),minmax(0,1fr))_auto]" style={{ "--n": filtros.length } as React.CSSProperties}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filtro-q" className="text-[0.8rem] font-semibold">
          Buscar
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="filtro-q"
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={placeholderBusqueda}
            className="h-10 bg-card pl-9"
            maxLength={100}
          />
          {pendiente && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Buscando" />
          )}
        </div>
      </div>

      {filtros.map((f) => (
        <div key={f.nombre} className="flex flex-col gap-1.5">
          <Label htmlFor={`filtro-${f.nombre}`} className="text-[0.8rem] font-semibold">
            {f.etiqueta}
          </Label>
          <CampoSelect
            id={`filtro-${f.nombre}`}
            opciones={[{ valor: "__todos", etiqueta: f.todos ?? "Todos" }, ...f.opciones]}
            valor={parametros.get(f.nombre) ?? "__todos"}
            alCambiar={(v) => cambiar({ [f.nombre]: v === "__todos" ? undefined : v })}
          />
        </div>
      ))}

      <div className="flex items-end">
        <Button
          variant="ghost"
          className="h-10"
          disabled={!hayFiltros}
          onClick={() => {
            setTexto("");
            ultimoEnviado.current = "";
            cambiar({ q: undefined, ...Object.fromEntries(filtros.map((f) => [f.nombre, undefined])) });
          }}
        >
          <X aria-hidden /> Limpiar
        </Button>
      </div>
    </div>
  );
}
