"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Error inesperado en una pantalla del panel. No muestra detalles técnicos al usuario. */
export default function ErrorPanel({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto mt-10 w-full max-w-lg">
      <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-alerta-fondo text-alerta">
          <AlertTriangle className="size-7" aria-hidden />
        </div>
        <h1 className="font-heading text-2xl font-bold">Algo salió mal</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          No se pudo cargar esta pantalla. Intenta de nuevo; si el problema continúa, avisa al administrador
          {error.digest ? ` indicando el código ${error.digest}` : ""}.
        </p>
        <Button onClick={reset}>Reintentar</Button>
      </CardContent>
    </Card>
  );
}
