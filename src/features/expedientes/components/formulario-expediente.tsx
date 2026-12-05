"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { CampoSelect } from "@/components/formulario/campo-select";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EstadoFormulario } from "@/lib/errores";
import { ESTADOS_EXPEDIENTE, opciones, TIPOS_DOCUMENTO_IDENTIDAD, TIPOS_PARTE } from "@/lib/etiquetas";

import { CODIGO_EXPEDIENTE_REGEX, NOMBRES_ESPECIALIDAD } from "../codigo";
import type { OpcionesFormularioExpediente } from "../consultas";
import { esquemaCrearExpediente, esquemaEditarExpediente, type EntradaCrearExpediente } from "../esquemas";

/** Todos los controles del formulario manejan texto. */
export type ValoresExpediente = { [K in keyof EntradaCrearExpediente]-?: string };

type Props = {
  modo: "crear" | "editar";
  accion: (previo: EstadoFormulario, fd: FormData) => Promise<EstadoFormulario>;
  opciones: OpcionesFormularioExpediente;
  valoresIniciales: ValoresExpediente;
  /** Qué campos puede cambiar (el servidor lo vuelve a verificar). */
  permisos: { estado: boolean; honorarios: boolean; responsable: boolean };
  urlCancelar: string;
};

export function FormularioExpediente({ modo, accion, opciones: catalogo, valoresIniciales, permisos, urlCancelar }: Props) {
  const router = useRouter();
  // Tras guardar: aviso y navegación a la ficha.
  const { estado, enviar: enviarAccion, pendiente, errorServidor } = useAccionFormulario(accion, (e) =>
    router.push(`/expedientes/${e.id}`),
  );

  const { register, control, handleSubmit, setValue, getValues, formState } = useForm<ValoresExpediente>({
    resolver: zodResolver(modo === "crear" ? esquemaCrearExpediente : esquemaEditarExpediente) as unknown as Resolver<ValoresExpediente>,
    defaultValues: valoresIniciales,
  });

  const enviar = handleSubmit(enviarAccion);
  const error = (campo: keyof ValoresExpediente) => formState.errors[campo]?.message ?? errorServidor(campo);

  // Vista previa del código, como en el prototipo.
  const [numero, incidente, anio, especialidad, estadoElegido] = useWatch({
    control,
    name: ["numero", "incidente", "anio", "especialidad", "estado"],
  });
  const codigo = numero ? `${numero}${incidente ? `-${incidente}` : ""}-${anio}-${especialidad || "??"}` : "";
  const codigoValido = CODIGO_EXPEDIENTE_REGEX.test(codigo);

  // Etapas: las propias de la especialidad (p. ej. Penal) o, si no tiene, las comunes.
  const etapasDe = useCallback(
    (esp: string) => {
      const propias = catalogo.etapas.filter((e) => e.especialidad === esp);
      return propias.length ? propias : catalogo.etapas.filter((e) => !e.especialidad);
    },
    [catalogo.etapas],
  );
  const etapas = etapasDe(especialidad);
  const juzgados = useMemo(() => {
    const filtrados = catalogo.juzgados.filter((j) => !j.especialidad || j.especialidad === especialidad);
    return filtrados.length ? filtrados : catalogo.juzgados;
  }, [catalogo.juzgados, especialidad]);

  const alCambiarEspecialidad = (valor: string) => {
    setValue("especialidad", valor, { shouldValidate: formState.isSubmitted });
    // Si la etapa actual no corresponde a la nueva especialidad, se propone la inicial.
    const disponibles = etapasDe(valor);
    if (!disponibles.some((e) => e.id === getValues("etapaId"))) {
      setValue("etapaId", disponibles[0]?.id ?? "", { shouldValidate: formState.isSubmitted });
    }
  };

  const select = (
    nombre: keyof ValoresExpediente,
    lista: { valor: string; etiqueta: string; detalle?: string }[],
    extra?: { deshabilitado?: boolean; alCambiar?: (v: string) => void; placeholder?: string },
  ) => (
    <Controller
      control={control}
      name={nombre}
      render={({ field }) => (
        <CampoSelect
          id={nombre}
          opciones={lista}
          valor={field.value}
          alCambiar={extra?.alCambiar ?? field.onChange}
          deshabilitado={extra?.deshabilitado}
          placeholder={extra?.placeholder}
          invalido={Boolean(error(nombre))}
          descritoPor={error(nombre) ? `${nombre}-error` : undefined}
        />
      )}
    />
  );

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje && estado.errores && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{estado.mensaje}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Número de expediente</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo id="numero" etiqueta="Número" error={error("numero")}>
              <Input {...aria("numero", error("numero"))} inputMode="numeric" placeholder="2234" className="h-10" {...register("numero")} />
            </Campo>
            <Campo id="incidente" etiqueta="Incidente" opcional error={error("incidente")}>
              <Input {...aria("incidente", error("incidente"))} inputMode="numeric" placeholder="0" className="h-10" {...register("incidente")} />
            </Campo>
            <Campo id="anio" etiqueta="Año" error={error("anio")}>
              <Input {...aria("anio", error("anio"))} inputMode="numeric" className="h-10" {...register("anio")} />
            </Campo>
            <Campo id="especialidad" etiqueta="Especialidad" error={error("especialidad")}>
              {select(
                "especialidad",
                Object.entries(NOMBRES_ESPECIALIDAD).map(([valor, etiqueta]) => ({ valor, etiqueta: `${valor} · ${etiqueta}` })),
                { alCambiar: alCambiarEspecialidad },
              )}
            </Campo>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed bg-muted/40 px-4 py-3" aria-live="polite">
            <span className="text-sm text-muted-foreground">Código que se guardará:</span>
            <span className="font-mono text-lg font-semibold text-primary">{codigo || "—"}</span>
            {codigo && (
              <span className={codigoValido ? "text-sm font-medium text-exito" : "text-sm font-medium text-destructive"}>
                {codigoValido ? "Formato correcto" : "Revisa el formato"}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Proceso</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Campo id="materia" etiqueta="Materia" error={error("materia")} className="md:col-span-2">
            <Input {...aria("materia", error("materia"))} placeholder="Ej. Desalojo por ocupación precaria" className="h-10" {...register("materia")} />
          </Campo>
          <Campo id="sumilla" etiqueta="Sumilla" opcional error={error("sumilla")} className="md:col-span-2">
            <Textarea {...aria("sumilla", error("sumilla"))} rows={2} placeholder="Resumen breve del caso" {...register("sumilla")} />
          </Campo>
          <Campo id="juzgadoId" etiqueta="Juzgado" error={error("juzgadoId")} className="md:col-span-2">
            {select("juzgadoId", juzgados.map((j) => ({ valor: j.id, etiqueta: j.nombre })))}
          </Campo>
          <Campo
            id="etapaId"
            etiqueta="Etapa procesal"
            error={error("etapaId")}
            ayuda={!permisos.estado ? "Solo el responsable, un abogado colaborador o el administrador pueden cambiarla." : undefined}
          >
            {select("etapaId", etapas.map((e) => ({ valor: e.id, etiqueta: e.nombre })), {
              deshabilitado: !permisos.estado,
              placeholder: especialidad ? "Selecciona…" : "Elige primero la especialidad",
            })}
          </Campo>
          <Campo
            id="estado"
            etiqueta="Estado"
            error={error("estado")}
            ayuda={!permisos.estado ? "Solo el responsable, un abogado colaborador o el administrador pueden cambiarlo." : undefined}
          >
            {select("estado", opciones(ESTADOS_EXPEDIENTE), { deshabilitado: !permisos.estado })}
          </Campo>
          <Campo id="fechaInicio" etiqueta="Fecha de inicio" error={error("fechaInicio")}>
            <Input {...aria("fechaInicio", error("fechaInicio"))} type="date" className="h-10" {...register("fechaInicio")} />
          </Campo>
          <Campo
            id="fechaConclusion"
            etiqueta="Fecha de conclusión"
            opcional={estadoElegido !== "CONCLUIDO"}
            error={error("fechaConclusion")}
          >
            <Input {...aria("fechaConclusion", error("fechaConclusion"))} type="date" className="h-10" {...register("fechaConclusion")} />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cliente y partes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Campo id="clienteId" etiqueta="Cliente" error={error("clienteId")}>
            {select(
              "clienteId",
              catalogo.clientes.map((c) => ({ valor: c.id, etiqueta: c.nombre, detalle: `${c.tipoDocumento} ${c.numeroDocumento}` })),
            )}
          </Campo>
          {modo === "crear" ? (
            <>
              <Campo id="rolCliente" etiqueta="El cliente es" error={error("rolCliente")}>
                {select("rolCliente", opciones(TIPOS_PARTE))}
              </Campo>
              <Campo id="contrariaNombre" etiqueta="Parte contraria" opcional error={error("contrariaNombre")} className="md:col-span-2">
                <Input
                  {...aria("contrariaNombre", error("contrariaNombre"))}
                  placeholder="Ej. Inversiones Sur S.A.C."
                  className="h-10"
                  {...register("contrariaNombre")}
                />
              </Campo>
              <Campo id="contrariaTipoDocumento" etiqueta="Documento de la parte contraria" opcional error={error("contrariaTipoDocumento")}>
                {select("contrariaTipoDocumento", opciones(TIPOS_DOCUMENTO_IDENTIDAD), { placeholder: "Sin documento" })}
              </Campo>
              <Campo id="contrariaNumeroDocumento" etiqueta="Número de documento" opcional error={error("contrariaNumeroDocumento")}>
                <Input {...aria("contrariaNumeroDocumento", error("contrariaNumeroDocumento"))} className="h-10" {...register("contrariaNumeroDocumento")} />
              </Campo>
              <Campo id="contrariaAbogado" etiqueta="Abogado de la parte contraria" opcional error={error("contrariaAbogado")} className="md:col-span-2">
                <Input {...aria("contrariaAbogado", error("contrariaAbogado"))} className="h-10" {...register("contrariaAbogado")} />
              </Campo>
            </>
          ) : (
            <p className="self-end text-sm text-muted-foreground md:pb-2">
              Las demás partes se gestionan desde la ficha del expediente.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Responsable y honorarios</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Campo
            id="abogadoResponsableId"
            etiqueta="Abogado responsable"
            error={error("abogadoResponsableId")}
            ayuda={
              permisos.responsable
                ? undefined
                : modo === "crear"
                  ? "Quien crea el expediente queda como responsable."
                  : "Solo el administrador puede reasignarlo."
            }
          >
            {select("abogadoResponsableId", catalogo.abogados.map((a) => ({ valor: a.id, etiqueta: a.nombre })), {
              deshabilitado: !permisos.responsable,
            })}
          </Campo>
          {permisos.honorarios ? (
            <Campo id="honorariosPactados" etiqueta="Honorarios pactados (S/)" error={error("honorariosPactados")}>
              <Input
                {...aria("honorariosPactados", error("honorariosPactados"))}
                inputMode="decimal"
                placeholder="0.00"
                className="h-10"
                {...register("honorariosPactados")}
              />
            </Campo>
          ) : (
            <div className="flex items-end gap-2 pb-2 text-sm text-muted-foreground">
              <Lock className="size-4" aria-hidden /> Los honorarios los registra el abogado responsable o el administrador.
            </div>
          )}
          <Campo id="observaciones" etiqueta="Observaciones" opcional error={error("observaciones")} className="md:col-span-2">
            <Textarea {...aria("observaciones", error("observaciones"))} rows={3} {...register("observaciones")} />
          </Campo>
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-end gap-2">
        <Link href={urlCancelar} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
        <Button type="submit" size="lg" disabled={pendiente}>
          {pendiente && <Loader2 className="animate-spin" aria-hidden />}
          {modo === "crear" ? "Registrar expediente" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
