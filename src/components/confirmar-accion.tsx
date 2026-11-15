"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { EstadoFormulario } from "@/lib/errores";

/**
 * Diálogo de confirmación para acciones destructivas. Ejecuta la server
 * action, muestra el resultado y llama a `alTerminar` si salió bien.
 */
export function ConfirmarAccion({
  disparador,
  titulo,
  descripcion,
  textoConfirmar = "Eliminar",
  variante = "destructive",
  accion,
  alTerminar,
}: {
  disparador: React.ReactElement;
  titulo: string;
  descripcion: React.ReactNode;
  textoConfirmar?: string;
  variante?: "destructive" | "default";
  accion: () => Promise<EstadoFormulario>;
  alTerminar?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const confirmar = () =>
    iniciar(async () => {
      const resultado = await accion();
      if (resultado.ok) {
        toast.success(resultado.mensaje ?? "Listo.");
        setAbierto(false);
        alTerminar?.();
      } else {
        toast.error(resultado.mensaje ?? "No se pudo completar la acción.");
      }
    });

  return (
    <AlertDialog open={abierto} onOpenChange={setAbierto}>
      <AlertDialogTrigger render={disparador} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendiente}>Cancelar</AlertDialogCancel>
          <Button variant={variante} onClick={confirmar} disabled={pendiente}>
            {pendiente && <Loader2 className="animate-spin" aria-hidden />}
            {textoConfirmar}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
