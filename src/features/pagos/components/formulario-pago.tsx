"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ConceptoPago, MetodoPago } from "@/generated/prisma/enums";
import type { ClienteSeleccion, ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { CONCEPTOS_PAGO, METODOS_PAGO, opciones } from "@/lib/etiquetas";
import { fechaParaInput, hoyEnLima } from "@/lib/formato";

import { crearPago, editarPago } from "../acciones";
import { esquemaPago, type EntradaPago } from "../esquemas";

export type PagoEditable = {
  id: string;
  clienteId: string;
  expedienteId: string | null;
  monto: string;
  fecha: Date;
  metodo: MetodoPago;
  concepto: ConceptoPago;
  numeroOperacion: string | null;
  observaciones: string | null;
};

type Valores = { [K in keyof EntradaPago]-?: string };
const SIN_EXPEDIENTE = "Sin expediente (consulta u otro servicio)";

export function FormularioPago({
  pago,
  clientes,
  expedientes,
  expedienteFijo,
  permitirSinExpediente = false,
  alCerrar,
}: {
  pago?: PagoEditable;
  clientes: ClienteSeleccion[];
  /** Expedientes donde puede registrar pagos (responsable o Admin). */
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: ExpedienteSeleccion;
  /** Pagos sin expediente: solo el Admin. */
  permitirSinExpediente?: boolean;
  alCerrar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(pago ? editarPago.bind(null, pago.id) : crearPago, alCerrar);
  const { register, control, handleSubmit, formState, setValue } = useForm<Valores>({
    resolver: zodResolver(esquemaPago) as unknown as Resolver<Valores>,
    defaultValues: {
      clienteId: pago?.clienteId ?? expedienteFijo?.clienteId ?? "",
      expedienteId: pago?.expedienteId ?? expedienteFijo?.id ?? "",
      monto: pago?.monto ?? "",
      fecha: pago ? fechaParaInput(pago.fecha) : hoyEnLima(),
      metodo: pago?.metodo ?? "TRANSFERENCIA",
      concepto: pago?.concepto ?? "HONORARIOS",
      numeroOperacion: pago?.numeroOperacion ?? "",
      observaciones: pago?.observaciones ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);
  const [clienteId, metodo] = useWatch({ control, name: ["clienteId", "metodo"] });

  const delCliente = expedientes.filter((e) => e.clienteId === clienteId);
  // Sin pagos sueltos, solo se ofrecen clientes con algún expediente disponible.
  const clientesElegibles = permitirSinExpediente ? clientes : clientes.filter((c) => expedientes.some((e) => e.clienteId === c.id));

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={pago ? "Editar pago" : "Registrar pago"}
      descripcion="Los pagos de honorarios descuentan del saldo pactado del expediente."
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={pago ? "Guardar cambios" : "Registrar pago"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="clienteId" etiqueta="Cliente" error={error("clienteId")} className="sm:col-span-2">
          <SelectControlado
            control={control}
            nombre="clienteId"
            opciones={clientesElegibles.map((c) => ({ valor: c.id, etiqueta: c.nombre, detalle: `${c.tipoDocumento} ${c.numeroDocumento}` }))}
            error={error("clienteId")}
            deshabilitado={Boolean(expedienteFijo)}
            alCambiar={() => setValue("expedienteId", "")}
          />
        </Campo>
        <Campo id="expedienteId" etiqueta="Expediente" opcional={permitirSinExpediente} error={error("expedienteId")} className="sm:col-span-2">
          <SelectControlado
            control={control}
            nombre="expedienteId"
            opciones={[
              ...(permitirSinExpediente ? [{ valor: "", etiqueta: SIN_EXPEDIENTE }] : []),
              ...delCliente.map((e) => ({ valor: e.id, etiqueta: e.codigo })),
            ]}
            placeholder={!clienteId ? "Elige primero el cliente" : permitirSinExpediente ? SIN_EXPEDIENTE : "Elige el expediente"}
            error={error("expedienteId")}
            deshabilitado={Boolean(expedienteFijo) || !clienteId}
          />
        </Campo>
        <Campo id="monto" etiqueta="Monto (S/)" error={error("monto")}>
          <Input {...aria("monto", error("monto"))} inputMode="decimal" placeholder="500.00" className="h-10" {...register("monto")} />
        </Campo>
        <Campo id="fecha" etiqueta="Fecha" error={error("fecha")}>
          <Input {...aria("fecha", error("fecha"))} type="date" max={hoyEnLima()} className="h-10" {...register("fecha")} />
        </Campo>
        <Campo id="metodo" etiqueta="Método" error={error("metodo")}>
          <SelectControlado control={control} nombre="metodo" opciones={opciones(METODOS_PAGO)} error={error("metodo")} />
        </Campo>
        <Campo id="concepto" etiqueta="Concepto" error={error("concepto")}>
          <SelectControlado control={control} nombre="concepto" opciones={opciones(CONCEPTOS_PAGO)} error={error("concepto")} />
        </Campo>
        <Campo
          id="numeroOperacion"
          etiqueta="N.° de operación"
          opcional={metodo === "EFECTIVO"}
          error={error("numeroOperacion")}
          className="sm:col-span-2"
        >
          <Input {...aria("numeroOperacion", error("numeroOperacion"))} className="h-10 font-mono" {...register("numeroOperacion")} />
        </Campo>
        <Campo id="observaciones" etiqueta="Observaciones" opcional error={error("observaciones")} className="sm:col-span-2">
          <Textarea {...aria("observaciones", error("observaciones"))} rows={2} {...register("observaciones")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function BotonRegistrarPago({
  clientes,
  expedientes,
  expedienteFijo,
  permitirSinExpediente = false,
  variante = "default",
}: {
  clientes: ClienteSeleccion[];
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: ExpedienteSeleccion;
  permitirSinExpediente?: boolean;
  variante?: "default" | "outline";
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button size={variante === "default" ? "lg" : "default"} variant={variante} onClick={() => setAbierto(true)}>
        <Plus aria-hidden /> Registrar pago
      </Button>
      {abierto && (
        <FormularioPago
          clientes={clientes}
          expedientes={expedientes}
          expedienteFijo={expedienteFijo}
          permitirSinExpediente={permitirSinExpediente}
          alCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}
