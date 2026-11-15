import type { Tono } from "@/lib/etiquetas";
import { cn } from "@/lib/utils";

const TONOS: Record<Tono, string> = {
  info: "bg-info-fondo text-info",
  alerta: "bg-alerta-fondo text-alerta",
  violeta: "bg-violeta-fondo text-violeta",
  exito: "bg-exito-fondo text-exito",
  peligro: "bg-peligro-fondo text-peligro",
  neutro: "bg-muted text-muted-foreground",
};

/** Píldora de estado con los colores del prototipo. */
export function Insignia({ tono, children, className }: { tono: Tono; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONOS[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}
