"use client";

import { KeyRound, LockOpen, MoreHorizontal, Pencil, Power, PowerOff } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Rol } from "@/generated/prisma/enums";
import type { EstadoFormulario } from "@/lib/errores";
import { fechaHora } from "@/lib/formato";
import { NOMBRES_ROL } from "@/lib/permisos";

import { cambiarEstadoUsuario, desbloquearUsuario } from "../acciones";
import { FormularioRestablecer, FormularioUsuario, type UsuarioEditable } from "./formularios-usuario";

export type FilaUsuarioUI = UsuarioEditable & {
  activo: boolean;
  ultimoAcceso: Date | null;
  bloqueado: boolean; // calculado en el servidor
  _count: { expedientesACargo: number; sesiones: number };
};

const TONO_ROL: Record<Rol, "alerta" | "info" | "neutro"> = { ADMIN: "alerta", ABOGADO: "info", ASISTENTE: "neutro" };

export function TablaUsuarios({ filas, adminId }: { filas: FilaUsuarioUI[]; adminId: string }) {
  const [dialogo, setDialogo] = useState<{ tipo: "editar" | "clave"; usuario: UsuarioEditable } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const ejecutar = (accion: () => Promise<EstadoFormulario>) =>
    iniciar(async () => {
      const r = await accion();
      if (r.ok) toast.success(r.mensaje);
      else toast.error(r.mensaje);
    });

  if (filas.length === 0) return <EstadoVacio titulo="No hay usuarios con esos filtros." />;

  return (
    <>
      <div className="-mx-1 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden md:table-cell">Último acceso</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Expedientes</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((u) => {
              const { bloqueado } = u;
              const esYo = u.id === adminId;
              return (
                <TableRow key={u.id} className={u.activo ? "" : "opacity-60"}>
                  <TableCell>
                    <div className="font-semibold">
                      {u.nombre}
                      {esYo && <Insignia tono="info" className="ml-2">Tú</Insignia>}
                    </div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <Insignia tono={TONO_ROL[u.rol]}>{NOMBRES_ROL[u.rol]}</Insignia>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Insignia tono={u.activo ? "exito" : "neutro"}>{u.activo ? "Activo" : "Inactivo"}</Insignia>
                    {bloqueado && <Insignia tono="peligro" className="ml-1.5">Bloqueado</Insignia>}
                    {u._count.sesiones > 0 && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {u._count.sesiones} sesión{u._count.sesiones === 1 ? "" : "es"} abierta{u._count.sesiones === 1 ? "" : "s"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-sm whitespace-nowrap md:table-cell">{u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : "Nunca"}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{u._count.expedientesACargo}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon" aria-label={`Acciones para ${u.nombre}`} disabled={pendiente} />}
                      >
                        <MoreHorizontal aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem onClick={() => setDialogo({ tipo: "editar", usuario: u })}>
                          <Pencil aria-hidden /> Editar datos y rol
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setDialogo({ tipo: "clave", usuario: u })}>
                          <KeyRound aria-hidden /> Restablecer contraseña
                        </DropdownMenuItem>
                        {bloqueado && (
                          <DropdownMenuItem onClick={() => ejecutar(() => desbloquearUsuario(u.id))}>
                            <LockOpen aria-hidden /> Levantar bloqueo
                          </DropdownMenuItem>
                        )}
                        {!esYo && (
                          <>
                            <DropdownMenuSeparator />
                            {u.activo ? (
                              <DropdownMenuItem variant="destructive" onClick={() => ejecutar(() => cambiarEstadoUsuario(u.id, false))}>
                                <PowerOff aria-hidden /> Desactivar
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => ejecutar(() => cambiarEstadoUsuario(u.id, true))}>
                                <Power aria-hidden /> Activar
                              </DropdownMenuItem>
                            )}
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {dialogo?.tipo === "editar" && <FormularioUsuario usuario={dialogo.usuario} alCerrar={() => setDialogo(null)} />}
      {dialogo?.tipo === "clave" && <FormularioRestablecer usuario={dialogo.usuario} alCerrar={() => setDialogo(null)} />}
    </>
  );
}
