"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { aria, Campo } from "@/components/formulario/campo";
import { DialogoFormulario } from "@/components/formulario/dialogo-formulario";
import { SelectControlado } from "@/components/formulario/select-controlado";
import { useAccionFormulario } from "@/components/formulario/use-accion-formulario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Rol } from "@/generated/prisma/enums";
import { NOMBRES_ROL } from "@/lib/permisos";

import { crearUsuario, editarUsuario, restablecerContrasena } from "../acciones";
import {
  esquemaCrearUsuario,
  esquemaEditarUsuario,
  esquemaRestablecer,
  type EntradaCrearUsuario,
  type EntradaRestablecer,
} from "../esquemas";

export type UsuarioEditable = { id: string; nombre: string; email: string; rol: Rol };
type ValoresUsuario = { [K in keyof EntradaCrearUsuario]-?: string };
type ValoresClave = { [K in keyof EntradaRestablecer]-?: string };

const ROLES = (Object.keys(NOMBRES_ROL) as Rol[]).map((r) => ({ valor: r, etiqueta: NOMBRES_ROL[r] }));
const AYUDA_CLAVE = "Mínimo 10 caracteres, con letras y números.";

export function FormularioUsuario({ usuario, alCerrar }: { usuario?: UsuarioEditable; alCerrar: () => void }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(usuario ? editarUsuario.bind(null, usuario.id) : crearUsuario, alCerrar);
  const { register, control, handleSubmit, formState } = useForm<ValoresUsuario>({
    resolver: zodResolver(usuario ? esquemaEditarUsuario : esquemaCrearUsuario) as unknown as Resolver<ValoresUsuario>,
    defaultValues: { nombre: usuario?.nombre ?? "", email: usuario?.email ?? "", rol: usuario?.rol ?? "ABOGADO", contrasena: "", confirmacion: "" },
  });
  const error = (c: keyof ValoresUsuario) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo={usuario ? "Editar usuario" : "Nuevo usuario"}
      descripcion={usuario ? "El cambio de rol tiene efecto inmediato." : "Comparte la contraseña inicial por un medio seguro; el usuario podrá cambiarla en Configuración."}
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar={usuario ? "Guardar cambios" : "Crear usuario"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="nombre" etiqueta="Nombre completo" error={error("nombre")} className="sm:col-span-2">
          <Input {...aria("nombre", error("nombre"))} className="h-10" {...register("nombre")} />
        </Campo>
        <Campo id="email" etiqueta="Correo (usuario de acceso)" error={error("email")}>
          <Input {...aria("email", error("email"))} type="email" autoComplete="off" className="h-10" {...register("email")} />
        </Campo>
        <Campo id="rol" etiqueta="Rol" error={error("rol")}>
          <SelectControlado control={control} nombre="rol" opciones={ROLES} error={error("rol")} />
        </Campo>
        {!usuario && (
          <>
            <Campo id="contrasena" etiqueta="Contraseña inicial" error={error("contrasena")} ayuda={AYUDA_CLAVE}>
              <Input {...aria("contrasena", error("contrasena"))} type="password" autoComplete="new-password" className="h-10" {...register("contrasena")} />
            </Campo>
            <Campo id="confirmacion" etiqueta="Confirmar contraseña" error={error("confirmacion")}>
              <Input {...aria("confirmacion", error("confirmacion"))} type="password" autoComplete="new-password" className="h-10" {...register("confirmacion")} />
            </Campo>
          </>
        )}
      </div>
    </DialogoFormulario>
  );
}

export function FormularioRestablecer({ usuario, alCerrar }: { usuario: UsuarioEditable; alCerrar: () => void }) {
  const { enviar, pendiente, errorServidor } = useAccionFormulario(restablecerContrasena.bind(null, usuario.id), alCerrar);
  const { register, handleSubmit, formState } = useForm<ValoresClave>({
    resolver: zodResolver(esquemaRestablecer) as unknown as Resolver<ValoresClave>,
    defaultValues: { contrasena: "", confirmacion: "" },
  });
  const error = (c: keyof ValoresClave) => formState.errors[c]?.message ?? errorServidor(c);

  return (
    <DialogoFormulario
      abierto
      alCerrar={alCerrar}
      titulo="Restablecer contraseña"
      descripcion={`Nueva contraseña para ${usuario.nombre}. Se cerrarán sus sesiones abiertas.`}
      alEnviar={handleSubmit(enviar)}
      pendiente={pendiente}
      textoEnviar="Restablecer"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="contrasena" etiqueta="Nueva contraseña" error={error("contrasena")} ayuda={AYUDA_CLAVE}>
          <Input {...aria("contrasena", error("contrasena"))} type="password" autoComplete="new-password" className="h-10" {...register("contrasena")} />
        </Campo>
        <Campo id="confirmacion" etiqueta="Confirmar" error={error("confirmacion")}>
          <Input {...aria("confirmacion", error("confirmacion"))} type="password" autoComplete="new-password" className="h-10" {...register("confirmacion")} />
        </Campo>
      </div>
    </DialogoFormulario>
  );
}

export function BotonNuevoUsuario() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button size="lg" onClick={() => setAbierto(true)}>
        <UserPlus aria-hidden /> Nuevo usuario
      </Button>
      {abierto && <FormularioUsuario alCerrar={() => setAbierto(false)} />}
    </>
  );
}
