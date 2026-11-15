import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Paginación por enlaces (funciona sin JavaScript y conserva los filtros). */
export function Paginacion({
  ruta,
  parametros,
  pagina,
  totalPaginas,
  total,
  unidad = ["registro", "registros"],
}: {
  ruta: string;
  parametros: Record<string, string | undefined>;
  pagina: number;
  totalPaginas: number;
  total: number;
  unidad?: [string, string];
}) {
  const enlace = (p: number) => {
    const q = new URLSearchParams(
      Object.entries({ ...parametros, pagina: p > 1 ? String(p) : undefined }).filter(
        (e): e is [string, string] => Boolean(e[1]),
      ),
    ).toString();
    return q ? `${ruta}?${q}` : ruta;
  };
  const clase = (deshabilitado: boolean) =>
    cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8", deshabilitado && "pointer-events-none opacity-45");

  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">
        {total} {total === 1 ? unidad[0] : unidad[1]} · página {pagina} de {totalPaginas}
      </span>
      <div className="flex gap-2">
        <Link href={enlace(pagina - 1)} className={clase(pagina <= 1)} aria-disabled={pagina <= 1} scroll={false}>
          <ChevronLeft aria-hidden /> Anterior
        </Link>
        <Link
          href={enlace(pagina + 1)}
          className={clase(pagina >= totalPaginas)}
          aria-disabled={pagina >= totalPaginas}
          scroll={false}
        >
          Siguiente <ChevronRight aria-hidden />
        </Link>
      </div>
    </nav>
  );
}
