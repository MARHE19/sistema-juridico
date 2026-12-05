"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";

import { ConfirmarAccion } from "@/components/confirmar-accion";
import { EstadoVacio } from "@/components/estado-vacio";
import { aria, Campo } from "@/components/formulario/campo";
import { CampoSelect } from "@/components/formulario/campo-select";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { NivelAcceso, Rol } from "@/generated/prisma/enums";
import { fechaDia, fechaDesdeInput, hoyEnLima } from "@/lib/formato";
import { NOMBRES_ROL } from "@/lib/permisos";

import { agregarAcceso, editarAcceso, quitarAcceso } from "../acciones";
import { esquemaEdicionAccesoCliente, esquemaNuevoAccesoCliente } from "../esquemas";

export type MiembroEquipo = {
  id: string;
  usuario: { id: string; nombre: string; rol: Rol; activo: boolean };
  nivel: NivelAcceso;
  verPagos: boolean;
  venceEl: string | null; // YYYY-MM-DD
  vigente: boolean;
  otorgadoPor: string;
};

type Candidato = { id: string; nombre: string; rol: Rol };

const NIVELES: { valor: NivelAcceso; etiqueta: string; detalle: string }[] = [
  { valor: "COLABORADOR", etiqueta: "Colaborador", detalle: "Ve y trabaja en el expediente; no elimina, no comparte ni gestiona pagos" },
  { valor: "LECTURA", etiqueta: "Lectura", detalle: "Solo ve el expediente, sus documentos, audiencias y tareas" },
];
/** El Select trabaja con texto ("si"/"no"); el formulario guarda un booleano. */
const PAGOS = [
  { valor: "no", etiqueta: "No", detalle: "No ve pagos ni honorarios" },
  { valor: "si", etiqueta: "Sí", detalle: "Ve pagos y honorarios (nunca los edita)" },
];

/**
 * Pestaña «Equipo» del expediente: responsable y personas con acceso
 * compartido. La ven todos los que tienen acceso; solo el responsable y el
 * Admin la gestionan (el servidor lo vuelve a verificar).
 */
