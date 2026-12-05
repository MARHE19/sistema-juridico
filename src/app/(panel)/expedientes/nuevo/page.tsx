import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { crearExpediente } from "@/features/expedientes/acciones";
import { FormularioExpediente } from "@/features/expedientes/components/formulario-expediente";
import { opcionesFormularioExpediente } from "@/features/expedientes/consultas";
import { hoyEnLima } from "@/lib/formato";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nuevo expediente" };

export default async function PaginaNuevoExpediente() {
  const usuario = await requerirPermiso("expedientes:crear"); // Admin o Abogado
  const opciones = await opcionesFormularioExpediente();
  const hoy = hoyEnLima();
  // El abogado queda como responsable de lo que crea; el Admin elige al responsable.
  const esAdmin = usuario.rol === "ADMIN";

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
        permisos={{ estado: true, honorarios: true, responsable: esAdmin }}
        valoresIniciales={{
          numero: "",
          incidente: "",
          anio: hoy.slice(0, 4),
          especialidad: "",
          materia: "",
          sumilla: "",
          clienteId: "",
          juzgadoId: "",
          abogadoResponsableId: esAdmin ? "" : usuario.id,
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
