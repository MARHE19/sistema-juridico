"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { Button, buttonVariants } from "@/components/ui/button";

import { eliminarExpediente } from "../acciones";

export function AccionesExpediente({
  id,
  codigo,
  puedeEditar,
  puedeEliminar,
}: {
  id: string;
  codigo: string;
  puedeEditar: boolean;
  puedeEliminar: boolean;
}) {
  const router = useRouter();

  return (
    <>
      {puedeEditar && (
        <Link href={`/expedientes/${id}/editar`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Pencil aria-hidden /> Editar
        </Link>
      )}
      {puedeEliminar && (
        <ConfirmarAccion
          disparador={
            <Button variant="destructive" size="lg">
              <Trash2 aria-hidden /> Eliminar
            </Button>
          }
          titulo={`¿Eliminar el expediente ${codigo}?`}
          descripcion={
            <>
              El expediente dejará de mostrarse junto con sus partes, audiencias, resoluciones, documentos y pagos.
              Es un <b>borrado lógico</b>: la información se conserva y la acción queda registrada en la auditoría.
            </>
          }
          accion={() => eliminarExpediente(id)}
          alTerminar={() => router.push("/expedientes")}
        />
      )}
    </>
  );
}
