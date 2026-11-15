import { Scale } from "lucide-react";

import { cn } from "@/lib/utils";

/** Sello y nombre del estudio (como en el prototipo). */
export function Marca({
  subtitulo = "Estudio Jurídico",
  invertida = false,
  className,
}: {
  subtitulo?: string;
  invertida?: boolean; // texto claro sobre la barra lateral oscura
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-sello text-sello-foreground">
        <Scale className="size-5" aria-hidden />
      </div>
      <div className="min-w-0 leading-tight">
        <div className={cn("font-heading text-lg font-bold", invertida ? "text-white" : "text-foreground")}>
          García Ruiz
        </div>
        <div className={cn("truncate text-xs", invertida ? "text-sidebar-foreground/75" : "text-muted-foreground")}>
          {subtitulo}
        </div>
      </div>
    </div>
  );
}
