import { AlarmClock } from "lucide-react";
import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent } from "@/components/ui/card";
import { audienciasInminentes, leerFiltrosAudiencias, listarAudiencias } from "@/features/audiencias/consultas";
import { EnviarAlertas } from "@/features/audiencias/components/enviar-alertas";
import { BotonProgramarAudiencia } from "@/features/audiencias/components/formulario-audiencia";
import { TablaAudiencias } from "@/features/audiencias/components/tabla-audiencias";
import { expedientesParaSeleccion } from "@/features/catalogos/consultas";
import { ESTADOS_AUDIENCIA, opciones } from "@/lib/etiquetas";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Audiencias" };

export default async function PaginaAudiencias({ searchParams }: PageProps<"/audiencias">) {
  const usuario = await requerirPermiso("audiencias:ver");
  const filtros = leerFiltrosAudiencias(await searchParams);
  const [resultado, expedientes, inminentes] = await Promise.all([
    listarAudiencias(filtros),
    expedientesParaSeleccion(),
    audienciasInminentes(2),
  ]);
  const p = (permiso: Parameters<typeof tienePermiso>[1]) => tienePermiso(usuario.rol, permiso);
  const sinAviso = inminentes.filter((a) => !a.alertaEnviadaAt).length;

  return (
    <>
      <EncabezadoPagina
        titulo="Audiencias"
        descripcion="El sistema avisa por correo al abogado responsable antes de cada audiencia (por defecto, 2 días)."
        acciones={
          <>
            {p("audiencias:enviarAlertas") && <EnviarAlertas />}
            {p("audiencias:crear") && <BotonProgramarAudiencia expedientes={expedientes} />}
          </>
        }
      />

      {inminentes.length > 0 && (
        <section
          aria-label="Audiencias próximas"
          className="flex flex-wrap items-center gap-4 rounded-xl border border-alerta/25 bg-alerta-fondo px-4 py-3 text-alerta"
        >
          <AlarmClock className="size-6 shrink-0" aria-hidden />
          <div className="flex-1">
            <b className="block">
              {inminentes.length} audiencia{inminentes.length > 1 ? "s" : ""} en los próximos 2 días
            </b>
            <span className="text-sm">
              {sinAviso === 0 ? "Los recordatorios por correo ya se enviaron." : `${sinAviso} aún sin recordatorio enviado.`}
            </span>
          </div>
        </section>
      )}

      <Card>
        <CardContent className="flex flex-col gap-5">
          <FiltrosUrl
            placeholderBusqueda="Tipo, lugar, expediente o cliente…"
            filtros={[
              {
                nombre: "periodo",
                etiqueta: "Periodo",
                todos: "Próximas",
                opciones: [
                  { valor: "pasadas", etiqueta: "Pasadas" },
                  { valor: "todas", etiqueta: "Todas" },
                ],
              },
              { nombre: "estado", etiqueta: "Estado", opciones: opciones(ESTADOS_AUDIENCIA) },
            ]}
          />
          <TablaAudiencias
            filas={resultado.filas}
            expedientes={expedientes}
            puedeEditar={p("audiencias:editar")}
            puedeEliminar={p("audiencias:eliminar")}
          />
          <Paginacion
            ruta="/audiencias"
            parametros={{ q: filtros.q, estado: filtros.estado, periodo: filtros.periodo === "proximas" ? undefined : filtros.periodo }}
            pagina={resultado.pagina}
            totalPaginas={resultado.totalPaginas}
            total={resultado.total}
            unidad={["audiencia", "audiencias"]}
          />
        </CardContent>
      </Card>
    </>
  );
}
