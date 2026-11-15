"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Upload } from "lucide-react";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CategoriaDocumento } from "@/generated/prisma/enums";
import type { ExpedienteSeleccion } from "@/features/catalogos/consultas";
import { CATEGORIAS_DOCUMENTO, opciones } from "@/lib/etiquetas";

import { editarDocumento, subirDocumento } from "../acciones";
import { esquemaEdicionDocumento, esquemaSubida, type EntradaEdicionDocumento, type EntradaSubida } from "../esquemas";
import { ACCEPT_ARCHIVOS, errorArchivoCliente } from "../tipos-archivo";

type ValoresSubida = { [K in keyof EntradaSubida]-?: string } & { archivo?: FileList };

export function FormularioSubida({
  expedientes,
  expedienteFijo,
  maximoMb,
  alCerrar,
}: {
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: string;
  maximoMb: number;
  alCerrar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(subirDocumento, alCerrar);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const { register, control, handleSubmit, formState, getValues } = useForm<ValoresSubida>({
    resolver: zodResolver(esquemaSubida) as unknown as Resolver<ValoresSubida>,
    defaultValues: { expedienteId: expedienteFijo ?? "", categoria: "ESCRITO", descripcion: "" },
  });
  const error = (c: keyof ValoresSubida) => formState.errors[c]?.message ?? errorServidor(c);

  // Zod descarta el campo `archivo` (no es parte del esquema): se lee del formulario.
  const alEnviar = handleSubmit((resto) => {
    const elegido = getValues("archivo")?.[0];
    const problema = errorArchivoCliente(elegido, maximoMb);
    setErrorArchivo(problema);
    if (!problema) enviar({ ...resto, archivo: elegido });
  });
  const mensajeArchivo = errorArchivo ?? errorServidor("archivo");

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Subir documento"
      descripcion={`PDF, Word, Excel o imágenes, hasta ${maximoMb} MB.`}
      alEnviar={alEnviar}
      pendiente={pendiente}
      textoEnviar={pendiente ? "Subiendo…" : "Subir"}
    >
      <div className="grid gap-4">
        <Campo id="expedienteId" etiqueta="Expediente" error={error("expedienteId")}>
          <SelectControlado
            control={control}
            nombre="expedienteId"
            opciones={expedientes.map((e) => ({ valor: e.id, etiqueta: e.codigo, detalle: e.cliente }))}
            error={error("expedienteId")}
            deshabilitado={Boolean(expedienteFijo)}
          />
        </Campo>
        <Campo id="archivo" etiqueta="Archivo" error={mensajeArchivo ?? undefined}>
          <Input
            {...aria("archivo", mensajeArchivo ?? undefined)}
            type="file"
            accept={ACCEPT_ARCHIVOS}
            className="h-auto py-2"
            {...register("archivo", { onChange: () => setErrorArchivo(null) })}
          />
        </Campo>
        <Campo id="categoria" etiqueta="Categoría" error={error("categoria")}>
          <SelectControlado control={control} nombre="categoria" opciones={opciones(CATEGORIAS_DOCUMENTO)} error={error("categoria")} />
        </Campo>
        <Campo id="descripcion" etiqueta="Descripción" opcional error={error("descripcion")}>
          <Input {...aria("descripcion", error("descripcion"))} className="h-10" {...register("descripcion")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function BotonSubirDocumento({
  expedientes,
  expedienteFijo,
  maximoMb,
  variante = "default",
}: {
  expedientes: ExpedienteSeleccion[];
  expedienteFijo?: string;
  maximoMb: number;
  variante?: "default" | "outline";
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button size={variante === "default" ? "lg" : "default"} variant={variante} onClick={() => setAbierto(true)}>
        <Upload aria-hidden /> Subir documento
      </Button>
      {abierto && (
        <FormularioSubida expedientes={expedientes} expedienteFijo={expedienteFijo} maximoMb={maximoMb} alCerrar={() => setAbierto(false)} />
      )}
    </>
  );
}

export type DocumentoEditable = { id: string; nombreOriginal: string; categoria: CategoriaDocumento; descripcion: string | null };
type ValoresEdicion = { [K in keyof EntradaEdicionDocumento]-?: string };

export function FormularioEdicionDocumento({ documento, alCerrar }: { documento: DocumentoEditable; alCerrar: () => void }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(editarDocumento.bind(null, documento.id), alCerrar);
  const { register, control, handleSubmit, formState } = useForm<ValoresEdicion>({
    resolver: zodResolver(esquemaEdicionDocumento) as unknown as Resolver<ValoresEdicion>,
    defaultValues: {
      nombre: documento.nombreOriginal,
      categoria: documento.categoria,
      descripcion: documento.descripcion ?? "",
    },
  });
  const error = (c: keyof ValoresEdicion) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Editar documento"
      descripcion="Puedes cambiar el nombre visible, la categoría y la descripción. El archivo no cambia."
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
    >
      <div className="grid gap-4">
        <Campo id="nombre" etiqueta="Nombre" error={error("nombre")} ayuda="La extensión del archivo se conserva.">
          <Input {...aria("nombre", error("nombre"))} className="h-10" {...register("nombre")} />
        </Campo>
        <Campo id="categoria" etiqueta="Categoría" error={error("categoria")}>
          <SelectControlado control={control} nombre="categoria" opciones={opciones(CATEGORIAS_DOCUMENTO)} error={error("categoria")} />
        </Campo>
        <Campo id="descripcion" etiqueta="Descripción" opcional error={error("descripcion")}>
          <Input {...aria("descripcion", error("descripcion"))} className="h-10" {...register("descripcion")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}
