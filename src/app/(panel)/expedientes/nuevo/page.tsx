import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { crearExpediente } from "@/features/expedientes/acciones";
import { FormularioExpediente } from "@/features/expedientes/components/formulario-expediente";
import { opcionesFormularioExpediente } from "@/features/expedientes/consultas";
import { hoyEnLima } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nuevo expediente" };

export default async function PaginaNuevoExpediente() {
  const usuario = await requerirPermiso("expedientes:crear");
  const opciones = await opcionesFormularioExpediente();
  const hoy = hoyEnLima();
  const esAbogado = opciones.abogados.some((a) => a.id === usuario.id);

  return (
    <>
      <EncabezadoPagina
        titulo="Nuevo expediente"
        descripcion="El código se arma con número, incidente, año y especialidad. Si escribes un punto, se cambia por guion."
      />
      <FormularioExpediente
        modo="crear"
        accion={crearExpediente}
        opciones={opciones}
        urlCancelar="/expedientes"
        permisos={{
          estado: tienePermiso(usuario.rol, "expedientes:cambiarEstado"),
          honorarios: tienePermiso(usuario.rol, "pagos:editar"),
        }}
        valoresIniciales={{
          numero: "",
          incidente: "",
          anio: hoy.slice(0, 4),
          especialidad: "",
          materia: "",
          sumilla: "",
          clienteId: "",
          juzgadoId: "",
          abogadoResponsableId: esAbogado ? usuario.id : "",
          etapaId: "",
          estado: "EN_TRAMITE",
          honorariosPactados: "0",
          fechaInicio: hoy,
          fechaConclusion: "",
          observaciones: "",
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
