"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import type { EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput, soles } from "@/lib/formato";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { esquemaPago } from "./esquemas";

type DatosPago = ReturnType<typeof esquemaPago.parse>;

/** El cliente debe estar vigente y, si hay expediente, ser el cliente de ese expediente. */
async function validarCoherencia(tx: Prisma.TransactionClient, d: DatosPago) {
  const cliente = await tx.cliente.findFirst({ where: { id: d.clienteId, deletedAt: null }, select: { id: true } });
  if (!cliente) throw new ErrorDeNegocio("El cliente no existe o fue eliminado.", "clienteId");
  if (d.expedienteId) {
    const exp = await tx.expediente.findFirst({ where: { id: d.expedienteId, deletedAt: null }, select: { clienteId: true } });
    if (!exp) throw new ErrorDeNegocio("El expediente no existe o fue eliminado.", "expedienteId");
    if (exp.clienteId !== d.clienteId) throw new ErrorDeNegocio("El expediente no pertenece a ese cliente.", "expedienteId");
  }
}

const datos = (d: DatosPago) => ({
  clienteId: d.clienteId,
  expedienteId: d.expedienteId ?? null,
  monto: d.monto,
  fecha: fechaDesdeInput(d.fecha),
  metodo: d.metodo,
  concepto: d.concepto,
  numeroOperacion: d.numeroOperacion ?? null,
  observaciones: d.observaciones ?? null,
});

function refrescar(clienteId: string, expedienteId?: string | null) {
  revalidatePath("/pagos");
  revalidatePath(`/clientes/${clienteId}`);
  if (expedienteId) revalidatePath(`/expedientes/${expedienteId}`);
}

export async function crearPago(_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("pagos:crear");
    const r = esquemaPago.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    await prisma.$transaction(async (tx) => {
      await validarCoherencia(tx, r.data);
      const pago = await tx.pago.create({ data: { ...datos(r.data), registradoPorId: usuario.id } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "CREAR", entidad: "PAGO", entidadId: pago.id, cambios: { despues: instantanea(pago) } });
    });
    refrescar(r.data.clienteId, r.data.expedienteId);
    return { ok: true, mensaje: `Pago de ${soles(r.data.monto)} registrado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function editarPago(id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("pagos:editar");
    const r = esquemaPago.safeParse(desdeFormData(fd));
    if (!r.success) return erroresDeValidacion(r.error);

    const anterior = await prisma.$transaction(async (tx) => {
      const actual = await tx.pago.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El pago ya no existe o fue eliminado.");
      await validarCoherencia(tx, r.data);
      const actualizado = await tx.pago.update({ where: { id }, data: datos(r.data) });
      const cambios = diferencias(actual, actualizado);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ACTUALIZAR", entidad: "PAGO", entidadId: id, cambios });
      }
      return actual;
    });
    refrescar(r.data.clienteId, r.data.expedienteId);
    if (anterior.expedienteId !== (r.data.expedienteId ?? null)) refrescar(anterior.clienteId, anterior.expedienteId);
    return { ok: true, mensaje: "Pago actualizado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}

export async function eliminarPago(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("pagos:eliminar");
    const actual = await prisma.$transaction(async (tx) => {
      const pago = await tx.pago.findFirst({ where: { id, deletedAt: null } });
      if (!pago) throw new ErrorDeNegocio("El pago ya no existe o fue eliminado.");
      await tx.pago.update({ where: { id }, data: { deletedAt: new Date() } });
      await registrarAuditoria(tx, { usuarioId: usuario.id, accion: "ELIMINAR", entidad: "PAGO", entidadId: id, cambios: { antes: instantanea(pago) } });
      return pago;
    });
    refrescar(actual.clienteId, actual.expedienteId);
    return { ok: true, mensaje: "Pago eliminado." };
  } catch (error) {
    return respuestaDeError(error);
  }
}
