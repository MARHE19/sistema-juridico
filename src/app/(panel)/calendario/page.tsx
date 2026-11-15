import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { desplazarMes, eventosDelMes, leerMes, type EventoCalendario } from "@/features/calendario/consultas";
import { hoyEnLima } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendario" };

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MAX_POR_DIA = 3;

function Chip({ e }: { e: EventoCalendario }) {
  const audiencia = e.tipo === "audiencia";
  return (
    <Link
      href={e.href}
      title={`${e.hora ? `${e.hora} · ` : ""}${e.titulo} — ${e.detalle}`}
      className={cn(
        "block truncate rounded px-1.5 py-0.5 text-[0.7rem] leading-tight font-medium hover:brightness-95",
        audiencia ? (e.estado === "PROGRAMADA" ? "bg-info-fondo text-info" : "bg-muted text-muted-foreground") : "bg-alerta-fondo text-alerta",
      )}
    >
      {e.hora && <span className="tabular-nums">{e.hora} </span>}
      {audiencia ? e.titulo : `☐ ${e.titulo}`}
    </Link>
  );
}

export default async function PaginaCalendario({ searchParams }: PageProps<"/calendario">) {
  await requerirPermiso("calendario:ver");
  const mes = leerMes((await searchParams).mes);
  const eventos = await eventosDelMes(mes);
  const hoy = hoyEnLima();

  const [anio, numMes] = mes.split("-").map(Number) as [number, number];
  const diasEnMes = new Date(Date.UTC(anio, numMes, 0)).getUTCDate();
  const desfase = (new Date(Date.UTC(anio, numMes - 1, 1)).getUTCDay() + 6) % 7; // semana empieza en lunes
  const porDia = new Map<string, EventoCalendario[]>();
  for (const e of eventos) porDia.set(e.dia, [...(porDia.get(e.dia) ?? []), e]);
  const celdas = [
    ...Array.from({ length: desfase }, () => null),
    ...Array.from({ length: diasEnMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`),
  ];
  const audienciasMes = eventos.filter((e) => e.tipo === "audiencia").length;

  return (
    <>
      <EncabezadoPagina
        titulo="Calendario"
        descripcion="Audiencias y vencimientos de tareas del mes."
        acciones={
          <nav aria-label="Cambiar de mes" className="flex items-center gap-1">
            <Link href={`/calendario?mes=${desplazarMes(mes, -1)}`} className={buttonVariants({ variant: "outline", size: "icon-lg" })} aria-label="Mes anterior">
              <ChevronLeft aria-hidden />
            </Link>
            <Link href="/calendario" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Hoy
            </Link>
            <Link href={`/calendario?mes=${desplazarMes(mes, 1)}`} className={buttonVariants({ variant: "outline", size: "icon-lg" })} aria-label="Mes siguiente">
              <ChevronRight aria-hidden />
            </Link>
          </nav>
        }
      />

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-heading text-xl">
            {MESES[numMes - 1]} {anio}
          </CardTitle>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-info" aria-hidden /> Audiencia programada</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-muted-foreground/40" aria-hidden /> Audiencia realizada u otra</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-alerta" aria-hidden /> Vencimiento de tarea</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Calendario de ${MESES[numMes - 1]} ${anio}`}>
            {DIAS.map((d) => (
              <div key={d} role="columnheader" className="py-1 text-center text-[0.7rem] font-bold text-muted-foreground uppercase">
                {d}
              </div>
            ))}
            {celdas.map((dia, i) => {
              if (!dia) return <div key={`vacio-${i}`} aria-hidden />;
              const lista = porDia.get(dia) ?? [];
              return (
                <div
                  key={dia}
                  role="gridcell"
                  aria-label={`${Number(dia.slice(8))}: ${lista.length} evento${lista.length === 1 ? "" : "s"}`}
                  className={cn(
                    "flex min-h-16 flex-col gap-0.5 rounded-lg bg-muted/40 p-1 sm:min-h-24",
                    dia === hoy && "ring-2 ring-primary ring-inset",
                  )}
                >
                  <span className={cn("px-0.5 text-xs tabular-nums", dia === hoy ? "font-bold text-primary" : "text-muted-foreground")}>
                    {Number(dia.slice(8))}
                  </span>
                  {/* En celular, solo puntos; en pantallas grandes, el detalle. */}
                  <div className="flex flex-wrap gap-0.5 sm:hidden" aria-hidden>
                    {lista.map((e) => (
                      <i key={e.id} className={cn("size-1.5 rounded-full", e.tipo === "audiencia" ? "bg-info" : "bg-alerta")} />
                    ))}
                  </div>
                  <div className="hidden flex-col gap-0.5 sm:flex">
                    {lista.slice(0, MAX_POR_DIA).map((e) => (
                      <Chip key={e.id} e={e} />
                    ))}
                    {lista.length > MAX_POR_DIA && (
                      <span className="px-1 text-[0.68rem] text-muted-foreground">+{lista.length - MAX_POR_DIA} más</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Agenda del mes · {audienciasMes} audiencia{audienciasMes === 1 ? "" : "s"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {eventos.length === 0 ? (
            <EstadoVacio titulo="No hay audiencias ni vencimientos este mes." />
          ) : (
            <ol className="flex flex-col">
              {[...porDia.entries()].map(([dia, lista]) => (
                <li key={dia} className="grid gap-2 border-t py-3 first:border-t-0 sm:grid-cols-[9rem_1fr]">
                  <div className={cn("text-sm font-semibold", dia === hoy && "text-primary")}>
                    {DIAS_LARGOS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} {Number(dia.slice(8))}
                    {dia === hoy && <span className="ml-1 text-xs font-normal">(hoy)</span>}
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {lista.map((e) => (
                      <li key={e.id} className="flex items-baseline gap-2 text-sm">
                        <span className="w-11 shrink-0 text-xs text-muted-foreground tabular-nums">{e.hora ?? "—"}</span>
                        <Link href={e.href} className="font-medium hover:text-primary hover:underline">
                          {e.tipo === "tarea" ? `Tarea: ${e.titulo}` : e.titulo}
                        </Link>
                        <span className="truncate text-xs text-muted-foreground">{e.detalle}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </>
  );
}
