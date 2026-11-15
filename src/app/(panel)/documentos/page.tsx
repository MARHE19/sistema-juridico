import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent } from "@/components/ui/card";
import { expedientesParaSeleccion } from "@/features/catalogos/consultas";
import { BotonSubirDocumento } from "@/features/documentos/components/formularios-documento";
import { TablaDocumentos } from "@/features/documentos/components/tabla-documentos";
import { leerFiltrosDocumentos, listarDocumentos, tamanoMaximoArchivoMb } from "@/features/documentos/consultas";
import { CATEGORIAS_DOCUMENTO, opciones } from "@/lib/etiquetas";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Documentos" };

export default async function PaginaDocumentos({ searchParams }: PageProps<"/documentos">) {
  const usuario = await requerirPermiso("documentos:ver");
  const filtros = leerFiltrosDocumentos(await searchParams);
  const [resultado, expedientes, maximoMb] = await Promise.all([
    listarDocumentos(filtros),
    expedientesParaSeleccion(),
    tamanoMaximoArchivoMb(),
  ]);

  return (
    <>
      <EncabezadoPagina
        titulo="Documentos"
        descripcion="Archivos de los expedientes. Se guardan en un almacenamiento privado y solo se descargan con sesión."
        acciones={
          tienePermiso(usuario.rol, "documentos:subir") && <BotonSubirDocumento expedientes={expedientes} maximoMb={maximoMb} />
        }
      />
      <Card>
        <CardContent className="flex flex-col gap-5">
          <FiltrosUrl
            placeholderBusqueda="Nombre, descripción, expediente o cliente…"
            filtros={[{ nombre: "categoria", etiqueta: "Categoría", opciones: opciones(CATEGORIAS_DOCUMENTO) }]}
          />
          <TablaDocumentos
            filas={resultado.filas}
            puedeEditar={tienePermiso(usuario.rol, "documentos:editar")}
            puedeEliminar={tienePermiso(usuario.rol, "documentos:eliminar")}
            hayFiltros={Boolean(filtros.q || filtros.categoria)}
          />
          <Paginacion
            ruta="/documentos"
            parametros={{ q: filtros.q, categoria: filtros.categoria }}
            pagina={resultado.pagina}
            totalPaginas={resultado.totalPaginas}
            total={resultado.total}
            unidad={["documento", "documentos"]}
          />
        </CardContent>
      </Card>
    </>
  );
}
