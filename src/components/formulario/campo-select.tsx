"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type Opcion = { valor: string; etiqueta: string; detalle?: string };

/** Select de una opción, controlado (para react-hook-form y filtros). */
export function CampoSelect({
  id,
  opciones,
  valor,
  alCambiar,
  placeholder = "Selecciona…",
  deshabilitado,
  invalido,
  descritoPor,
  className,
}: {
  id?: string;
  opciones: Opcion[];
  valor: string;
  alCambiar: (valor: string) => void;
  placeholder?: string;
  deshabilitado?: boolean;
  invalido?: boolean;
  descritoPor?: string;
  className?: string;
}) {
  const etiquetas = Object.fromEntries(opciones.map((o) => [o.valor, o.etiqueta]));

  return (
    <Select
      items={etiquetas}
      value={valor === "" ? null : valor}
      onValueChange={(v) => alCambiar(typeof v === "string" ? v : "")}
      disabled={deshabilitado}
    >
      <SelectTrigger
        id={id}
        aria-invalid={invalido}
        aria-describedby={descritoPor}
        className={cn("h-10 w-full bg-card", className)}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-72">
        {opciones.map((o) => (
          <SelectItem key={o.valor} value={o.valor}>
            {o.etiqueta}
            {o.detalle && <span className="text-xs text-muted-foreground">{o.detalle}</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
