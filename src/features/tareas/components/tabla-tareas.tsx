"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { CampoSelect } from "@/components/formulario/campo-select";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ExpedienteSeleccion, UsuarioSeleccion } from "@/features/catalogos/consultas";
import { ESTADOS_TAREA, opciones, PRIORIDADES_TAREA } from "@/lib/etiquetas";
import { fechaDia, hoyEnLima } from "@/lib/formato";
import { cn } from "@/lib/utils";

import { cambiarEstadoTarea, eliminarTarea } from "../acciones";
import { FormularioTarea, type TareaEditable } from "./formulario-tarea";

export type FilaTareaUI = TareaEditable & {
  asignadoA: { nombre: string };
  creadoPor: { nombre: string };
  expediente: { id: string; codigo: string } | null;
};

/** Cambio rápido de estado desde la fila. */
function SelectorEstado({ tarea }: { tarea: FilaTareaUI }) {
  const [pendiente, iniciar] = useTransition();
  return (
    <CampoSelect
      opciones={opciones(ESTADOS_TAREA)}
      valor={tarea.estado}
      deshabilitado={pendiente}
      className="h-8 w-36"
      alCambiar={(estado) =>
        iniciar(async () => {
          const r = await cambiarEstadoTarea(tarea.id, estado);
          if (r.ok) toast.success(r.mensaje);
          else toast.error(r.mensaje);
        })
      }
    />
  );
}

export function TablaTareas({
  filas,
  usuarios,
  expedientes,
  usuarioActual,
  puedeEditar,
  puedeEliminar,
  hayFiltros,
}: {
  filas: FilaTareaUI[];
  usuarios: UsuarioSeleccion[];
  expedientes: ExpedienteSeleccion[];
  usuarioActual: string;
  puedeEditar: boolean;
  puedeEliminar: boolean;
  hayFiltros: boolean;
}) {
  const [editando, setEditando] = useState<TareaEditable | null>(null);
  if (filas.length === 0) return <EstadoVacio titulo={hayFiltros ? "No hay tareas con esos filtros." : "No hay tareas registradas."} />;
  const hoy = hoyEnLima();

  return (
    <>
      <div className="-mx-1 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tarea</TableHead>
              <TableHead className="hidden md:table-cell">Asignada a</TableHead>
              <TableHead>Fecha límite</TableHead>
              <TableHead className="hidden sm:table-cell">Prioridad</TableHead>
              <TableHead>Estado</TableHead>
              {(puedeEditar || puedeEliminar) && <TableHead className="w-20" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((t) => {
              const abierta = t.estado === "PENDIENTE" || t.estado === "EN_PROGRESO";
              const limite = t.fechaLimite.toISOString().slice(0, 10);
              const vencida = abierta && limite < hoy;
              const puedeCambiarEstado = puedeEditar || t.asignadoAId === usuarioActual;
              return (
                <TableRow key={t.id} className={cn(!abierta && "opacity-70")}>
                  <TableCell className="max-w-96 min-w-56 whitespace-normal">
                    <div className={cn("font-medium", t.estado === "COMPLETADA" && "line-through decoration-muted-foreground/60")}>{t.titulo}</div>
                    <div className="text-xs text-muted-foreground">
                      {t.expediente ? (
                        <Link href={`/expedientes/${t.expediente.id}`} className="font-mono font-semibold text-primary hover:underline">
                          {t.expediente.codigo}
                        </Link>
                      ) : (
                        "Sin expediente"
                      )}
                      {" · "}creada por {t.creadoPor.nombre}
                    </div>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap md:table-cell">
                    {t.asignadoA.nombre}
                    {t.asignadoAId === usuarioActual && <Insignia tono="info" className="ml-1.5">Yo</Insignia>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {fechaDia(t.fechaLimite)}
                    {vencida && <Insignia tono="peligro" className="ml-1.5">Vencida</Insignia>}
                    {abierta && limite === hoy && <Insignia tono="alerta" className="ml-1.5">Hoy</Insignia>}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Insignia tono={PRIORIDADES_TAREA[t.prioridad].tono}>{PRIORIDADES_TAREA[t.prioridad].etiqueta}</Insignia>
                  </TableCell>
                  <TableCell>
                    {puedeCambiarEstado ? (
                      <SelectorEstado tarea={t} />
                    ) : (
                      <Insignia tono={ESTADOS_TAREA[t.estado].tono}>{ESTADOS_TAREA[t.estado].etiqueta}</Insignia>
                    )}
                  </TableCell>
                  {(puedeEditar || puedeEliminar) && (
                    <TableCell className="text-right whitespace-nowrap">
                      {puedeEditar && (
                        <Button variant="ghost" size="icon" aria-label={`Editar ${t.titulo}`} onClick={() => setEditando(t)}>
                          <Pencil aria-hidden />
                        </Button>
                      )}
                      {puedeEliminar && (
                        <ConfirmarAccion
                          disparador={
                            <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Eliminar ${t.titulo}`}>
                              <Trash2 aria-hidden />
                            </Button>
                          }
                          titulo="¿Eliminar esta tarea?"
                          descripcion={`"${t.titulo}" dejará de mostrarse. Queda registrado en la auditoría.`}
                          accion={() => eliminarTarea(t.id)}
                        />
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {editando && (
        <FormularioTarea
          tarea={editando}
          usuarios={usuarios}
          expedientes={expedientes}
          usuarioActual={usuarioActual}
          alCerrar={() => setEditando(null)}
        />
      )}
    </>
  );
}
