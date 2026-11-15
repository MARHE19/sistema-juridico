import "server-only";

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

import { fechaDia, fechaHora, fechaLarga, soles } from "@/lib/formato";

import type { Celda, Membrete, Reporte, TipoColumna } from "./tipos";

const AZUL: [number, number, number] = [29, 63, 158];
const GRIS: [number, number, number] = [89, 100, 118];
const MARGEN = 40;

export function textoCelda(valor: Celda, tipo: TipoColumna = "texto"): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (tipo === "moneda") return soles(Number(valor));
  if (tipo === "fecha" && valor instanceof Date) return fechaDia(valor);
  if (tipo === "fechaHora" && valor instanceof Date) return fechaHora(valor);
  return String(valor);
}

/** Genera el PDF de un reporte con membrete del estudio y numeración de páginas. */
export function generarPdf(reporte: Reporte, membrete: Membrete): Buffer {
  const doc = new jsPDF({ orientation: reporte.horizontal ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();

  // Membrete
  doc.setFillColor(...AZUL);
  doc.rect(0, 0, ancho, 6, "F");
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(23, 32, 51);
  doc.text(membrete.estudio, MARGEN, 40);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...GRIS);
  // Se parte en varias líneas si no cabe en el ancho de la hoja.
  const lineas = doc.splitTextToSize(
    `${membrete.direccion ? `${membrete.direccion}  |  ` : ""}Generado el ${fechaLarga(new Date())} por ${membrete.generadoPor}`,
    ancho - 2 * MARGEN,
  ) as string[];
  doc.text(lineas, MARGEN, 55);
  let y = 55 + lineas.length * 11 + 16;
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(23, 32, 51);
  doc.text(reporte.titulo, MARGEN, y);
  y += 6;
  if (reporte.subtitulo) {
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...GRIS);
    doc.text(doc.splitTextToSize(reporte.subtitulo, ancho - 2 * MARGEN) as string[], MARGEN, y + 9);
    y += 16;
  }

  // Secciones "campo: valor" (ficha del expediente)
  for (const seccion of reporte.datos ?? []) {
    autoTable(doc, {
      startY: y + 8,
      head: [[{ content: seccion.titulo, colSpan: 2 }]],
      body: seccion.pares,
      theme: "plain",
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fontStyle: "bold", textColor: AZUL, fontSize: 10 },
      columnStyles: { 0: { cellWidth: 140, textColor: GRIS }, 1: { textColor: [23, 32, 51] } },
      margin: { left: MARGEN, right: MARGEN },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  }

  // Tabla principal
  if (reporte.columnas.length) {
    const alinear = reporte.columnas.map((c) => (c.tipo === "moneda" || c.tipo === "entero" ? "right" : "left") as "right" | "left");
    autoTable(doc, {
      startY: y + 10,
      head: [reporte.columnas.map((c, i) => ({ content: c.titulo, styles: { halign: alinear[i] } }))],
      body: reporte.filas.length
        ? reporte.filas.map((f) => f.map((v, i) => textoCelda(v, reporte.columnas[i]?.tipo)))
        : [[{ content: "Sin registros para los filtros elegidos.", colSpan: reporte.columnas.length, styles: { halign: "center", textColor: GRIS } }]],
      foot: reporte.totales
        ? [reporte.totales.map((v, i) => ({ content: v === null ? "" : textoCelda(v, reporte.columnas[i]?.tipo), styles: { halign: alinear[i] } }))]
        : undefined,
      styles: { fontSize: 8.5, cellPadding: 4.5, overflow: "linebreak" },
      headStyles: { fillColor: AZUL, textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [238, 240, 244], textColor: [23, 32, 51], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [247, 248, 250] },
      columnStyles: Object.fromEntries(
        alinear.map((a, i) => {
          const tipo = reporte.columnas[i]?.tipo;
          // Fechas y montos en una sola línea.
          const minimo = tipo === "fecha" ? 58 : tipo === "fechaHora" ? 84 : tipo === "moneda" ? 66 : undefined;
          return [i, { halign: a, ...(minimo && { minCellWidth: minimo }) }];
        }),
      ),
      margin: { left: MARGEN, right: MARGEN, bottom: 40 },
    });
  }

  // Pie de página
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GRIS);
    const alto = doc.internal.pageSize.getHeight();
    doc.text("Documento interno y confidencial", MARGEN, alto - 20);
    doc.text(`Página ${p} de ${paginas}`, ancho - MARGEN, alto - 20, { align: "right" });
  }

  return Buffer.from(doc.output("arraybuffer"));
}
