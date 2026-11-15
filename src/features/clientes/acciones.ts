"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaCliente } from "./esquemas";

async function verificarDocumentoLibre(
  tx: Prisma.TransactionClient,
  tipoDocumento: Prisma.ClienteCreateInput["tipoDocumento"],
  numeroDocumento: string,
  excepto?: string,
) {
  const existente = await tx.cliente.findUnique({
    where: { tipoDocumento_numeroDocumento: { tipoDocumento, numeroDocumento } },
    select: { id: true, nombre: true, deletedAt: true },
  });
  if (existente && existente.id !== excepto) {
    throw new ErrorDeNegocio(
      existente.deletedAt
        ? `Ese documento pertenece a un cliente eliminado (${existente.nombre}). Pide al administrador que lo restaure.`
        : `Ya existe un cliente con ese documento: ${existente.nombre}.`,
      "numeroDocumento",
    );
  }
}

export async function crearCliente(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("clientes:crear");
    const r = esquemaCliente.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const id = await prisma.$transaction(async (tx) => {
      await verificarDocumentoLibre(tx, r.data.tipoDocumento, r.data.numeroDocumento);
      const cliente = await tx.cliente.create({
        data: {
          tipoDocumento: r.data.tipoDocumento,
          numeroDocumento: r.data.numeroDocumento,
          nombre: r.data.nombre,
          telefono: r.data.telefono ?? null,
          email: r.data.email ?? null,
          direccion: r.data.direccion ?? null,
          notas: r.data.notas ?? null,
        },
      });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "CREAR", entidad: "CLIENTE", entidadId: cliente.id,
        cambios: { despues: instantanea(cliente) },
      });
      return cliente.id;
    });
    revalidatePath("/clientes");
    return { ok: true, mensaje: `Cliente ${r.data.nombre} registrado.`, id };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarCliente(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("clientes:editar");
    const r = esquemaCliente.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      const actual = await tx.cliente.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El cliente ya no existe o fue eliminado.");
      await verificarDocumentoLibre(tx, r.data.tipoDocumento, r.data.numeroDocumento, id);

      const actualizado = await tx.cliente.update({
        where: { id },
        data: {
          tipoDocumento: r.data.tipoDocumento,
          numeroDocumento: r.data.numeroDocumento,
          nombre: r.data.nombre,
          telefono: r.data.telefono ?? null,
          email: r.data.email ?? null,
          direccion: r.data.direccion ?? null,
          notas: r.data.notas ?? null,
        },
      });

      // Mantiene sincronizada la parte "cliente" de sus expedientes vigentes.
      await tx.parte.updateMany({
        where: { esCliente: true, deletedAt: null, expediente: { clienteId: id, deletedAt: null } },
        data: { nombre: actualizado.nombre, tipoDocumento: actualizado.tipoDocumento, numeroDocumento: actualizado.numeroDocumento },
      });

      const cambios = diferencias(actual, actualizado);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "CLIENTE", entidadId: id, cambios });
      }
    });
    revalidatePath("/clientes");
    revalidatePath(`/clientes/${id}`);
    return { ok: true, mensaje: "Cliente actualizado.", id };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarCliente(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("clientes:eliminar");
    const nombre = await prisma.$transaction(async (tx) => {
      const actual = await tx.cliente.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El cliente ya no existe o fue eliminado.");
      const vigentes = await tx.expediente.count({ where: { clienteId: id, deletedAt: null } });
      if (vigentes > 0) {
        throw new ErrorDeNegocio(
          `No se puede eliminar: tiene ${vigentes} expediente${vigentes === 1 ? "" : "s"} vigente${vigentes === 1 ? "" : "s"}. Elimínalos o reasígnalos primero.`,
        );
      }
      await tx.cliente.update({ where: { id }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, {
        usuarioId: usuario.id, accion: "ELIMINAR", entidad: "CLIENTE", entidadId: id,
        cambios: { antes: instantanea(actual) },
      });
      return actual.nombre;
    });
    revalidatePath("/clientes");
    return { ok: true, mensaje: `Cliente ${nombre} eliminado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}
