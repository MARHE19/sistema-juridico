"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";

import { CampoSelect, type Opcion } from "./campo-select";

/** CampoSelect conectado a react-hook-form. */
export function SelectControlado<T extends FieldValues>({
  control,
  nombre,
  opciones,
  error,
  placeholder,
  deshabilitado,
  alCambiar,
}: {
  control: Control<T>;
  nombre: Path<T>;
  opciones: Opcion[];
  error?: string;
  placeholder?: string;
  deshabilitado?: boolean;
  alCambiar?: (valor: string) => void;
}) {
  return (
    <Controller
      control={control}
      name={nombre}
      render={({ field }) => (
        <CampoSelect
          id={nombre}
          opciones={opciones}
          valor={field.value ?? ""}
          alCambiar={(v) => {
            field.onChange(v);
            alCambiar?.(v);
          }}
          placeholder={placeholder}
          deshabilitado={deshabilitado}
          invalido={Boolean(error)}
          descritoPor={error ? `${nombre}-error` : undefined}
        />
      )}
    />
  );
}
