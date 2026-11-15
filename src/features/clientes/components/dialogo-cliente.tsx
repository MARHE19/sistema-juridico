"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TipoDocumentoIdentidad } from "@/generated/prisma/enums";
import { opciones, TIPOS_DOCUMENTO_IDENTIDAD } from "@/lib/etiquetas";

import { crearCliente, editarCliente } from "../acciones";
import { esquemaCliente, type EntradaCliente } from "../esquemas";

export type ClienteEditable = {
  id: string;
  tipoDocumento: TipoDocumentoIdentidad;
  numeroDocumento: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  notas: string | null;
};

type Valores = { [K in keyof EntradaCliente]-?: string };

/** Botón + diálogo para registrar o editar un cliente. */
export function DialogoCliente({ cliente, irAlCrear = true }: { cliente?: ClienteEditable; irAlCrear?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      {cliente ? (
        <Button variant="outline" size="lg" onClick={() => setAbierto(true)}>
          <Pencil aria-hidden /> Editar
        </Button>
      ) : (
        <Button size="lg" onClick={() => setAbierto(true)}>
          <Plus aria-hidden /> Nuevo cliente
        </Button>
      )}
      {abierto && <FormularioCliente cliente={cliente} irAlCrear={irAlCrear} alCerrar={() => setAbierto(false)} />}
    </>
  );
}

function FormularioCliente({ cliente, irAlCrear, alCerrar }: { cliente?: ClienteEditable; irAlCrear: boolean; alCerrar: () => void }) {
  const router = useRouter();
  const { enviar, pendiente, errorServidor } = useAccionFormulario(
    cliente ? editarCliente.bind(null, cliente.id) : crearCliente,
    (estado) => {
      alCerrar();
      if (!cliente && irAlCrear && estado.id) router.push(`/clientes/${estado.id}`);
    },
  );
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquemaCliente) as unknown as Resolver<Valores>,
    defaultValues: {
      tipoDocumento: cliente?.tipoDocumento ?? "DNI",
      numeroDocumento: cliente?.numeroDocumento ?? "",
      nombre: cliente?.nombre ?? "",
      telefono: cliente?.telefono ?? "",
      email: cliente?.email ?? "",
      direccion: cliente?.direccion ?? "",
      notas: cliente?.notas ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={cliente ? "Editar cliente" : "Nuevo cliente"}
      descripcion="Persona natural o jurídica que representa el estudio."
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={cliente ? "Guardar cambios" : "Registrar cliente"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="nombre" etiqueta="Nombres y apellidos o razón social" error={error("nombre")} className="sm:col-span-2">
          <Input {...aria("nombre", error("nombre"))} className="h-10" autoFocus {...register("nombre")} />
        </Campo>
        <Campo id="tipoDocumento" etiqueta="Tipo de documento" error={error("tipoDocumento")}>
          <SelectControlado control={control} nombre="tipoDocumento" opciones={opciones(TIPOS_DOCUMENTO_IDENTIDAD)} error={error("tipoDocumento")} />
        </Campo>
        <Campo id="numeroDocumento" etiqueta="Número de documento" error={error("numeroDocumento")}>
          <Input {...aria("numeroDocumento", error("numeroDocumento"))} className="h-10 font-mono" {...register("numeroDocumento")} />
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono" opcional error={error("telefono")}>
          <Input {...aria("telefono", error("telefono"))} inputMode="tel" placeholder="987 654 321" className="h-10" {...register("telefono")} />
        </Campo>
        <Campo id="email" etiqueta="Correo" opcional error={error("email")}>
          <Input {...aria("email", error("email"))} type="email" className="h-10" {...register("email")} />
        </Campo>
        <Campo id="direccion" etiqueta="Dirección" opcional error={error("direccion")} className="sm:col-span-2">
          <Input {...aria("direccion", error("direccion"))} className="h-10" {...register("direccion")} />
        </Campo>
        <Campo id="notas" etiqueta="Notas" opcional error={error("notas")} className="sm:col-span-2">
          <Textarea {...aria("notas", error("notas"))} rows={2} {...register("notas")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}
