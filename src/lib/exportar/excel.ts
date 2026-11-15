import "server-only";

import ExcelJS from "exceljs";

import { fechaLarga } from "@/lib/formato";

import type { Membrete, Reporte } from "./tipos";

const FORMATOS = {
  moneda: '"S/" #,##0.00',
  fecha: "dd/mm/yyyy",
  fechaHora: "dd/mm/yyyy hh:mm",
  entero: "#,##0",
} as const;

/** Columnas @db.Date (00:00 UTC) se exportan como fecha local sin desfase de zona. */
function aFechaExcel(d: Date, conHora: boolean): Date {
  if (!conHora) return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const lima = new Date(d.getTime() - 5 * 3600_000); // UTC-5
  return new Date(lima.getUTCFullYear(), lima.getUTCMonth(), lima.getUTCDate(), lima.getUTCHours(), lima.getUTCMinutes());
}

/**
 * Genera el Excel de un reporte. Los montos y fechas se guardan como números y
 * fechas reales (no texto), para que se puedan sumar, filtrar y ordenar.
 * Todo texto se escribe como valor literal: nunca se interpreta como fórmula.
 */
export async function generarExcel(reporte: Reporte, membrete: Membrete): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = membrete.estudio;
  libro.created = new Date();
  const hoja = libro.addWorksheet("Reporte", {
    pageSetup: { orientation: reporte.horizontal ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ state: "frozen", ySplit: 5 }],
  });

  const n = Math.max(1, reporte.columnas.length);
  hoja.mergeCells(1, 1, 1, n);
  hoja.getCell(1, 1).value = membrete.estudio;
  hoja.getCell(1, 1).font = { bold: true, size: 14, color: { argb: "FF172033" } };
  hoja.mergeCells(2, 1, 2, n);
  hoja.getCell(2, 1).value = `${reporte.titulo}${reporte.subtitulo ? ` · ${reporte.subtitulo}` : ""}`;
  hoja.getCell(2, 1).font = { bold: true, size: 11 };
  hoja.mergeCells(3, 1, 3, n);
  hoja.getCell(3, 1).value = `Generado el ${fechaLarga(new Date())} por ${membrete.generadoPor}`;
  hoja.getCell(3, 1).font = { size: 9, color: { argb: "FF596476" } };

  const encabezado = hoja.getRow(5);
  reporte.columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: "FFFFFFFF" } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D3F9E" } };
    celda.alignment = { vertical: "middle" };
  });

  const escribirFila = (fila: Reporte["filas"][number], numero: number, negrita = false) => {
    const row = hoja.getRow(numero);
    fila.forEach((valor, i) => {
      const tipo = reporte.columnas[i]?.tipo ?? "texto";
      const celda = row.getCell(i + 1);
      if (valor === null || valor === undefined) return;
      if (valor instanceof Date) celda.value = aFechaExcel(valor, tipo === "fechaHora");
      else if (tipo === "moneda" || tipo === "entero") celda.value = Number(valor);
      else celda.value = String(valor); // cadena literal: ExcelJS solo crea fórmulas con { formula }
      if (tipo !== "texto") celda.numFmt = FORMATOS[tipo];
      if (negrita) celda.font = { bold: true };
    });
  };

  reporte.filas.forEach((fila, i) => escribirFila(fila, 6 + i));
  if (reporte.totales) {
    const numero = 6 + reporte.filas.length;
    escribirFila(reporte.totales, numero, true);
    hoja.getRow(numero).eachCell((c) => (c.border = { top: { style: "thin" } }));
  }
  if (reporte.columnas.length && reporte.filas.length) {
    hoja.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + reporte.filas.length, column: n } };
  }

  // Ancho de columnas según el contenido (acotado).
  reporte.columnas.forEach((c, i) => {
    const largos = [c.titulo.length, ...reporte.filas.map((f) => (f[i] instanceof Date ? 16 : String(f[i] ?? "").length))];
    hoja.getColumn(i + 1).width = c.ancho ?? Math.min(48, Math.max(10, ...largos) + 2);
  });

  return Buffer.from(await libro.xlsx.writeBuffer());
}
