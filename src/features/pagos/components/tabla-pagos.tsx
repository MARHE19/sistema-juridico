"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ClienteSeleccion, ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { CONCEPTOS_PAGO, METODOS_PAGO } from "@/lib/etiquetas";
import { fechaDia, soles } from "@/lib/formato";

import { eliminarPago } from "../acciones";
import { FormularioPago, type PagoEditable } from "./formulario-pago";

export type FilaPagoUI = PagoEditable & {
  cliente: { nombre: string };
  expediente: { id: string; codigo: string; deletedAt: Date | null } | null;
  registradoPor: { nombre: string };
  /** Permisos de ESTE usuario en esta fila (según su relación con el expediente). */
  permisos: { editar: boolean; eliminar: boolean };
};

export function TablaPagos({
  filas,
  clientes,
  expedientes,
  permitirSinExpediente,
  hayFiltros,
}: {
  filas: FilaPagoUI[];
  clientes: ClienteSeleccion[];
  expedientes: ExpedienteSeleccion[];
  permitirSinExpediente: boolean;
  hayFiltros: boolean;
}) {
  const [editando, setEditando] = useState<PagoEditable | null>(null);
  if (filas.length === 0) {
    return <EstadoVacio titulo={hayFiltros ? "No hay pagos con esos filtros." : "Aún no hay pagos registrados."} />;
  }
  const conAcciones = filas.some((f) => f.permisos.editar || f.permisos.eliminar);

  return (
    <>
      <div className="-mx-1 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Expediente</TableHead>
              <TableHead className="hidden md:table-cell">Concepto</TableHead>
              <TableHead className="hidden sm:table-cell">Método</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              {conAcciones && <TableHead className="w-20" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="whitespace-nowrap">{fechaDia(p.fecha)}</TableCell>
                <TableCell className="font-medium">{p.cliente.nombre}</TableCell>
                <TableCell>
                  {p.expediente && !p.expediente.deletedAt ? (
                    <Link href={`/expedientes/${p.expediente.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                      {p.expediente.codigo}
                    </Link>
                  ) : (
                    <span className="text-xs text-muted-foreground">Sin expediente</span>
                  )}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <Insignia tono={p.concepto === "HONORARIOS" ? "info" : "neutro"}>{CONCEPTOS_PAGO[p.concepto]}</Insignia>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {METODOS_PAGO[p.metodo]}
                  {p.numeroOperacion && <span className="block font-mono text-xs text-muted-foreground">{p.numeroOperacion}</span>}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{soles(p.monto)}</TableCell>
                {conAcciones && (
                  <TableCell className="text-right whitespace-nowrap">
                    {p.permisos.editar && (
                      <Button variant="ghost" size="icon" aria-label="Editar pago" onClick={() => setEditando(p)}>
                        <Pencil aria-hidden />
                      </Button>
                    )}
                    {p.permisos.eliminar && (
                      <ConfirmarAccion
                        disparador={
                          <Button variant="ghost" size="icon" className="text-destructive" aria-label="Eliminar pago">
                            <Trash2 aria-hidden />
                          </Button>
                        }
                        titulo="¿Eliminar este pago?"
                        descripcion={`${soles(p.monto)} de ${p.cliente.nombre} del ${fechaDia(p.fecha)}. El saldo del expediente se recalcula y el cambio queda en la auditoría.`}
                        accion={() => eliminarPago(p.id)}
                      />
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editando && (
        <FormularioPago
          pago={editando}
          clientes={clientes}
          expedientes={expedientes}
          permitirSinExpediente={permitirSinExpediente}
          alCerrar={() => setEditando(null)}
        />
      )}
    </>
  );
}
