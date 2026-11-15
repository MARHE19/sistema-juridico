"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { Button } from "@/components/ui/button";

import { eliminarCliente } from "../acciones";

export function EliminarCliente({ id, nombre }: { id: string; nombre: string }) {
  const router = useRouter();
  return (
    <ConfirmarAccion
      disparador={
        <Button variant="destructive" size="lg">
          <Trash2 aria-hidden /> Eliminar
        </Button>
      }
      titulo={`¿Eliminar a ${nombre}?`}
      descripcion="Solo se puede eliminar un cliente sin expedientes vigentes. Es un borrado lógico y queda registrado en la auditoría."
      accion={() => eliminarCliente(id)}
      alTerminar={() => router.push("/clientes")}
    />
  );
}
