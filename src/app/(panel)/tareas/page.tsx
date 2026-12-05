import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent } from "@/components/ui/card";
import { expedientesParaSeleccion, usuariosParaTareas } from "@/features/catalogos/consultas";
import { BotonNuevaTarea } from "@/features/tareas/components/formulario-tarea";
import { TablaTareas } from "@/features/tareas/components/tabla-tareas";
import { leerFiltrosTareas, listarTareas } from "@/features/tareas/consultas";
import { ESTADOS_TAREA, opciones, PRIORIDADES_TAREA } from "@/lib/etiquetas";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Tareas" };

export default async function PaginaTareas({ searchParams }: PageProps<"/tareas">) {
  const usuario = await requerirPermiso("tareas:ver");
  const filtros = leerFiltrosTareas(await searchParams);
  // Expedientes donde puede crear tareas (responsable, colaborador o Admin) y,
  // para cada uno, quiénes pueden recibirlas.
  const [resultado, expedientes] = await Promise.all([listarTareas(filtros), expedientesParaSeleccion("crearTareas")]);
  const { usuarios, conAcceso } = await usuariosParaTareas(expedientes.map((e) => e.id));

  return (
    <>
      <EncabezadoPagina
        titulo="Tareas"
        descripcion="Tareas de tus expedientes y las que creaste o te asignaron. Quien tiene una tarea asignada puede actualizar su avance."
        acciones={<BotonNuevaTarea usuarios={usuarios} expedientes={expedientes} usuarioActual={usuario.id} conAcceso={conAcceso} />}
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
            conAcceso={conAcceso}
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
