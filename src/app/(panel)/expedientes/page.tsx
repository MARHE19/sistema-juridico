import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NOMBRES_ESPECIALIDAD } from "@/features/expedientes/codigo";
import { TablaExpedientes } from "@/features/expedientes/components/tabla-expedientes";
import {
  leerFiltrosExpedientes,
  listarExpedientes,
  opcionesFiltroExpedientes,
} from "@/features/expedientes/consultas";
import { ESTADOS_EXPEDIENTE, opciones } from "@/lib/etiquetas";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Expedientes" };

export default async function PaginaExpedientes({ searchParams }: PageProps<"/expedientes">) {
  const usuario = await requerirPermiso("expedientes:ver");
  const filtros = leerFiltrosExpedientes(await searchParams);
  const [resultado, opcionesFiltro] = await Promise.all([listarExpedientes(filtros), opcionesFiltroExpedientes()]);

  // Filtros activos, para conservarlos al cambiar de página.
  const parametros = {
    q: filtros.q,
    especialidad: filtros.especialidad,
    estado: filtros.estado,
    anio: filtros.anio?.toString(),
    abogado: filtros.abogado,
  };
  const hayFiltros = Object.values(parametros).some(Boolean);

  return (
    <>
      <EncabezadoPagina
        titulo="Expedientes"
        descripcion="Busca por número, cliente, materia, juzgado o parte. Toca una fila para ver la ficha."
        acciones={
          tienePermiso(usuario.rol, "expedientes:crear") && (
            <Link href="/expedientes/nuevo" className={buttonVariants({ size: "lg" })}>
              <Plus aria-hidden /> Nuevo expediente
            </Link>
          )
        }
      />
      <Card>
        <CardContent className="flex flex-col gap-5">
          <FiltrosUrl
            placeholderBusqueda="Ej. 2234-0-2026-CI, Pérez, desalojo…"
            filtros={[
              {
                nombre: "especialidad",
                etiqueta: "Especialidad",
                opciones: Object.entries(NOMBRES_ESPECIALIDAD).map(([valor, etiqueta]) => ({ valor, etiqueta: `${valor} · ${etiqueta}` })),
              },
              { nombre: "estado", etiqueta: "Estado", opciones: opciones(ESTADOS_EXPEDIENTE) },
              { nombre: "anio", etiqueta: "Año", opciones: opcionesFiltro.anios.map((a) => ({ valor: String(a), etiqueta: String(a) })) },
              {
                nombre: "abogado",
                etiqueta: "Abogado",
                opciones: opcionesFiltro.abogados.map((a) => ({ valor: a.id, etiqueta: a.nombre })),
              },
            ]}
          />
          <TablaExpedientes filas={resultado.filas} hayFiltros={hayFiltros} />
          <Paginacion
            ruta="/expedientes"
            parametros={parametros}
            pagina={resultado.pagina}
            totalPaginas={resultado.totalPaginas}
            total={resultado.total}
            unidad={["expediente", "expedientes"]}
          />
        </CardContent>
      </Card>
    </>
  );
}
