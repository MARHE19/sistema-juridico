"use client";

import { FileDown, FileSpreadsheet } from "lucide-react";
import { useState } from "react";

import { CampoSelect, type Opcion } from "@/components/formulario/campo-select";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type FiltroReporte =
  | { tipo: "select"; nombre: string; etiqueta: string; opciones: Opcion[]; todos?: string; requerido?: boolean }
  | { tipo: "fecha"; nombre: string; etiqueta: string; inicial?: string };

/** Tarjeta con los filtros de un reporte y sus enlaces de descarga (PDF / Excel). */
export function TarjetaReporte({
  reporte,
  titulo,
  descripcion,
  filtros = [],
  formatos = ["pdf", "xlsx"],
}: {
  reporte: string;
  titulo: string;
  descripcion: string;
  filtros?: FiltroReporte[];
  formatos?: ("pdf" | "xlsx")[];
}) {
  const [valores, setValores] = useState<Record<string, string>>(
    Object.fromEntries(filtros.map((f) => [f.nombre, f.tipo === "fecha" ? (f.inicial ?? "") : ""])),
  );
  const faltaRequerido = filtros.some((f) => f.tipo === "select" && f.requerido && !valores[f.nombre]);

  const enlace = (formato: string) => {
    const q = new URLSearchParams({ formato, ...Object.fromEntries(Object.entries(valores).filter(([, v]) => v)) });
    return `/api/reportes/${reporte}?${q.toString()}`;
  };
  const claseBoton = (deshabilitado: boolean) =>
    `${buttonVariants({ variant: "outline" })} ${deshabilitado ? "pointer-events-none opacity-45" : ""}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {filtros.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtros.map((f) => (
              <div key={f.nombre} className="flex flex-col gap-1.5">
                <Label htmlFor={`${reporte}-${f.nombre}`} className="text-[0.8rem] font-semibold">
                  {f.etiqueta}
                </Label>
                {f.tipo === "select" ? (
                  <CampoSelect
                    id={`${reporte}-${f.nombre}`}
                    opciones={f.requerido ? f.opciones : [{ valor: "", etiqueta: f.todos ?? "Todos" }, ...f.opciones]}
                    valor={valores[f.nombre] ?? ""}
                    placeholder={f.requerido ? "Selecciona…" : (f.todos ?? "Todos")}
                    alCambiar={(v) => setValores((s) => ({ ...s, [f.nombre]: v }))}
                  />
                ) : (
                  <Input
                    id={`${reporte}-${f.nombre}`}
                    type="date"
                    className="h-10"
                    value={valores[f.nombre] ?? ""}
                    onChange={(e) => setValores((s) => ({ ...s, [f.nombre]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {formatos.includes("pdf") && (
            <a href={enlace("pdf")} className={claseBoton(faltaRequerido)} aria-disabled={faltaRequerido}>
              <FileDown aria-hidden /> Descargar PDF
            </a>
          )}
          {formatos.includes("xlsx") && (
            <a href={enlace("xlsx")} className={claseBoton(faltaRequerido)} aria-disabled={faltaRequerido}>
              <FileSpreadsheet aria-hidden /> Descargar Excel
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
