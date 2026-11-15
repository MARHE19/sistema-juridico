import { cn } from "@/lib/utils";

/** Tarjeta de indicador (patrón del prototipo: etiqueta, valor grande, nota). */
export function TarjetaKpi({
  etiqueta,
  valor,
  nota,
  icono: Icono,
  destacado,
}: {
  etiqueta: string;
  valor: React.ReactNode;
  nota?: React.ReactNode;
  icono?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  destacado?: "peligro" | "exito";
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{etiqueta}</span>
        {Icono && <Icono className="size-4 text-muted-foreground" aria-hidden />}
      </div>
      <span
        className={cn(
          "text-2xl font-bold tracking-tight tabular-nums",
          destacado === "peligro" && "text-peligro",
          destacado === "exito" && "text-exito",
        )}
      >
        {valor}
      </span>
      {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
    </div>
  );
}
