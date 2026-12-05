import { AlarmClock, CalendarClock, FolderOpen, ListChecks, Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { EstadoVacio } from "@/components/estado-vacio";
import { GraficoBarrasHorizontales, GraficoColumnas } from "@/components/graficos";
import { Insignia } from "@/components/insignia";
import { TarjetaKpi } from "@/components/tarjeta-kpi";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonProgramarAudiencia } from "@/features/audiencias/components/formulario-audiencia";
import { clientesParaSeleccion, expedientesParaSeleccion } from "@/features/catalogos/consultas";
import { obtenerDashboard } from "@/features/dashboard/consultas";
import { BotonRegistrarPago } from "@/features/pagos/components/formulario-pago";
import { MODALIDADES_AUDIENCIA, PRIORIDADES_TAREA } from "@/lib/etiquetas";
import { diasDesdeHoy, fechaDia, fechaLarga, fechaParaInput, horaLima, hoyEnLima, partesFechaHoraLima, soles } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function PaginaDashboard() {
  const usuario = await requerirPermiso("dashboard:ver");
  const p = (permiso: Parameters<typeof tienePermiso>[1]) => tienePermiso(usuario.rol, permiso);
  // Atajos solo con los expedientes donde puede usarlos.
  const [d, paraAudiencias, paraPagos, clientes] = await Promise.all([
    obtenerDashboard(),
    expedientesParaSeleccion("editarContenido"),
    p("pagos:gestionar") ? expedientesParaSeleccion("gestionarPagos") : Promise.resolve([]),
    p("pagos:gestionar") ? clientesParaSeleccion() : Promise.resolve([]),
  ]);
  const sinExpediente = p("pagos:sinExpediente");
  const { kpis } = d;
  const hoy = hoyEnLima();
  const inminentes = d.proximas.filter((a) => diasDesdeHoy(a.fechaHora) <= 2);
  const variacion = kpis.ingresosMesAnterior > 0 ? Math.round(((kpis.ingresosMes - kpis.ingresosMesAnterior) / kpis.ingresosMesAnterior) * 100) : null;

  return (
    <>
      <EncabezadoPagina
        titulo={`Hola, ${usuario.nombre.split(" ")[0]}`}
        descripcion={fechaLarga(new Date())}
        acciones={
          <>
            {p("expedientes:crear") && (
              <Link href="/expedientes/nuevo" className={buttonVariants({ size: "lg" })}>
                <Plus aria-hidden /> Nuevo expediente
              </Link>
            )}
            {paraAudiencias.length > 0 && <BotonProgramarAudiencia expedientes={paraAudiencias} variante="outline" />}
            {(sinExpediente || paraPagos.length > 0) && (
              <BotonRegistrarPago clientes={clientes} expedientes={paraPagos} permitirSinExpediente={sinExpediente} variante="outline" />
            )}
          </>
        }
      />

      {inminentes.length > 0 && (
        <section
          aria-label="Alerta de audiencias"
          className="flex flex-wrap items-center gap-4 rounded-xl border border-alerta/25 bg-alerta-fondo px-4 py-3 text-alerta"
        >
          <AlarmClock className="size-6 shrink-0" aria-hidden />
          <div className="flex-1">
            <b className="block">
              {inminentes.length} audiencia{inminentes.length > 1 ? "s" : ""} en los próximos 2 días
            </b>
            <span className="text-sm">El abogado responsable recibe un recordatorio por correo.</span>
          </div>
          <Link href="/audiencias" className={buttonVariants({ variant: "outline" })}>
            Ver audiencias
          </Link>
        </section>
      )}

      <section aria-label="Indicadores" className={cn("grid gap-4 sm:grid-cols-2", d.verIngresos ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        <TarjetaKpi etiqueta="Expedientes activos" valor={kpis.activos} icono={FolderOpen} nota={`${kpis.totalExpedientes} registrados en total`} />
        <TarjetaKpi etiqueta="Audiencias en 7 días" valor={kpis.audiencias7} icono={CalendarClock} nota="Programadas desde hoy" />
        <TarjetaKpi
          etiqueta="Tareas pendientes"
          valor={kpis.tareasAbiertas}
          icono={ListChecks}
          destacado={kpis.tareasVencidas > 0 ? "peligro" : undefined}
          nota={`${kpis.tareasMias} asignadas a ti${kpis.tareasVencidas ? ` · ${kpis.tareasVencidas} vencidas` : ""}`}
        />
        {d.verIngresos && (
          <TarjetaKpi
            etiqueta={`Ingresos de ${kpis.nombreMes}`}
            valor={soles(kpis.ingresosMes)}
            icono={Wallet}
            nota={variacion === null ? "Sin ingresos el mes anterior" : `${variacion >= 0 ? "+" : ""}${variacion}% respecto al mes anterior`}
          />
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Próximas audiencias</CardTitle>
            <Link href="/calendario" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Ver calendario
            </Link>
          </CardHeader>
          <CardContent>
            {d.proximas.length === 0 ? (
              <EstadoVacio titulo="No hay audiencias programadas." />
            ) : (
              <ul className="flex flex-col">
                {d.proximas.map((a) => {
                  const { fecha } = partesFechaHoraLima(a.fechaHora);
                  const dias = diasDesdeHoy(a.fechaHora);
                  return (
                    <li key={a.id} className="flex gap-3.5 border-t py-3 first:border-t-0 first:pt-0">
                      <div
                        className={cn("flex w-12 shrink-0 flex-col items-center rounded-lg py-1", dias <= 2 ? "bg-alerta-fondo text-alerta" : "bg-muted")}
                        aria-hidden
                      >
                        <small className="text-[0.65rem] font-bold uppercase">{MESES[Number(fecha.slice(5, 7)) - 1]}</small>
                        <b className="text-lg leading-tight tabular-nums">{Number(fecha.slice(8, 10))}</b>
                      </div>
                      <div className="min-w-0 text-sm">
                        <div className="flex flex-wrap items-center gap-2 font-semibold">
                          {a.tipo}
                          {dias === 0 && <Insignia tono="alerta">Hoy</Insignia>}
                          {dias > 0 && dias <= 2 && <Insignia tono="alerta">En {dias} día{dias > 1 ? "s" : ""}</Insignia>}
                        </div>
                        <div>
                          <Link href={`/expedientes/${a.expediente.id}`} className="font-mono font-semibold text-primary hover:underline">
                            {a.expediente.codigo}
                          </Link>{" "}
                          · {a.expediente.cliente.nombre}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {horaLima(a.fechaHora)} · {MODALIDADES_AUDIENCIA[a.modalidad]} · {a.expediente.abogadoResponsable.nombre}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Expedientes activos por materia</CardTitle>
            <span className="text-sm text-muted-foreground">{kpis.activos} en total</span>
          </CardHeader>
          <CardContent>
            <GraficoBarrasHorizontales datos={d.expedientesPorEspecialidad} columnas={["Especialidad", "Expedientes"]} />
          </CardContent>
        </Card>

        {d.verIngresos && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Ingresos por mes</CardTitle>
              <span className="text-sm text-muted-foreground">Últimos 6 meses</span>
            </CardHeader>
            <CardContent>
              <GraficoColumnas datos={d.ingresosPorMes} formato="soles" columnas={["Mes", "Ingresos"]} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tareas pendientes</CardTitle>
            <Link href="/tareas" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Ver todas
            </Link>
          </CardHeader>
          <CardContent>
            {d.listaTareas.length === 0 ? (
              <EstadoVacio titulo="No hay tareas pendientes." />
            ) : (
              <ul className="flex flex-col">
                {d.listaTareas.map((t) => {
                  const vencida = fechaParaInput(t.fechaLimite) < hoy;
                  return (
                    <li key={t.id} className="flex items-start justify-between gap-3 border-t py-2.5 text-sm first:border-t-0 first:pt-0">
                      <div className="min-w-0">
                        <div className="font-medium">{t.titulo}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.asignadoAId === usuario.id ? "Asignada a ti" : t.asignadoA.nombre}
                          {t.expediente && (
                            <>
                              {" · "}
                              <Link href={`/expedientes/${t.expediente.id}`} className="font-mono text-primary hover:underline">
                                {t.expediente.codigo}
                              </Link>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={cn("text-xs whitespace-nowrap", vencida ? "font-semibold text-peligro" : "text-muted-foreground")}>
                          {vencida ? "Venció el " : ""}
                          {fechaDia(t.fechaLimite)}
                        </span>
                        <Insignia tono={PRIORIDADES_TAREA[t.prioridad].tono}>{PRIORIDADES_TAREA[t.prioridad].etiqueta}</Insignia>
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
