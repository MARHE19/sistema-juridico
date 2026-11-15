"use client";

import { Loader2, Mail } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { enviarAlertasAhora } from "../acciones";
import type { ResultadoAlertas } from "../alertas";

const TONO = { enviada: "exito", simulada: "info", fallida: "peligro" } as const;

/** Ejecuta las alertas manualmente y muestra el detalle de lo enviado. */
export function EnviarAlertas() {
  const [pendiente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ mensaje: string; datos: ResultadoAlertas } | null>(null);

  const ejecutar = () =>
    iniciar(async () => {
      const r = await enviarAlertasAhora();
      if (r.resultado && r.resultado.detalle.length > 0) setResultado({ mensaje: r.mensaje ?? "", datos: r.resultado });
      else if (r.ok) toast.info(r.mensaje);
      else toast.error(r.mensaje);
    });

  return (
    <>
      <Button variant="outline" size="lg" onClick={ejecutar} disabled={pendiente}>
        {pendiente ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
        Enviar alertas ahora
      </Button>
      <Dialog open={resultado !== null} onOpenChange={(a) => !a && setResultado(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Recordatorios de audiencia</DialogTitle>
            <DialogDescription>{resultado?.mensaje}</DialogDescription>
          </DialogHeader>
          <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
            {resultado?.datos.detalle.map((d, i) => (
              <li key={i} className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <b>{d.audiencia}</b>
                  <Insignia tono={TONO[d.estado]}>{d.estado}</Insignia>
                </div>
                <span className="text-xs text-muted-foreground">
                  Para <b className="text-foreground">{d.para}</b> · Exp. <span className="font-mono">{d.expediente}</span> · {d.fecha}
                </span>
              </li>
            ))}
          </ul>
          {resultado?.datos.simulado && (
            <p className="text-xs text-muted-foreground">
              Para enviarlos de verdad, completa las variables SMTP_* del archivo .env y reinicia el servidor.
            </p>
          )}
          <DialogFooter>
            <Button onClick={() => setResultado(null)}>Entendido</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
