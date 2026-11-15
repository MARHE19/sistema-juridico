"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Gráficos de una sola serie, hechos con HTML (sin librerías):
 *  - color único validado (--chart-1) en modo claro y oscuro;
 *  - barras ≤ 24 px, extremo redondeado de 4 px y base recta;
 *  - cuadrícula recesiva y etiquetas de valor selectivas;
 *  - tooltip al pasar el mouse o al enfocar con el teclado;
 *  - tabla equivalente para lectores de pantalla y para quien la prefiera.
 */

export type Dato = { etiqueta: string; valor: number; detalle?: string };

/** Los componentes de servidor no pueden pasar funciones: el formato se elige por nombre. */
export type Formato = "entero" | "soles";
const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });
const FORMATOS: Record<Formato, { valor: (v: number) => string; corto: (v: number) => string }> = {
  entero: { valor: (v) => v.toLocaleString("es-PE"), corto: (v) => v.toLocaleString("es-PE") },
  soles: {
    valor: (v) => soles.format(v),
    corto: (v) => (v >= 1000 ? `S/ ${(v / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} mil` : `S/ ${Math.round(v)}`),
  },
};

function TablaDatos({ datos, columnas, formato }: { datos: Dato[]; columnas: [string, string]; formato: (v: number) => string }) {
  return (
    <details className="text-xs text-muted-foreground">
      <summary className="w-fit cursor-pointer rounded hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Ver datos en tabla</summary>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="border-b">
            <th className="py-1 font-medium">{columnas[0]}</th>
            <th className="py-1 text-right font-medium">{columnas[1]}</th>
          </tr>
        </thead>
        <tbody>
          {datos.map((d) => (
            <tr key={d.etiqueta} className="border-b border-border/50">
              <td className="py-1 text-foreground">{d.detalle ?? d.etiqueta}</td>
              <td className="py-1 text-right text-foreground tabular-nums">{formato(d.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Tooltip({ visible, children, className }: { visible: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md transition-opacity",
        visible ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Barras horizontales: magnitud por categoría (valor en la punta de cada barra). */
export function GraficoBarrasHorizontales({
  datos,
  formato: tipo = "entero",
  columnas = ["Categoría", "Cantidad"],
}: {
  datos: Dato[];
  formato?: Formato;
  columnas?: [string, string];
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const formato = FORMATOS[tipo].valor;
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  const total = datos.reduce((s, d) => s + d.valor, 0);

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2.5">
        {datos.map((d, i) => (
          <li
            key={d.etiqueta}
            tabIndex={0}
            aria-label={`${d.detalle ?? d.etiqueta}: ${formato(d.valor)}`}
            onMouseEnter={() => setActivo(i)}
            onMouseLeave={() => setActivo(null)}
            onFocus={() => setActivo(i)}
            onBlur={() => setActivo(null)}
            className="relative grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate text-sm">{d.etiqueta}</span>
            <div className="h-6 py-[5px]">
              <div
                className={cn("h-3.5 rounded-r-[4px] bg-chart-1 transition-opacity", activo !== null && activo !== i && "opacity-55")}
                style={{ width: `${(d.valor / maximo) * 100}%`, minWidth: d.valor > 0 ? 4 : 0 }}
              />
            </div>
            <span className="text-right text-sm font-semibold tabular-nums">{formato(d.valor)}</span>
            <Tooltip visible={activo === i} className="-top-8 left-40">
              <b>{d.detalle ?? d.etiqueta}</b> · {formato(d.valor)}
              {total > 0 && <span className="text-muted-foreground"> · {Math.round((d.valor / total) * 100)}%</span>}
            </Tooltip>
          </li>
        ))}
      </ul>
      <TablaDatos datos={datos} columnas={columnas} formato={formato} />
    </div>
  );
}

/** Columnas: evolución en el tiempo. Etiqueta solo el máximo y el último periodo. */
export function GraficoColumnas({
  datos,
  formato: tipo = "entero",
  columnas = ["Periodo", "Valor"],
}: {
  datos: Dato[];
  formato?: Formato;
  columnas?: [string, string];
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const formato = FORMATOS[tipo].valor;
  const formatoEje = FORMATOS[tipo].corto;
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  // Escala "redonda" para la cuadrícula (3 líneas).
  const paso = 10 ** Math.floor(Math.log10(maximo / 3 || 1));
  const tope = Math.ceil(maximo / 3 / paso) * paso * 3;
  const lineas = [tope, (tope * 2) / 3, tope / 3, 0];
  const indiceMax = datos.findIndex((d) => d.valor === maximo);
  const ALTO = 176;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {/* Eje Y recesivo */}
        <div className="relative w-14 shrink-0 text-right text-[0.7rem] text-muted-foreground tabular-nums" style={{ height: ALTO }} aria-hidden>
          {lineas.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: ALTO - (v / tope) * ALTO }}>
              {formatoEje(v)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {lineas.map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-border/70" style={{ top: ALTO - (v / tope) * ALTO }} aria-hidden />
          ))}
          <ul className="relative flex items-end justify-around gap-1" style={{ height: ALTO }}>
            {datos.map((d, i) => {
              const alto = (d.valor / tope) * ALTO;
              const etiquetar = i === indiceMax || i === datos.length - 1;
              return (
                <li
                  key={d.etiqueta}
                  tabIndex={0}
                  aria-label={`${d.detalle ?? d.etiqueta}: ${formato(d.valor)}`}
                  onMouseEnter={() => setActivo(i)}
                  onMouseLeave={() => setActivo(null)}
                  onFocus={() => setActivo(i)}
                  onBlur={() => setActivo(null)}
                  className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {etiquetar && d.valor > 0 && (
                    <span className="mb-1 text-[0.7rem] font-semibold whitespace-nowrap tabular-nums">{formatoEje(d.valor)}</span>
                  )}
                  <div
                    className={cn("w-full max-w-6 rounded-t-[4px] bg-chart-1 transition-opacity", activo !== null && activo !== i && "opacity-55")}
                    style={{ height: Math.max(d.valor > 0 ? 3 : 0, alto) }}
                  />
                  <Tooltip visible={activo === i} className="bottom-full mb-6">
                    <b>{d.detalle ?? d.etiqueta}</b> · {formato(d.valor)}
                  </Tooltip>
                </li>
              );
            })}
          </ul>
          <div className="mt-1.5 flex justify-around gap-1 text-[0.72rem] text-muted-foreground" aria-hidden>
            {datos.map((d) => (
              <span key={d.etiqueta} className="flex-1 text-center">
                {d.etiqueta}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TablaDatos datos={datos} columnas={columnas} formato={formato} />
    </div>
  );
}