export function SeccionEquipo({
  expedienteId,
  responsable,
  equipo,
  candidatos,
  puedeCompartir,
}: {
  expedienteId: string;
  responsable: { nombre: string; rol: Rol };
  equipo: MiembroEquipo[];
  candidatos: Candidato[];
  puedeCompartir: boolean;
}) {
  const [dialogo, setDialogo] = useState<{ miembro?: MiembroEquipo } | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Responsable: <b className="text-foreground">{responsable.nombre}</b> · Los administradores ven todos los expedientes.
        </p>
        {puedeCompartir && (
          <Button variant="outline" onClick={() => setDialogo({})} disabled={candidatos.length === 0}>
            <UserPlus aria-hidden /> Compartir
          </Button>
        )}
      </div>

      {equipo.length === 0 ? (
        <EstadoVacio titulo="Aún no se ha compartido con nadie." />
      ) : (
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Persona</TableHead>
                <TableHead>Acceso</TableHead>
                <TableHead className="hidden sm:table-cell">Pagos</TableHead>
                <TableHead>Vence</TableHead>
                <TableHead className="hidden md:table-cell">Otorgado por</TableHead>
                {puedeCompartir && <TableHead className="w-24 text-right">Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {equipo.map((m) => (
                <TableRow key={m.id} className={m.vigente ? undefined : "opacity-60"}>
                  <TableCell>
                    <div className="font-medium">{m.usuario.nombre}</div>
                    <div className="text-xs text-muted-foreground">
                      {NOMBRES_ROL[m.usuario.rol]}
                      {!m.usuario.activo && " · usuario desactivado"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Insignia tono={m.nivel === "COLABORADOR" ? "info" : "neutro"}>{m.nivel === "COLABORADOR" ? "Colaborador" : "Lectura"}</Insignia>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{m.verPagos ? "Ve pagos" : "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {m.venceEl ? fechaDia(fechaDesdeInput(m.venceEl)) : "Sin vencimiento"}
                    {!m.vigente && <Insignia tono="peligro" className="ml-1.5">Vencido</Insignia>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{m.otorgadoPor}</TableCell>
                  {puedeCompartir && (
                    <TableCell className="text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" aria-label={`Editar acceso de ${m.usuario.nombre}`} onClick={() => setDialogo({ miembro: m })}>
                        <Pencil aria-hidden />
                      </Button>
                      <ConfirmarAccion
                        disparador={
                          <Button variant="ghost" size="icon" aria-label={`Quitar a ${m.usuario.nombre}`} className="text-destructive">
                            <Trash2 aria-hidden />
                          </Button>
                        }
                        titulo="¿Quitar el acceso?"
                        descripcion={<><b>{m.usuario.nombre}</b> dejará de ver este expediente. Queda registrado en la auditoría.</>}
                        textoConfirmar="Quitar acceso"
                        accion={() => quitarAcceso(m.id)}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {dialogo && (
        <FormularioAcceso
          key={dialogo.miembro?.id ?? "nuevo"}
          expedienteId={expedienteId}
          miembro={dialogo.miembro}
          candidatos={candidatos}
          alCerrar={() => setDialogo(null)}
        />
      )}
    </div>
  );
}

type Valores = { usuarioId: string; nivel: string; verPagos: boolean; venceEl: string };

function FormularioAcceso({
  expedienteId,
  miembro,
  candidatos,
  alCerrar,
}: {
  expedienteId: string;
  miembro?: MiembroEquipo;
  candidatos: Candidato[];
  alCerrar: () => void;
}) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(
    miembro ? editarAcceso.bind(null, miembro.id) : agregarAcceso.bind(null, expedienteId),
    alCerrar,
  );
  const esquema = miembro ? esquemaEdicionAccesoCliente : esquemaNuevoAccesoCliente;
  const { register, control, handleSubmit, formState } = useForm<Valores>({
    resolver: zodResolver(esquema) as unknown as Resolver<Valores>,
    defaultValues: {
      usuarioId: miembro?.usuario.id ?? "",
      nivel: miembro?.nivel ?? "COLABORADOR",
      verPagos: miembro?.verPagos ?? false,
      venceEl: miembro?.venceEl ?? "",
    },
  });
  const error = (c: keyof Valores) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={miembro ? `Acceso de ${miembro.usuario.nombre}` : "Compartir expediente"}
      descripcion="Audiencias, documentos, partes, resoluciones y tareas siguen el mismo acceso."
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={miembro ? "Guardar cambios" : "Compartir"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {!miembro && (
          <Campo id="usuarioId" etiqueta="Persona" error={error("usuarioId")} className="sm:col-span-2">
            <SelectControlado
              control={control}
              nombre="usuarioId"
              opciones={candidatos.map((c) => ({ valor: c.id, etiqueta: c.nombre, detalle: NOMBRES_ROL[c.rol] }))}
              placeholder="Elige a un abogado o asistente"
              error={error("usuarioId")}
            />
          </Campo>
        )}
        <Campo id="nivel" etiqueta="Nivel de acceso" error={error("nivel")} className="sm:col-span-2">
          <SelectControlado control={control} nombre="nivel" opciones={NIVELES} error={error("nivel")} />
        </Campo>
        <Campo id="verPagos" etiqueta="Ver pagos y honorarios" error={error("verPagos")}>
          <Controller
            control={control}
            name="verPagos"
            render={({ field }) => (
              <CampoSelect
                id="verPagos"
                opciones={PAGOS}
                valor={field.value ? "si" : "no"}
                alCambiar={(v) => field.onChange(v === "si")}
                invalido={Boolean(error("verPagos"))}
                descritoPor={error("verPagos") ? "verPagos-error" : undefined}
              />
            )}
          />
        </Campo>
        <Campo id="venceEl" etiqueta="Vence el" opcional error={error("venceEl")} ayuda="Pasada esa fecha, el acceso deja de funcionar.">
          <Input {...aria("venceEl", error("venceEl"))} type="date" min={hoyEnLima()} className="h-10" {...register("venceEl")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}
