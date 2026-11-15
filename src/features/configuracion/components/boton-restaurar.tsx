"use client";

import { RotateCcw } from "lucide-react";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { Button } from "@/components/ui/button";

import { restaurarCliente, restaurarExpediente } from "../acciones";

export function BotonRestaurar({ tipo, id, nombre }: { tipo: "expediente" | "cliente"; id: string; nombre: string }) {
  return (
    <ConfirmarAccion
      disparador={
        <Button variant="outline" size="sm">
          <RotateCcw aria-hidden /> Restaurar
        </Button>
      }
      titulo={`¿Restaurar ${tipo === "expediente" ? "el expediente" : "al cliente"} ${nombre}?`}
      descripcion={
        tipo === "expediente"
          ? "Vuelven también las partes, audiencias, resoluciones, documentos y pagos que se eliminaron junto con él."
          : "El cliente volverá a aparecer en los listados y formularios."
      }
      textoConfirmar="Restaurar"
      variante="default"
      accion={() => (tipo === "expediente" ? restaurarExpediente(id) : restaurarCliente(id))}
    />
  );
}
