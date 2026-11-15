import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent } from "@/components/ui/card";
import { expedientesParaSeleccion, usuariosActivos } from "@/features/catalogos/consultas";
import { BotonNuevaTarea } from "@/features/tareas/components/formulario-tarea";
import { TablaTareas } from "@/features/tareas/components/tabla-tareas";
import { leerFiltrosTareas, listarTareas } from "@/features/tareas/consultas";
import { ESTADOS_TAREA, opciones, PRIORIDADES_TAREA } from "@/lib/etiquetas";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Tareas" };

export default async function PaginaTareas({ searchParams }: PageProps<"/tareas">) {
  const usuario = await requerirPermiso("tareas:ver");
  const filtros = leerFiltrosTareas(await searchParams);
  const [resultado, usuarios, expedientes] = await Promise.all([listarTareas(filtros), usuariosActivos(), expedientesParaSeleccion()]);

  return (
    <>
      <EncabezadoPagina
        titulo="Tareas"
        descripcion="Pendientes del equipo con fecha límite. Quien tiene una tarea asignada puede actualizar su estado."
        acciones={
          tienePermiso(usuario.rol, "tareas:crear") && (
            <BotonNuevaTarea usuarios={usuarios} expedientes={expedientes} usuarioActual={usuario.id} />
          )
        }
      />
      <Card>
        <CardContent className="flex flex-col gap-5">
          <FiltrosUrl
            placeholderBusqueda="Título, expediente o persona…"
            filtros={[
              {
                nombre: "alcance",
                etiqueta: "Mostrar",
                todos: "Todas",
                opciones: [
                  { valor: "mias", etiqueta: "Asignadas a mí" },
                  { valor: "vencidas", etiqueta: "Vencidas" },
                ],
              },
              { nombre: "estado", etiqueta: "Estado", opciones: opciones(ESTADOS_TAREA) },
              { nombre: "prioridad", etiqueta: "Prioridad", opciones: opciones(PRIORIDADES_TAREA) },
            ]}
          />
          <TablaTareas
            filas={resultado.filas}
            usuarios={usuarios}
            expedientes={expedientes}
            usuarioActual={usuario.id}
            puedeEditar={tienePermiso(usuario.rol, "tareas:editar")}
            puedeEliminar={tienePermiso(usuario.rol, "tareas:eliminar")}
            hayFiltros={Boolean(filtros.q || filtros.estado || filtros.prioridad || filtros.alcance !== "todas")}
          />
          <Paginacion
            ruta="/tareas"
            parametros={{
              q: filtros.q,
              alcance: filtros.alcance === "todas" ? undefined : filtros.alcance,
              estado: filtros.estado,
              prioridad: filtros.prioridad,
            }}
            pagina={resultado.pagina}
            totalPaginas={resultado.totalPaginas}
            total={resultado.total}
            unidad={["tarea", "tareas"]}
          />
        </CardContent>
      </Card>
    </>
  );
}
