"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Diálogo con encabezado y botones estándar para un formulario. */
export function DialogoFormulario({
  abierto,
  alCerrar,
  titulo,
  descripcion,
  alEnviar,
  pendiente,
  textoEnviar = "Guardar",
  ancho = "sm:max-w-lg",
  children,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  descripcion?: string;
  alEnviar: React.FormEventHandler<HTMLFormElement>;
  pendiente: boolean;
  textoEnviar?: string;
  ancho?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={abierto} onOpenChange={(a) => !a && alCerrar()}>
      <DialogContent className={`max-h-[90svh] overflow-y-auto ${ancho}`}>
        <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
          </DialogHeader>
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={alCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pendiente}>
              {pendiente && <Loader2 className="animate-spin" aria-hidden />}
              {textoEnviar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
