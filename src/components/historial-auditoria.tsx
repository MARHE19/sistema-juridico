import { EstadoVacio } from "@/components/estado-vacio";
import { Insignia } from "@/components/insignia";
import type { AccionAuditoria, EntidadAuditada } from "@/generated/prisma/enums";
import { fechaHora } from "@/lib/formato";

export type EventoAuditoria = {
  id: string;
  accion: AccionAuditoria;
  entidad: EntidadAuditada;
  fecha: Date;
  cambios: unknown;
  usuario: { nombre: string };
};

const ACCIONES: Record<AccionAuditoria, { etiqueta: string; tono: "exito" | "info" | "peligro" | "violeta" }> = {
  CREAR: { etiqueta: "Creó", tono: "exito" },
  ACTUALIZAR: { etiqueta: "Editó", tono: "info" },
  ELIMINAR: { etiqueta: "Eliminó", tono: "peligro" },
  RESTAURAR: { etiqueta: "Restauró", tono: "violeta" },
};

const ENTIDADES: Partial<Record<EntidadAuditada, string>> = {
  EXPEDIENTE: "el expediente",
  PARTE: "una parte",
  RESOLUCION: "una resolución",
  PAGO: "un pago",
  USUARIO: "un usuario",
  ACCESO_EXPEDIENTE: "el acceso de",
};

const ACCIONES_ACCESO: Record<AccionAuditoria, string> = {
  CREAR: "compartió el expediente con",
  ACTUALIZAR: "cambió el acceso de",
  ELIMINAR: "quitó el acceso a",
  RESTAURAR: "restauró el acceso de",
};

/** Nombres legibles de los campos más comunes. */
const CAMPOS: Record<string, string> = {
  codigo: "Código", numero: "Número", incidente: "Incidente", anio: "Año", especialidad: "Especialidad",
  materia: "Materia", sumilla: "Sumilla", estado: "Estado", honorariosPactados: "Honorarios pactados",
  fechaInicio: "Fecha de inicio", fechaConclusion: "Fecha de conclusión", observaciones: "Observaciones",
  clienteId: "Cliente", juzgadoId: "Juzgado", abogadoId: "Abogado responsable", abogadoResponsableId: "Abogado responsable", etapaId: "Etapa procesal",
  tipo: "Tipo / rol", nombre: "Nombre", tipoDocumento: "Tipo de documento", numeroDocumento: "N.° de documento",
  abogado: "Abogado", fechaEmision: "Emisión", fechaNotificacion: "Notificación", monto: "Monto",
  nivel: "Nivel de acceso", verPagos: "Ver pagos", venceEl: "Vence el",
};

function texto(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(s) ? s.slice(0, 10) : s;
}

/** Línea de tiempo de la auditoría de un registro (quién, qué y cuándo). */
export function HistorialAuditoria({ eventos }: { eventos: EventoAuditoria[] }) {
  if (eventos.length === 0) return <EstadoVacio titulo="Sin movimientos registrados." />;

  return (
    <ol className="flex flex-col">
      {eventos.map((ev) => {
        const cambios = (ev.cambios ?? {}) as {
          antes?: Record<string, unknown>;
          despues?: Record<string, unknown>;
          persona?: { nombre: string };
        };
        const campos = ev.accion === "ACTUALIZAR" ? Object.keys(cambios.despues ?? {}) : [];
        // Accesos compartidos: qué nivel se otorgó o se quitó, a quién.
        const acceso = ev.entidad === "ACCESO_EXPEDIENTE" ? (ev.accion === "ELIMINAR" ? cambios.antes : cambios.despues) : undefined;
        return (
          <li key={ev.id} className="flex flex-col gap-1.5 border-t py-3 first:border-t-0">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Insignia tono={ACCIONES[ev.accion].tono}>{ACCIONES[ev.accion].etiqueta}</Insignia>
              <span>
                <b>{ev.usuario.nombre}</b>{" "}
                {ev.entidad === "ACCESO_EXPEDIENTE" ? (
                  <>
                    {ACCIONES_ACCESO[ev.accion]} <b>{cambios.persona?.nombre ?? "—"}</b>
                    {ev.accion !== "ACTUALIZAR" && acceso && (
                      <span className="text-muted-foreground">
                        {" "}({acceso.nivel === "COLABORADOR" ? "colaborador" : "lectura"}
                        {acceso.verPagos ? ", ve pagos" : ""}
                        {acceso.venceEl ? `, vence el ${texto(acceso.venceEl)}` : ""})
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {ACCIONES[ev.accion].etiqueta.toLowerCase()} {ENTIDADES[ev.entidad] ?? ev.entidad.toLowerCase()}
                  </>
                )}
              </span>
              <span className="ml-auto text-xs text-muted-foreground">{fechaHora(ev.fecha)}</span>
            </div>
            {campos.length > 0 && (
              <ul className="ml-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                {campos.map((c) => (
                  <li key={c}>
                    <span className="font-medium text-foreground/80">{CAMPOS[c] ?? c}:</span>{" "}
                    <span className="line-through decoration-muted-foreground/50">{texto(cambios.antes?.[c])}</span> →{" "}
                    <span className="text-foreground">{texto(cambios.despues?.[c])}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
