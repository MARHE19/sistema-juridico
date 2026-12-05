"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { Especialidad, Rol } from "@/generated/prisma/enums";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, type EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput } from "@/lib/formato";
import { tienePermiso } from "@/lib/permisos";
import { autorizar } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { construirCodigoExpediente } from "./codigo";
import { esquemaCrearExpediente, esquemaEditarExpediente } from "./esquemas";

type Tx = Prisma.TransactionClient;

// ── Reglas compartidas ───────────────────────────────────────────────────────

/** Verifica que cliente, juzgado, abogado y etapa existan y sean utilizables. */
async function validarReferencias(
  tx: Tx,
  d: { clienteId: string; juzgadoId: string; abogadoResponsableId: string; etapaId: string; especialidad: Especialidad },
  actual?: { juzgadoId: string; abogadoResponsableId: string; etapaId: string },
) {
  const [cliente, juzgado, abogado, etapa] = await Promise.all([
    tx.cliente.findFirst({ where: { id: d.clienteId, deletedAt: null } }),
    tx.juzgado.findUnique({ where: { id: d.juzgadoId } }),
    tx.usuario.findUnique({ where: { id: d.abogadoResponsableId }, select: { rol: true, activo: true } }),
    tx.etapaProcesal.findUnique({ where: { id: d.etapaId } }),
  ]);
  if (!cliente) throw new ErrorDeNegocio("El cliente no existe o fue eliminado.", "clienteId");
  if (!juzgado || (!juzgado.activo && juzgado.id !== actual?.juzgadoId)) {
    throw new ErrorDeNegocio("Selecciona un juzgado activo.", "juzgadoId");
  }
  const abogadoValido = abogado && (abogado.rol === Rol.ADMIN || abogado.rol === Rol.ABOGADO);
  if (!abogadoValido || (!abogado.activo && d.abogadoResponsableId !== actual?.abogadoResponsableId)) {
    throw new ErrorDeNegocio("El responsable debe ser un abogado activo del estudio.", "abogadoResponsableId");
  }
  if (!etapa || (!etapa.activo && etapa.id !== actual?.etapaId)) {
    throw new ErrorDeNegocio("Selecciona una etapa procesal activa.", "etapaId");
  }
  if (etapa.especialidad && etapa.especialidad !== d.especialidad) {
    throw new ErrorDeNegocio("La etapa elegida no corresponde a la especialidad.", "etapaId");
  }
  return cliente;
}

/** Primera etapa de la especialidad (o la común), para quien no puede elegirla. */
async function etapaInicial(tx: Tx, especialidad: Especialidad): Promise<string> {
  const etapa =
    (await tx.etapaProcesal.findFirst({ where: { activo: true, especialidad }, orderBy: { orden: "asc" } })) ??
    (await tx.etapaProcesal.findFirst({ where: { activo: true, especialidad: null }, orderBy: { orden: "asc" } }));
  if (!etapa) throw new ErrorDeNegocio("No hay etapas procesales configuradas.");
  return etapa.id;
}

async function verificarCodigoLibre(tx: Tx, codigo: string, excepto?: string) {
  const existente = await tx.expediente.findUnique({ where: { codigo }, select: { id: true, deletedAt: true } });
  if (existente && existente.id !== excepto) {
    throw new ErrorDeNegocio(
      existente.deletedAt
        ? `El expediente ${codigo} fue eliminado anteriormente. Pide al administrador que lo restaure.`
        : `El expediente ${codigo} ya está registrado.`,
      "numero",
    );
  }
}

// ── Crear ────────────────────────────────────────────────────────────────────

export async function crearExpediente(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:crear");
    const resultado = esquemaCrearExpediente.safeParse(desdeFormData(formData));
    if (!resultado.success) return erroresDeValidacion(resultado.error);
    const d = resultado.data;

    // Quien no puede cambiar estado/etapa ni honorarios recibe los valores iniciales.
    const puedeEstado = tienePermiso(usuario.rol, "expedientes:cambiarEstado");
    const puedeHonorarios = tienePermiso(usuario.rol, "pagos:editar");
    const codigo = construirCodigoExpediente(d);

    const id = await prisma.$transaction(async (tx) => {
      const etapaId = puedeEstado ? d.etapaId : await etapaInicial(tx, d.especialidad);
      const estado = puedeEstado ? d.estado : "EN_TRAMITE";
      const cliente = await validarReferencias(tx, { ...d, etapaId });
      await verificarCodigoLibre(tx, codigo);

      const rolContraria = d.rolCliente === "DEMANDANTE" ? "DEMANDADO" : "DEMANDANTE";
      const expediente = await tx.expediente.create({
        data: {
          codigo,
          numero: d.numero,
          incidente: d.incidente ?? null,
          anio: d.anio,
          especialidad: d.especialidad,
          materia: d.materia,
          sumilla: d.sumilla ?? null,
          estado,
          honorariosPactados: puedeHonorarios ? d.honorariosPactados : "0",
          fechaInicio: fechaDesdeInput(d.fechaInicio),
          fechaConclusion: estado === "CONCLUIDO" && d.fechaConclusion ? fechaDesdeInput(d.fechaConclusion) : null,
          observaciones: d.observaciones ?? null,
          clienteId: cliente.id,
          juzgadoId: d.juzgadoId,
          abogadoResponsableId: d.abogadoResponsableId,
          etapaId,
          partes: {
            create: [
              {
                tipo: d.rolCliente,
                nombre: cliente.nombre,
                tipoDocumento: cliente.tipoDocumento,
                numeroDocumento: cliente.numeroDocumento,
                esCliente: true,
              },
              ...(d.contrariaNombre
                ? [
                    {
                      tipo: rolContraria,
                      nombre: d.contrariaNombre,
                      tipoDocumento: d.contrariaTipoDocumento ?? null,
                      numeroDocumento: d.contrariaNumeroDocumento ?? null,
                      abogado: d.contrariaAbogado ?? null,
                    } as const,
                  ]
                : []),
            ],
          },
        },
      });

      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        accion: "CREAR",
        entidad: "EXPEDIENTE",
        entidadId: expediente.id,
        cambios: { despues: instantanea(expediente) },
      });
      return expediente.id;
    });

    revalidatePath("/expedientes");
    return { ok: true, mensaje: `Expediente ${codigo} registrado.`, id };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Editar ───────────────────────────────────────────────────────────────────

