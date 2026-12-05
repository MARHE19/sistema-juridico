import { CalendarCheck, Eye, Landmark, Scale, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { TarjetaKpi } from "@/components/tarjeta-kpi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { clientesParaSeleccion, expedientesParaSeleccion } from "@/features/catalogos/consultas";
import { BotonRegistrarPago } from "@/features/pagos/components/formulario-pago";
import { TablaPagos } from "@/features/pagos/components/tabla-pagos";
import { leerFiltrosPagos, listarPagos, resumenPagos } from "@/features/pagos/consultas";
import { CONCEPTOS_PAGO, METODOS_PAGO, opciones } from "@/lib/etiquetas";
import { soles } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Pagos" };

export default async function PaginaPagos({ searchParams }: PageProps<"/pagos">) {
  const usuario = await requerirPermiso("pagos:ver");
  const filtros = leerFiltrosPagos(await searchParams);
  const [resultado, resumen, clientes, expedientes] = await Promise.all([
    listarPagos(filtros),
    resumenPagos(),
    clientesParaSeleccion(),
    expedientesParaSeleccion("gestionarPagos"), // donde es responsable (Admin: todos)
  ]);
  const sinExpediente = tienePermiso(usuario.rol, "pagos:sinExpediente");
  const puedeCrear = tienePermiso(usuario.rol, "pagos:gestionar") && (sinExpediente || expedientes.length > 0);

  return (
    <>
      <EncabezadoPagina
        titulo="Pagos y honorarios"
        descripcion={
          puedeCrear ? (
            "Honorarios pactados, pagos registrados y saldos por cobrar."
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Eye className="size-4" aria-hidden /> Vista de solo lectura para tu rol.
            </span>
          )
        }
        acciones={puedeCrear && <BotonRegistrarPago clientes={clientes} expedientes={expedientes} permitirSinExpediente={sinExpediente} />}
      />

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaKpi etiqueta="Honorarios pactados" valor={soles(resumen.pactadoTotal)} icono={Scale} nota="Expedientes vigentes" />
        <TarjetaKpi etiqueta="Total cobrado" valor={soles(resumen.cobradoTotal)} icono={Landmark} nota="Incluye gastos judiciales" />
        <TarjetaKpi
          etiqueta="Saldo por cobrar"
          valor={soles(resumen.porCobrar)}
          icono={Wallet}
          destacado={resumen.porCobrar > 0 ? "peligro" : "exito"}
          nota={`${resumen.expedientesConSaldo} expediente${resumen.expedientesConSaldo === 1 ? "" : "s"} con saldo`}
        />
        <TarjetaKpi
          etiqueta="Cobrado este mes"
          valor={soles(resumen.cobradoMes)}
          icono={CalendarCheck}
          nota={`${resumen.pagosMes} pago${resumen.pagosMes === 1 ? "" : "s"} registrado${resumen.pagosMes === 1 ? "" : "s"}`}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pagos registrados</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <FiltrosUrl
              placeholderBusqueda="Cliente, expediente o n.° de operación…"
              filtros={[
                { nombre: "metodo", etiqueta: "Método", opciones: opciones(METODOS_PAGO) },
                { nombre: "concepto", etiqueta: "Concepto", opciones: opciones(CONCEPTOS_PAGO) },
              ]}
            />
            <TablaPagos
              filas={resultado.filas}
              clientes={clientes}
              expedientes={expedientes}
              permitirSinExpediente={sinExpediente}
              hayFiltros={Boolean(filtros.q || filtros.metodo || filtros.concepto)}
            />
            <Paginacion
              ruta="/pagos"
              parametros={{ q: filtros.q, metodo: filtros.metodo, concepto: filtros.concepto }}
              pagina={resultado.pagina}
              totalPaginas={resultado.totalPaginas}
              total={resultado.total}
              unidad={["pago", "pagos"]}
            />
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>Mayores saldos pendientes</CardTitle>
          </CardHeader>
          <CardContent>
            {resumen.saldos.length === 0 ? (
              <EstadoVacio titulo="No hay saldos pendientes." />
            ) : (
              <ul className="flex flex-col">
                {resumen.saldos.map((s) => {
                  const avance = Math.min(100, Math.round((s.pagado / s.pactado) * 100));
                  return (
                    <li key={s.id} className="flex flex-col gap-1.5 border-t py-3 first:border-t-0 first:pt-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <Link href={`/expedientes/${s.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">
                          {s.codigo}
                        </Link>
                        <span className="text-sm font-bold text-peligro tabular-nums">{soles(s.saldo)}</span>
                      </div>
                      <span className="truncate text-sm">{s.cliente}</span>
                      <div className="flex items-center gap-2" aria-label={`Pagado ${avance}%`}>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-exito" style={{ width: `${avance}%` }} />
                        </div>
                        <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">{avance}%</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
