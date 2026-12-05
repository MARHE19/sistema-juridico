import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { expedientesParaSeleccion } from "@/features/catalogos/consultas";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";
import { TarjetaReporte } from "@/features/reportes/components/tarjeta-reporte";
import { ESTADOS_EXPEDIENTE, opciones } from "@/lib/etiquetas";
import { diaRelativo, hoyEnLima } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Reportes" };

export default async function PaginaReportes() {
  await requerirPermiso("reportes:ver");
  const expedientes = await expedientesParaSeleccion("ver");
  const hoy = hoyEnLima();
  const inicioMes = `${hoy.slice(0, 7)}-01`;
  const en30 = diaRelativo(30);
  const listaExpedientes = expedientes.map((e) => ({ valor: e.id, etiqueta: e.codigo, detalle: e.cliente }));

  return (
    <>
      <EncabezadoPagina titulo="Reportes" descripcion="Reportes con el membrete del estudio, en PDF para imprimir o en Excel para analizar." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <TarjetaReporte
          reporte="expedientes"
          titulo="Expedientes"
          descripcion="Listado de expedientes vigentes con su estado, etapa y honorarios."
          filtros={[
            { tipo: "select", nombre: "estado", etiqueta: "Estado", opciones: opciones(ESTADOS_EXPEDIENTE) },
            {
              tipo: "select", nombre: "especialidad", etiqueta: "Especialidad", todos: "Todas",
              opciones: Object.entries(NOMBRES_ESPECIALIDAD).map(([valor, etiqueta]) => ({ valor, etiqueta })),
            },
          ]}
        />
        <TarjetaReporte
          reporte="audiencias"
          titulo="Audiencias"
          descripcion="Audiencias del periodo con juzgado, lugar y abogado responsable."
          filtros={[
            { tipo: "fecha", nombre: "desde", etiqueta: "Desde", inicial: hoy },
            { tipo: "fecha", nombre: "hasta", etiqueta: "Hasta", inicial: en30 },
          ]}
        />
        <TarjetaReporte
          reporte="pagos"
          titulo="Pagos recibidos"
          descripcion="Pagos del periodo con concepto, método y total."
          filtros={[
            { tipo: "fecha", nombre: "desde", etiqueta: "Desde", inicial: inicioMes },
            { tipo: "fecha", nombre: "hasta", etiqueta: "Hasta", inicial: hoy },
          ]}
        />
        <TarjetaReporte
          reporte="saldos"
          titulo="Estado de honorarios"
          descripcion="Honorarios pactados, pagados y saldo por cobrar de cada expediente."
        />
        <TarjetaReporte
          reporte="estado-cuenta"
          titulo="Estado de cuenta de un expediente"
          descripcion="Detalle de pagos y saldo, para entregar al cliente."
          filtros={[{ tipo: "select", nombre: "expediente", etiqueta: "Expediente", opciones: listaExpedientes, requerido: true }]}
        />
        <TarjetaReporte
          reporte="ficha"
          titulo="Ficha del expediente"
          descripcion="Datos del proceso, partes, audiencias y resoluciones."
          filtros={[{ tipo: "select", nombre: "expediente", etiqueta: "Expediente", opciones: listaExpedientes, requerido: true }]}
          formatos={["pdf"]}
        />
        <TarjetaReporte reporte="tareas" titulo="Tareas pendientes" descripcion="Tareas abiertas del equipo ordenadas por fecha límite." />
      </div>
    </>
  );
}
