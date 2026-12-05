import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { editarExpediente } from "@/features/expedientes/acciones";
import { FormularioExpediente } from "@/features/expedientes/components/formulario-expediente";
import { obtenerExpedienteParaEditar, opcionesFormularioExpediente } from "@/features/expedientes/consultas";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Editar expediente" };

export default async function PaginaEditarExpediente({ params }: PageProps<"/expedientes/[id]/editar">) {
  await requerirPermiso("expedientes:ver");
  const { id } = await params;

  // null si no existe, si no tiene acceso o si su acceso es de solo lectura.
  const expediente = await obtenerExpedienteParaEditar(id);
  if (!expediente) notFound();
  const opciones = await opcionesFormularioExpediente(expediente.valores);

  return (
    <>
      <EncabezadoPagina
        titulo="Editar expediente"
        descripcion={<span className="font-mono font-semibold text-primary">{expediente.codigo}</span>}
      />
      <FormularioExpediente
        modo="editar"
        accion={editarExpediente.bind(null, expediente.id)}
        opciones={opciones}
        urlCancelar={`/expedientes/${expediente.id}`}
        permisos={expediente.permisos}
        valoresIniciales={{
          ...expediente.valores,
          rolCliente: "DEMANDANTE",
          contrariaNombre: "",
          contrariaTipoDocumento: "",
          contrariaNumeroDocumento: "",
          contrariaAbogado: "",
        }}
      />
    </>
  );
}
