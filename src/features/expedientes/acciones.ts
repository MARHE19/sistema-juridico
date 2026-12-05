"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { Especialidad, Rol } from "@/generated/prisma/enums";
import { ErrorDeNegocio, erroresDeValidacion, respuestaDeError } from "@/lib/acciones";
import { autorizarEnExpediente, clientesVisibles } from "@/lib/acceso";
import { diferencias, instantanea, registrarAuditoria } from "@/lib/auditoria";
import { prisma } from "@/lib/db";
import { ErrorDeAutorizacion, type EstadoFormulario } from "@/lib/errores";
import { fechaDesdeInput } from "@/lib/formato";
import { autorizar, type UsuarioActual } from "@/lib/sesion";
import { desdeFormData } from "@/lib/validacion";

import { construirCodigoExpediente } from "./codigo";
import { esquemaCrearExpediente, esquemaEditarExpediente } from "./esquemas";

type Tx = Prisma.TransactionClient;

// ── Reglas compartidas ───────────────────────────────────────────────────────

/**
 * Verifica que cliente, juzgado, abogado y etapa existan y sean utilizables.
 * El cliente debe ser uno que el usuario puede ver (o el actual del expediente).
 */
async function validarReferencias(
  tx: Tx,
  usuario: UsuarioActual,
  d: { clienteId: string; juzgadoId: string; abogadoResponsableId: string; etapaId: string; especialidad: Especialidad },
  actual?: { clienteId: string; juzgadoId: string; abogadoResponsableId: string; etapaId: string },
) {
  const clienteVisible = d.clienteId === actual?.clienteId ? { deletedAt: null } : clientesVisibles(usuario);
  const [cliente, juzgado, abogado, etapa] = await Promise.all([
    tx.cliente.findFirst({ where: { AND: [{ id: d.clienteId }, clienteVisible] } }),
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
    // Solo Admin y Abogado crean expedientes; quien lo crea queda como
    // responsable (con todos sus permisos), salvo el Admin, que elige al responsable.
    const usuario = await autorizar("expedientes:crear");
    const resultado = esquemaCrearExpediente.safeParse(desdeFormData(formData));
    if (!resultado.success) return erroresDeValidacion(resultado.error);
    const d = {
      ...resultado.data,
      abogadoResponsableId: usuario.rol === Rol.ADMIN ? resultado.data.abogadoResponsableId : usuario.id,
    };
    const { etapaId, estado } = d;
    const codigo = construirCodigoExpediente(d);

    const id = await prisma.$transaction(async (tx) => {
      const cliente = await validarReferencias(tx, usuario, d);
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
          honorariosPactados: d.honorariosPactados,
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
    const resultado = esquemaEditarExpediente.safeParse(desdeFormData(formData));
    if (!resultado.success) return erroresDeValidacion(resultado.error);
    const d = resultado.data;
    const codigo = construirCodigoExpediente(d);

    await prisma.$transaction(async (tx) => {
      // Responsable, colaborador o Admin; la lectura no edita.
      const { usuario, acceso } = await autorizarEnExpediente(id, "editar", tx);
      const { permisos } = acceso;
      const actual = await tx.expediente.findUniqueOrThrow({ where: { id } });

      // Permisos por campo, verificados en el servidor (no basta con deshabilitar el control).
      if (!permisos.cambiarEstado && (d.estado !== actual.estado || d.etapaId !== actual.etapaId)) {
        throw new ErrorDeAutorizacion("SIN_PERMISO");
      }
      if (!permisos.reasignar && d.abogadoResponsableId !== actual.abogadoResponsableId) {
        throw new ErrorDeAutorizacion("SIN_PERMISO");
      }
      // Quien no gestiona pagos ni siquiera recibe el monto en el formulario: se conserva.
      const honorariosPactados = permisos.gestionarPagos ? d.honorariosPactados : actual.honorariosPactados;

      const cliente = await validarReferencias(tx, usuario, d, actual);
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
          honorariosPactados,
          fechaInicio: fechaDesdeInput(d.fechaInicio),
          fechaConclusion: d.fechaConclusion ? fechaDesdeInput(d.fechaConclusion) : null,
          observaciones: d.observaciones ?? null,
          clienteId: cliente.id,
          juzgadoId: d.juzgadoId,
          abogadoResponsableId: d.abogadoResponsableId,
          etapaId: d.etapaId,
        },
      });

      // Reasignación: el nuevo responsable ya no necesita su acceso compartido.
      // El anterior pierde el acceso, salvo que el Admin lo agregue al equipo.
      if (actual.abogadoResponsableId !== actualizado.abogadoResponsableId) {
        const previo = await tx.accesoExpediente.findUnique({
          where: { expedienteId_usuarioId: { expedienteId: id, usuarioId: actualizado.abogadoResponsableId } },
          include: { usuario: { select: { nombre: true } } },
        });
        if (previo) {
          await tx.accesoExpediente.delete({ where: { id: previo.id } });
          await registrarAuditoria(tx, {
            usuarioId: usuario.id,
            accion: "ELIMINAR",
            entidad: "ACCESO_EXPEDIENTE",
            entidadId: id,
            cambios: {
              persona: { id: previo.usuarioId, nombre: previo.usuario.nombre },
              antes: { nivel: previo.nivel, verPagos: previo.verPagos, venceEl: previo.venceEl?.toISOString().slice(0, 10) ?? null },
              motivo: "Pasó a ser el abogado responsable.",
            },
          });
        }
      }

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
    const codigo = await prisma.$transaction(async (tx) => {
      const { usuario } = await autorizarEnExpediente(id, "eliminar", tx); // solo Admin
      const actual = await tx.expediente.findUniqueOrThrow({ where: { id } });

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