export async function editarExpediente(
  id: string,
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:editar");
    const resultado = esquemaEditarExpediente.safeParse(desdeFormData(formData));
    if (!resultado.success) return erroresDeValidacion(resultado.error);
    const d = resultado.data;
    const codigo = construirCodigoExpediente(d);

    await prisma.$transaction(async (tx) => {
      const actual = await tx.expediente.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El expediente ya no existe o fue eliminado.");

      // Permisos por campo, verificados en el servidor (no basta con deshabilitar el control).
      if (
        !tienePermiso(usuario.rol, "expedientes:cambiarEstado") &&
        (d.estado !== actual.estado || d.etapaId !== actual.etapaId)
      ) {
        throw new ErrorDeAutorizacion("SIN_PERMISO");
      }
      if (
        !tienePermiso(usuario.rol, "pagos:editar") &&
        Number(d.honorariosPactados) !== Number(actual.honorariosPactados)
      ) {
        throw new ErrorDeAutorizacion("SIN_PERMISO");
      }

      const cliente = await validarReferencias(tx, d, actual);
      if (codigo !== actual.codigo) await verificarCodigoLibre(tx, codigo, id);

      const actualizado = await tx.expediente.update({
        where: { id },
        data: {
          codigo,
          numero: d.numero,
          incidente: d.incidente ?? null,
          anio: d.anio,
          especialidad: d.especialidad,
          materia: d.materia,
          sumilla: d.sumilla ?? null,
          estado: d.estado,
          honorariosPactados: d.honorariosPactados,
          fechaInicio: fechaDesdeInput(d.fechaInicio),
          fechaConclusion: d.fechaConclusion ? fechaDesdeInput(d.fechaConclusion) : null,
          observaciones: d.observaciones ?? null,
          clienteId: cliente.id,
          juzgadoId: d.juzgadoId,
          abogadoResponsableId: d.abogadoResponsableId,
          etapaId: d.etapaId,
        },
      });

      // Si cambió el cliente, la parte que representa al estudio se actualiza con sus datos.
      if (actual.clienteId !== cliente.id) {
        await tx.parte.updateMany({
          where: { expedienteId: id, esCliente: true, deletedAt: null },
          data: { nombre: cliente.nombre, tipoDocumento: cliente.tipoDocumento, numeroDocumento: cliente.numeroDocumento },
        });
      }

      const cambios = diferencias(actual, actualizado);
      if (Object.keys(cambios.despues).length > 0) {
        await registrarAuditoria(tx, {
          usuarioId: usuario.id,
          accion: "ACTUALIZAR",
          entidad: "EXPEDIENTE",
          entidadId: id,
          cambios,
        });
      }
    });

    revalidatePath("/expedientes");
    revalidatePath(`/expedientes/${id}`);
    return { ok: true, mensaje: `Expediente ${codigo} actualizado.`, id };
  } catch (error) {
    return respuestaDeError(error);
  }
}

// ── Eliminar (borrado lógico en cascada) ─────────────────────────────────────

export async function eliminarExpediente(id: string): Promise<EstadoFormulario> {
  try {
    const usuario = await autorizar("expedientes:eliminar");

    const codigo = await prisma.$transaction(async (tx) => {
      const actual = await tx.expediente.findFirst({ where: { id, deletedAt: null } });
      if (!actual) throw new ErrorDeNegocio("El expediente ya no existe o fue eliminado.");

      const ahora = new Date();
      const vivos = { expedienteId: id, deletedAt: null };
      const marcar = { data: { deletedAt: ahora } };
      // Secuencial: una transacción interactiva usa una sola conexión.
      const partes = await tx.parte.updateMany({ where: vivos, ...marcar });
      const audiencias = await tx.audiencia.updateMany({ where: vivos, ...marcar });
      const resoluciones = await tx.resolucion.updateMany({ where: vivos, ...marcar });
      const documentos = await tx.documento.updateMany({ where: vivos, ...marcar });
      const pagos = await tx.pago.updateMany({ where: vivos, ...marcar });
      const tareas = await tx.tarea.updateMany({ where: vivos, ...marcar });
      await tx.expediente.update({ where: { id }, data: { deletedAt: ahora } });

      await registrarAuditoria(tx, {
        usuarioId: usuario.id,
        accion: "ELIMINAR",
        entidad: "EXPEDIENTE",
        entidadId: id,
        cambios: {
          antes: instantanea(actual),
          relacionadosEliminados: {
            partes: partes.count,
            audiencias: audiencias.count,
            resoluciones: resoluciones.count,
            documentos: documentos.count,
            pagos: pagos.count,
            tareas: tareas.count,
          },
        },
      });
      return actual.codigo;
    });

    revalidatePath("/expedientes");
    return { ok: true, mensaje: `Expediente ${codigo} eliminado.` };
  } catch (error) {
    return respuestaDeError(error);
  }
}
