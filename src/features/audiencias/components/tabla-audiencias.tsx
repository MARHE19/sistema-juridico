"use client";

import { BellRing, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import type { ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { ESTADOS_AUDIENCIA, MODALIDADES_AUDIENCIA } from "@/lib/etiquetas";
import { diasDesdeHoy, horaLima, partesFechaHoraLima } from "@/lib/formato";
import { cn } from "@/lib/utils";

import { eliminarAudiencia } from "../acciones";
import { FormularioAudiencia, type AudienciaEditable } from "./formulario-audiencia";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export type FilaAudienciaUI = AudienciaEditable & {
  alertaEnviadaAt: Date | null;
  /** Permisos de ESTE usuario en esta fila (según su relación con el expediente). */
  permisos: { editar: boolean; eliminar: boolean };
  expediente: { id: string; codigo: string; cliente: { nombre: string }; juzgado: { nombre: string }; abogadoResponsable: { nombre: string } };
};

/** Lista de audiencias con el bloque de fecha del prototipo y acciones por fila. */
export function TablaAudiencias({
  filas,
  expedientes,
  vacio = "No hay audiencias con esos filtros.",
}: {
  filas: FilaAudienciaUI[];
  expedientes: ExpedienteSeleccion[];
  vacio?: string;
}) {
  const [editando, setEditando] = useState<AudienciaEditable | null>(null);
  if (filas.length === 0) return <EstadoVacio titulo={vacio} />;

  return (
    <>
      <ul className="flex flex-col">
        {filas.map((a) => {
          const { fecha } = partesFechaHoraLima(a.fechaHora);
          const dias = diasDesdeHoy(a.fechaHora);
          const programada = a.estado === "PROGRAMADA";
          const pronto = programada && dias >= 0 && dias <= 2;
          return (
            <li key={a.id} className="flex items-start gap-4 border-t py-3.5 first:border-t-0">
              <div
                className={cn(
                  "flex w-14 shrink-0 flex-col items-center rounded-xl py-1.5",
                  pronto ? "bg-alerta-fondo text-alerta" : "bg-muted text-foreground",
                )}
                aria-hidden
              >
                <small className="text-[0.68rem] font-bold uppercase">{MESES[Number(fecha.slice(5, 7)) - 1]}</small>
                <b className="text-xl leading-tight tabular-nums">{Number(fecha.slice(8, 10))}</b>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2 font-semibold">
                  {a.tipo}
                  {programada && dias === 0 && <Insignia tono="alerta">Hoy</Insignia>}
                  {programada && dias > 0 && dias <= 2 && <Insignia tono="alerta">En {dias} día{dias > 1 ? "s" : ""}</Insignia>}
                  {!programada && <Insignia tono={ESTADOS_AUDIENCIA[a.estado].tono}>{ESTADOS_AUDIENCIA[a.estado].etiqueta}</Insignia>}
                  {programada && a.alertaEnviadaAt && (
                    <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                      <BellRing className="size-3.5" aria-hidden /> recordatorio enviado
                    </span>
                  )}
                </div>
                <div className="text-sm">
                  <Link href={`/expedientes/${a.expediente.id}`} className="font-mono font-semibold text-primary hover:underline">
                    {a.expediente.codigo}
                  </Link>{" "}
                  · {a.expediente.cliente.nombre}
                </div>
                <div className="text-xs text-muted-foreground">
                  {horaLima(a.fechaHora)} · {MODALIDADES_AUDIENCIA[a.modalidad]} · {a.lugar} · {a.expediente.abogadoResponsable.nombre}
                </div>
                {a.resultado && <div className="text-xs text-muted-foreground italic">{a.resultado}</div>}
              </div>
              {(a.permisos.editar || a.permisos.eliminar) && (
                <div className="flex shrink-0">
                  {a.permisos.editar && (
                    <Button variant="ghost" size="icon" aria-label={`Editar ${a.tipo}`} onClick={() => setEditando(a)}>
                      <Pencil aria-hidden />
                    </Button>
                  )}
                  {a.permisos.eliminar && (
                    <ConfirmarAccion
                      disparador={
                        <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Eliminar ${a.tipo}`}>
                          <Trash2 aria-hidden />
                        </Button>
                      }
                      titulo="¿Eliminar esta audiencia?"
                      descripcion={`${a.tipo} del expediente ${a.expediente.codigo}. Queda registrado en la auditoría.`}
                      accion={() => eliminarAudiencia(a.id)}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {editando && <FormularioAudiencia audiencia={editando} expedientes={expedientes} alCerrar={() => setEditando(null)} />}
    </>
  );
}
