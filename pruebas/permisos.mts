/**
 * Pruebas de permisos por expediente, por HTTP contra la aplicación real.
 *
 * Requisitos: `npm run dev` en http://localhost:3000, el .env con
 * ?schema=desarrollo y el seed recién cargado. NUNCA contra producción: la
 * prueba crea y modifica datos (se niega si el schema es "public").
 *
 *   npx tsx --env-file=.env --tsconfig tsconfig.json pruebas/permisos.mts
 *
 * Usuarios del seed (contraseña = SEED_PASSWORD):
 *   A = Admin · D = Daniela (abogada) · M = Miguel (abogado) · P = Pamela (asistente)
 * Accesos del seed:
 *   e3  resp. D · M colaborador con «Ver pagos» · P colaboradora
 *   e8  resp. M · D colaboradora (vence en 30 días)
 *   e9  resp. M · D lectura
 *   e1  resp. A · P lectura con «Ver pagos»
 *   e4  resp. D · P colaboradora VENCIDA
 *   e5  resp. A · P colaboradora      e12 resp. M · P colaboradora      e10 resp. M (nadie más)
 */
import { readFileSync } from "node:fs";

import { esquemaEdicionAccesoCliente, esquemaNuevoAccesoCliente } from "../src/features/equipo/esquemas";
import { prisma, SCHEMA_BD } from "../src/lib/db";
import { aFormData } from "../src/lib/validacion";

if (SCHEMA_BD === "public") throw new Error('Estas pruebas modifican datos: no se ejecutan sobre el schema "public".');

const BASE = "http://localhost:3000";
const MANIFIESTO = ".next/dev/server/server-reference-manifest.json";
const SIN_PERMISO = "No tienes permiso para realizar esta acción.";
const NO_ENCONTRADO = "El registro no existe o fue eliminado.";

// ── Utilidades HTTP ──────────────────────────────────────────────────────────

type Respuesta = { ok?: boolean; mensaje?: string; errores?: Record<string, string[]> };

async function iniciarSesion(email: string): Promise<string> {
  await fetch(`${BASE}/login`);
  const fd = new FormData();
  fd.append("_1_email", email);
  fd.append("_1_password", process.env.SEED_PASSWORD!);
  fd.append("_1_callbackUrl", "/dashboard");
  fd.append("0", '[{},"$K1"]');
  const r = await fetch(`${BASE}/login`, {
    method: "POST", body: fd, redirect: "manual",
    headers: { "Next-Action": idAccion("iniciarSesion"), Accept: "text/x-component", Origin: BASE },
  });
  const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  if (!cookie.includes("session_token")) throw new Error(`No se pudo iniciar sesión como ${email}`);
  return cookie;
}

function idAccion(nombre: string, archivo?: string): string {
  const m = JSON.parse(readFileSync(MANIFIESTO, "utf8")) as { node: Record<string, { exportedName: string }> };
  const fila = Object.entries(m.node).find(([, v]) => v.exportedName === nombre && (!archivo || JSON.stringify(v).includes(archivo)));
  if (!fila) throw new Error(`Acción ${nombre} no compilada (visita antes su página).`);
  return fila[0];
}

async function get(ruta: string, cookie: string) {
  const r = await fetch(`${BASE}${ruta}`, { headers: { cookie }, redirect: "manual" });
  return { status: r.status, location: r.headers.get("location") ?? "", texto: await r.text() };
}

/**
 * Ejecuta una server action. `args` son los argumentos previos al formulario
 * (p. ej. el id ligado con bind); si hay `campos`, se agrega el estado previo
 * y el FormData, como hace useActionState.
 */
async function accion(cookie: string, ruta: string, nombre: string, archivo: string, args: unknown[], campos?: Record<string, string>): Promise<Respuesta> {
  const fd = new FormData();
  const raiz = campos ? [...args, {}, "$K1"] : args;
  for (const [k, v] of Object.entries(campos ?? {})) fd.append(`_1_${k}`, v);
  fd.append("0", JSON.stringify(raiz));
  const r = await fetch(`${BASE}${ruta}`, {
    method: "POST", body: fd, redirect: "manual",
    headers: { cookie, "Next-Action": idAccion(nombre, archivo), Accept: "text/x-component", Origin: BASE },
  });
  const texto = await r.text();
  const linea = texto.split("\n").reverse().find((l) => /^1:\{/.test(l));
  if (!linea) throw new Error(`${nombre}: respuesta inesperada (${r.status}) ${texto.slice(0, 200)}`);
  return JSON.parse(linea.slice(2)) as Respuesta;
}

// ── Registro de resultados ───────────────────────────────────────────────────

let correctas = 0;
const fallidas: string[] = [];
function comprobar(nombre: string, condicion: boolean, detalle = "") {
  if (condicion) correctas++;
  else fallidas.push(`${nombre}${detalle ? ` → ${detalle}` : ""}`);
  console.log(`${condicion ? "✔" : "✖"} ${nombre}${!condicion && detalle ? `  (${detalle})` : ""}`);
}
const esOk = (r: Respuesta) => r.ok === true;
const esMsg = (r: Respuesta, m: string) => r.mensaje === m;
const ver = (r: Respuesta) => JSON.stringify(r).slice(0, 160);

// ── Datos del seed ───────────────────────────────────────────────────────────

const usuarios = Object.fromEntries(
  (await prisma.usuario.findMany({ select: { id: true, email: true } })).map((u) => [u.email.split("@")[0]!, u.id]),
);
const uid = { A: usuarios["admin"]!, D: usuarios["abogado"]!, M: usuarios["mcastillo"]!, P: usuarios["asistente"]! };
const exp = async (numero: string) => prisma.expediente.findFirstOrThrow({ where: { numero, deletedAt: null }, include: { cliente: true } });
const [e1, e2, e3, e4, e8, e9, e10, e12] = await Promise.all(["2234", "2245", "0871", "1102", "1458", "0925", "2087", "1789"].map(exp));
const doc = async (expedienteId: string) => (await prisma.documento.findFirstOrThrow({ where: { expedienteId, deletedAt: null } })).id;
const juzgado = (await prisma.juzgado.findFirstOrThrow({ where: { especialidad: "CI" } })).id;
const etapaCivil = (await prisma.etapaProcesal.findFirstOrThrow({ where: { especialidad: null }, orderBy: { orden: "asc" } })).id;
const pachacamac = await prisma.cliente.findFirstOrThrow({ where: { numeroDocumento: "20609876541" } });
const perez = await prisma.cliente.findFirstOrThrow({ where: { numeroDocumento: "45871236" } });
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());

const [A, D, M, P] = await Promise.all(
  ["admin@garciaruiz.test", "abogado@garciaruiz.test", "mcastillo@garciaruiz.test", "asistente@garciaruiz.test"].map(iniciarSesion),
);
const inicio = new Date();

// Compila las páginas para que sus acciones aparezcan en el manifiesto.
for (const ruta of [`/expedientes/${e3.id}`, `/expedientes/${e3.id}/editar`, "/expedientes/nuevo", "/tareas", "/clientes", `/clientes/${pachacamac.id}`, "/audiencias", "/documentos", "/pagos", "/configuracion"]) {
  await get(ruta, A);
}
const FICHA = (id: string) => `/expedientes/${id}`;

// ── 1. Visibilidad (lectura) ─────────────────────────────────────────────────
console.log("\n── Visibilidad ──");
/**
 * La ficha se muestra. Sin acceso, Next.js responde con la página «no
 * encontrada»; la insignia «Tu acceso» solo existe en una ficha real.
 */
const visible = async (cookie: string, e: { id: string; codigo: string }) => {
  const r = await get(FICHA(e.id), cookie);
  return r.status === 200 && r.texto.includes(e.codigo) && r.texto.includes("Tu acceso");
};
comprobar("Admin ve un expediente ajeno (e10)", await visible(A, e10));
comprobar("Responsable D ve su expediente (e3)", await visible(D, e3));
comprobar("D NO ve el expediente de otro abogado (e10)", !(await visible(D, e10)));
comprobar("D ve e9 (lectura)", await visible(D, e9));
comprobar("M ve e3 (colaborador)", await visible(M, e3));
comprobar("P ve e1 (lectura) y e12 (colaboradora)", (await visible(P, e1)) && (await visible(P, e12)));
comprobar("P NO ve e4 (acceso vencido)", !(await visible(P, e4)));
comprobar("P NO ve e10 (sin acceso)", !(await visible(P, e10)));

const lista = async (cookie: string, ruta: string) => (await get(ruta, cookie)).texto;
comprobar("Búsqueda: D no encuentra expedientes de un cliente ajeno", !(await lista(D, "/expedientes?q=P%C3%A9rez%20Quispe")).includes("Juan Pérez Quispe"));

const ficha9D = (await get(FICHA(e9.id), D)).texto;
comprobar("D (lectura) no ve 'Editar' en e9", !ficha9D.includes(`/expedientes/${e9.id}/editar`));
comprobar("D (lectura, sin ver pagos) no ve 'Estado de cuenta' en e9", !ficha9D.includes("estado-cuenta"));
const editarLectura = await get(`/expedientes/${e9.id}/editar`, D);
comprobar("D (lectura) no puede abrir la edición de e9", editarLectura.status === 307 || editarLectura.texto.includes("acceso-denegado") || /Acceso denegado/i.test(editarLectura.texto));

// Descargas
comprobar("Descarga: D recibe 404 en un documento de e2 (del Admin)", (await get(`/api/documentos/${await doc(e2.id)}/descarga`, D)).status === 404);
comprobar("Descarga: el Admin descarga el de e2", (await get(`/api/documentos/${await doc(e2.id)}/descarga`, A)).status === 200);
comprobar("Descarga: M (responsable) descarga uno de e8", (await get(`/api/documentos/${await doc(e8.id)}/descarga`, M)).status === 200);
comprobar("Descarga: P (colaboradora) descarga uno de e3", (await get(`/api/documentos/${await doc(e3.id)}/descarga`, P)).status === 200);
comprobar("Descarga: P recibe 404 en e4 (vencido)", (await get(`/api/documentos/${await doc(e4.id)}/descarga`, P)).status === 404);

// Reportes
comprobar("Reporte ficha: D recibe 404 en e10", (await get(`/api/reportes/ficha?formato=pdf&expediente=${e10.id}`, D)).status === 404);
comprobar("Estado de cuenta: P (sin «Ver pagos» en e3) recibe 403", (await get(`/api/reportes/estado-cuenta?formato=pdf&expediente=${e3.id}`, P)).status === 403);
comprobar("Estado de cuenta: M (con «Ver pagos» en e3) lo descarga", (await get(`/api/reportes/estado-cuenta?formato=pdf&expediente=${e3.id}`, M)).status === 200);
comprobar("Estado de cuenta: P (lectura con «Ver pagos» en e1) lo descarga", (await get(`/api/reportes/estado-cuenta?formato=pdf&expediente=${e1.id}`, P)).status === 200);

// Pagos visibles (por n.° de operación del seed)
const pagosP = await lista(P, "/pagos");
const pagosM = await lista(M, "/pagos");
const pagosD = await lista(D, "/pagos");
comprobar("Pagos: P ve los de e1 (Ver pagos) y no los de e3", pagosP.includes("00412345") && !pagosP.includes("55120987"));
comprobar("Pagos: M ve los de e3 (Ver pagos)", pagosM.includes("55120987"));
comprobar("Pagos: D no ve los de e8 (colaboradora sin Ver pagos) ni el pago sin expediente", !pagosD.includes("18201122") && !pagosD.includes("18288990"));
comprobar("Pagos: el Admin ve el pago sin expediente", (await lista(A, "/pagos")).includes("18288990"));

// Clientes
const clientesD = await lista(D, "/clientes");
const clientesP = await lista(P, "/clientes");
comprobar("Clientes: D ve el cliente sin expedientes y no a Pérez (casos del Admin)", clientesD.includes("Pachacámac") && !clientesD.includes("Juan Pérez Quispe"));
comprobar("Clientes: P no ve el cliente sin expedientes y sí a Pérez (e1)", !clientesP.includes("Pachacámac") && clientesP.includes("Juan Pérez Quispe"));
const quispe = e12.cliente;
const fichaQuispeM = await lista(M, `/clientes/${quispe.id}`);
const e6 = await exp("0399");
comprobar("Cliente con casos de dos abogados: M solo ve el suyo (e12, no e6)", fichaQuispeM.includes(e12.codigo) && !fichaQuispeM.includes(e6.codigo));
comprobar("Cliente ajeno: D no puede abrir la ficha de Pérez", !(await lista(D, `/clientes/${perez.id}`)).includes(perez.numeroDocumento));

// Administración
const usuariosD = await get("/usuarios", D);
comprobar("Administración: D no entra a /usuarios", usuariosD.status === 307 && usuariosD.location.includes("acceso-denegado"));
comprobar("Administración: P no entra a /configuracion/auditoria", (await get("/configuracion/auditoria", P)).status === 307);

// ── 2. Escritura dentro de un expediente ─────────────────────────────────────
console.log("\n── Acciones dentro de un expediente ──");
const RE = "/expedientes"; // las acciones de la ficha se publican en su ruta
const fichaE3 = FICHA(e3.id);
const datosEdicion = (e: typeof e3, cambios: Record<string, string> = {}) => ({
  numero: e.numero, incidente: e.incidente ?? "", anio: String(e.anio), especialidad: e.especialidad, materia: e.materia,
  sumilla: e.sumilla ?? "", clienteId: e.clienteId, juzgadoId: e.juzgadoId, abogadoResponsableId: e.abogadoResponsableId,
  etapaId: e.etapaId, estado: e.estado, honorariosPactados: "0", fechaInicio: e.fechaInicio.toISOString().slice(0, 10),
  fechaConclusion: e.fechaConclusion?.toISOString().slice(0, 10) ?? "", observaciones: e.observaciones ?? "", ...cambios,
});
const editarExp = (cookie: string, e: typeof e3, cambios: Record<string, string>) =>
  accion(cookie, `${RE}/${e.id}/editar`, "editarExpediente", "expedientes/acciones.ts", [e.id], datosEdicion(e, cambios));

let r = await editarExp(P, e3, { estado: "PARA_SENTENCIA" });
comprobar("Asistente colaboradora NO cambia el estado (e3)", esMsg(r, SIN_PERMISO), ver(r));
r = await editarExp(P, e3, { observaciones: "Editado por la asistente (prueba)" });
comprobar("Asistente colaboradora SÍ edita los datos (e3)", esOk(r), ver(r));
const honorariosE3 = (await prisma.expediente.findUniqueOrThrow({ where: { id: e3.id } })).honorariosPactados.toFixed(2);
comprobar("…y los honorarios se conservan (no los gestiona)", honorariosE3 === e3.honorariosPactados.toFixed(2), honorariosE3);
r = await editarExp(M, e3, { estado: "PARA_SENTENCIA" });
comprobar("Abogado colaborador SÍ cambia el estado (e3)", esOk(r), ver(r));
await editarExp(D, e3, { estado: e3.estado, honorariosPactados: e3.honorariosPactados.toFixed(2) });
r = await editarExp(D, e9, { materia: "Cambio desde lectura" });
comprobar("Lectura NO edita (D en e9)", esMsg(r, SIN_PERMISO), ver(r));
r = await editarExp(D, e10, { materia: "Cambio sin acceso" });
comprobar("Sin acceso: 'no existe' (D en e10)", esMsg(r, NO_ENCONTRADO), ver(r));
r = await editarExp(D, e3, { abogadoResponsableId: uid.M });
comprobar("Responsable NO reasigna el expediente", esMsg(r, SIN_PERMISO), ver(r));

// Partes
const parte = { tipo: "DEMANDADO", nombre: "Tercero de prueba S.A.C.", tipoDocumento: "", numeroDocumento: "", abogado: "" };
r = await accion(D, fichaE3, "crearParte", "acciones-detalle", [e9.id], parte);
comprobar("Lectura NO crea partes (D en e9)", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(P, fichaE3, "crearParte", "acciones-detalle", [e3.id], parte);
comprobar("Asistente colaboradora crea partes (e3)", esOk(r), ver(r));
const parteNueva = await prisma.parte.findFirstOrThrow({ where: { expedienteId: e3.id, nombre: parte.nombre, deletedAt: null } });
r = await accion(M, fichaE3, "eliminarParte", "acciones-detalle", [parteNueva.id]);
comprobar("Colaborador NO elimina partes", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, fichaE3, "eliminarParte", "acciones-detalle", [parteNueva.id]);
comprobar("Responsable elimina partes", esOk(r), ver(r));

// Audiencias
const audiencia = { expedienteId: e3.id, tipo: "Audiencia de prueba", fecha: "2099-01-15", hora: "10:00", modalidad: "VIRTUAL", lugar: "Google Meet", estado: "PROGRAMADA", resultado: "" };
r = await accion(P, "/audiencias", "crearAudiencia", "audiencias/acciones", [], audiencia);
comprobar("Asistente colaboradora programa audiencias (e3)", esOk(r), ver(r));
r = await accion(D, "/audiencias", "crearAudiencia", "audiencias/acciones", [], { ...audiencia, expedienteId: e10.id });
comprobar("Sin acceso NO programa audiencias (D en e10)", esMsg(r, NO_ENCONTRADO), ver(r));
const audNueva = await prisma.audiencia.findFirstOrThrow({ where: { expedienteId: e3.id, tipo: audiencia.tipo } });
r = await accion(P, "/audiencias", "eliminarAudiencia", "audiencias/acciones", [audNueva.id]);
comprobar("Asistente NO elimina audiencias", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/audiencias", "eliminarAudiencia", "audiencias/acciones", [audNueva.id]);
comprobar("Responsable elimina audiencias", esOk(r), ver(r));

// Documentos
const docE3 = await doc(e3.id);
r = await accion(P, "/documentos", "eliminarDocumento", "documentos/acciones", [docE3]);
comprobar("Asistente NO elimina documentos", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/documentos", "editarDocumento", "documentos/acciones", [await doc(e2.id)], { nombre: "x", categoria: "OTRO", descripcion: "" });
comprobar("Sin acceso NO edita documentos (D en e2)", esMsg(r, NO_ENCONTRADO), ver(r));

// Pagos
const pago = { clienteId: e3.clienteId, expedienteId: e3.id, monto: "100", fecha: hoy, metodo: "EFECTIVO", concepto: "HONORARIOS", numeroOperacion: "", observaciones: "Pago de prueba" };
r = await accion(M, "/pagos", "crearPago", "pagos/acciones", [], pago);
comprobar("Colaborador con «Ver pagos» NO registra pagos", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(P, "/pagos", "crearPago", "pagos/acciones", [], pago);
comprobar("Asistente NO registra pagos", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/pagos", "crearPago", "pagos/acciones", [], { ...pago, expedienteId: "" });
comprobar("Abogado NO registra pagos sin expediente", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/pagos", "crearPago", "pagos/acciones", [], pago);
comprobar("Responsable registra pagos", esOk(r), ver(r));
const pagoNuevo = await prisma.pago.findFirstOrThrow({ where: { expedienteId: e3.id, observaciones: "Pago de prueba", deletedAt: null } });
r = await accion(D, "/pagos", "eliminarPago", "pagos/acciones", [pagoNuevo.id]);
comprobar("Responsable NO elimina pagos", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(A, "/pagos", "eliminarPago", "pagos/acciones", [pagoNuevo.id]);
comprobar("Admin elimina pagos", esOk(r), ver(r));

// Eliminar expediente
r = await accion(D, fichaE3, "eliminarExpediente", "expedientes/acciones.ts", [e3.id]);
comprobar("Responsable NO elimina el expediente", esMsg(r, SIN_PERMISO), ver(r));

// ── 3. Equipo (compartir) ────────────────────────────────────────────────────
console.log("\n── Equipo ──");
const acceso = (usuarioId: string, nivel = "LECTURA", verPagos = "no") => ({ usuarioId, nivel, verPagos, venceEl: "" });
r = await accion(M, fichaE3, "agregarAcceso", "equipo/acciones", [e3.id], acceso(uid.A));
comprobar("Colaborador NO comparte", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, fichaE3, "agregarAcceso", "equipo/acciones", [e3.id], acceso(uid.A));
comprobar("No se comparte con un Admin (ya ve todo)", r.ok !== true && Boolean(r.errores?.usuarioId), ver(r));
r = await accion(D, fichaE3, "agregarAcceso", "equipo/acciones", [e4.id], acceso(uid.M));
comprobar("Responsable comparte e4 con M (lectura)", esOk(r), ver(r));
comprobar("…y ahora M ve e4", await visible(M, e4));
const auditado = await prisma.auditoria.count({ where: { entidad: "ACCESO_EXPEDIENTE", entidadId: e4.id, accion: "CREAR", fecha: { gte: inicio } } });
comprobar("…y queda en la auditoría", auditado === 1, String(auditado));
r = await accion(D, fichaE3, "agregarAcceso", "equipo/acciones", [e4.id], acceso(uid.M));
comprobar("No se duplica el acceso", r.ok !== true, ver(r));
const accesoM = await prisma.accesoExpediente.findUniqueOrThrow({ where: { expedienteId_usuarioId: { expedienteId: e4.id, usuarioId: uid.M } } });
r = await accion(D, fichaE3, "editarAcceso", "equipo/acciones", [accesoM.id], { nivel: "LECTURA", verPagos: "no", venceEl: "2000-01-01" });
comprobar("No se acepta un vencimiento pasado", r.ok !== true && Boolean(r.errores?.venceEl), ver(r));
r = await accion(D, fichaE3, "quitarAcceso", "equipo/acciones", [accesoM.id]);
comprobar("Responsable quita el acceso", esOk(r), ver(r));
comprobar("…y M deja de ver e4", !(await visible(M, e4)));
const accesoP3 = await prisma.accesoExpediente.findUniqueOrThrow({ where: { expedienteId_usuarioId: { expedienteId: e3.id, usuarioId: uid.P } } });
r = await accion(D, fichaE3, "quitarAcceso", "equipo/acciones", [accesoP3.id]);
comprobar("No se quita a quien tiene tareas abiertas en el expediente", r.ok !== true && /tarea/.test(r.mensaje ?? ""), ver(r));

// «Ver pagos» enviado EXACTAMENTE como lo envía el modal: esquema del
// navegador (zodResolver) → aFormData → server action. (Bitácora §6.6: con
// valores escritos a mano esta prueba no detectaba el error del booleano.)
const comoFormulario = (esquema: { parse: (v: unknown) => unknown }, valores: Record<string, unknown>) =>
  Object.fromEntries([...aFormData(esquema.parse(valores) as Record<string, unknown>).entries()].map(([k, v]) => [k, String(v)]));
const e11 = await exp("0633"); // responsable D, sin accesos en el seed
for (const [quien, id] of [["Abogado", uid.M], ["Asistente", uid.P]] as const) {
  for (const verPagos of [true, false]) {
    const campos = comoFormulario(esquemaNuevoAccesoCliente, { usuarioId: id, nivel: "COLABORADOR", verPagos, venceEl: "" });
    r = await accion(D, fichaE3, "agregarAcceso", "equipo/acciones", [e11.id], campos);
    const fila = await prisma.accesoExpediente.findUnique({ where: { expedienteId_usuarioId: { expedienteId: e11.id, usuarioId: id } } });
    comprobar(`Modal Compartir: ${quien} con «Ver pagos» = ${verPagos ? "Sí" : "No"} → BD ${String(fila?.verPagos)}`, esOk(r) && fila?.verPagos === verPagos, ver(r));
    if (fila && !verPagos) {
      // Editar desde el modal: No → Sí
      const edicion = comoFormulario(esquemaEdicionAccesoCliente, { nivel: "COLABORADOR", verPagos: true, venceEl: "" });
      r = await accion(D, fichaE3, "editarAcceso", "equipo/acciones", [fila.id], edicion);
      const tras = await prisma.accesoExpediente.findUnique({ where: { id: fila.id } });
      comprobar(`Modal Editar acceso: ${quien} No → Sí → BD ${String(tras?.verPagos)}`, esOk(r) && tras?.verPagos === true, ver(r));
    }
    if (fila) await accion(D, fichaE3, "quitarAcceso", "equipo/acciones", [fila.id]);
  }
}

// Reasignación (solo Admin)
r = await editarExp(A, e10, { abogadoResponsableId: uid.D });
comprobar("Admin reasigna e10 a D", esOk(r), ver(r));
comprobar("…D ahora lo ve y M ya no", (await visible(D, e10)) && !(await visible(M, e10)));
await editarExp(A, { ...e10, abogadoResponsableId: uid.D }, { abogadoResponsableId: uid.M });

// ── 4. Tareas ────────────────────────────────────────────────────────────────
console.log("\n── Tareas ──");
const tarea = (expedienteId: string, asignadoAId: string) => ({ titulo: "Tarea de prueba", descripcion: "", fechaLimite: hoy, prioridad: "MEDIA", estado: "PENDIENTE", asignadoAId, expedienteId });
r = await accion(D, "/tareas", "crearTarea", "tareas/acciones", [], tarea(e10.id, uid.D));
comprobar("Sin acceso NO crea tareas (D en e10)", esMsg(r, NO_ENCONTRADO), ver(r));
r = await accion(D, "/tareas", "crearTarea", "tareas/acciones", [], tarea(e9.id, uid.D));
comprobar("Lectura NO crea tareas (D en e9)", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(M, "/tareas", "crearTarea", "tareas/acciones", [], tarea(e9.id, uid.P));
comprobar("No se asigna a quien no tiene acceso (P en e9)", r.ok !== true && Boolean(r.errores?.asignadoAId), ver(r));
r = await accion(M, "/tareas", "crearTarea", "tareas/acciones", [], tarea(e3.id, uid.P));
comprobar("Colaborador crea tareas y las asigna a quien tiene acceso", esOk(r), ver(r));
const tareaP = await prisma.tarea.findFirstOrThrow({ where: { expedienteId: e3.id, titulo: "Tarea de prueba", deletedAt: null } });
r = await accion(P, "/tareas", "cambiarEstadoTarea", "tareas/acciones", [tareaP.id, "COMPLETADA"]);
comprobar("La asignada marca su tarea como hecha", esOk(r), ver(r));
r = await accion(P, "/tareas", "cambiarEstadoTarea", "tareas/acciones", [tareaP.id, "CANCELADA"]);
comprobar("La asignada NO cancela la tarea", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(M, "/tareas", "eliminarTarea", "tareas/acciones", [tareaP.id]);
comprobar("Colaborador NO elimina tareas", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/tareas", "eliminarTarea", "tareas/acciones", [tareaP.id]);
comprobar("Responsable elimina tareas", esOk(r), ver(r));
const sinExp = await prisma.tarea.findFirstOrThrow({ where: { expedienteId: null, deletedAt: null, asignadoAId: uid.P } });
r = await accion(D, "/tareas", "cambiarEstadoTarea", "tareas/acciones", [sinExp.id, "COMPLETADA"]);
comprobar("Tarea sin expediente ajena: 'no existe' para D", esMsg(r, NO_ENCONTRADO), ver(r));
comprobar("…y no aparece en su lista", !(await lista(D, "/tareas")).includes(sinExp.titulo));

// ── 5. Fuera de un expediente ────────────────────────────────────────────────
console.log("\n── Fuera de un expediente ──");
const cliente = { tipoDocumento: "DNI", numeroDocumento: "41112223", nombre: "Cliente de prueba", telefono: "", email: "", direccion: "", notas: "" };
r = await accion(P, "/clientes", "crearCliente", "clientes/acciones", [], cliente);
comprobar("Asistente NO crea clientes", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/clientes", "editarCliente", "clientes/acciones", [perez.id], { ...cliente, numeroDocumento: perez.numeroDocumento, nombre: perez.nombre });
comprobar("Abogado NO edita un cliente que no ve (Pérez)", esMsg(r, NO_ENCONTRADO), ver(r));
r = await accion(D, "/clientes", "editarCliente", "clientes/acciones", [pachacamac.id], {
  tipoDocumento: pachacamac.tipoDocumento, numeroDocumento: pachacamac.numeroDocumento, nombre: pachacamac.nombre,
  telefono: pachacamac.telefono ?? "", email: pachacamac.email ?? "", direccion: pachacamac.direccion ?? "", notas: "Editado por un abogado (prueba)",
});
comprobar("Abogado edita un cliente sin expedientes", esOk(r), ver(r));
r = await accion(D, "/clientes", "crearCliente", "clientes/acciones", [], { ...cliente, numeroDocumento: perez.numeroDocumento });
comprobar("Documento duplicado de un cliente no visible: no revela el nombre", r.ok !== true && !(r.mensaje ?? "").includes(perez.nombre), ver(r));
r = await accion(D, `/clientes/${pachacamac.id}`, "eliminarCliente", "clientes/acciones", [pachacamac.id]);
comprobar("Abogado NO elimina clientes", esMsg(r, SIN_PERMISO), ver(r));

const nuevo = {
  numero: "9876", incidente: "", anio: hoy.slice(0, 4), especialidad: "CI", materia: "Expediente de prueba", sumilla: "",
  clienteId: pachacamac.id, juzgadoId: juzgado, abogadoResponsableId: uid.M, etapaId: etapaCivil, estado: "EN_TRAMITE",
  honorariosPactados: "1000", fechaInicio: hoy, fechaConclusion: "", observaciones: "", rolCliente: "DEMANDANTE",
  contrariaNombre: "", contrariaTipoDocumento: "", contrariaNumeroDocumento: "", contrariaAbogado: "",
};
r = await accion(P, "/expedientes/nuevo", "crearExpediente", "expedientes/acciones.ts", [], nuevo);
comprobar("Asistente NO crea expedientes", esMsg(r, SIN_PERMISO), ver(r));
r = await accion(D, "/expedientes/nuevo", "crearExpediente", "expedientes/acciones.ts", [], { ...nuevo, clienteId: perez.id });
comprobar("Abogado NO abre un caso a un cliente que no ve", r.ok !== true && Boolean(r.errores?.clienteId), ver(r));
r = await accion(D, "/expedientes/nuevo", "crearExpediente", "expedientes/acciones.ts", [], nuevo);
const creado = await prisma.expediente.findFirst({ where: { numero: "9876", deletedAt: null } });
comprobar("Abogado crea un expediente y queda como responsable (aunque envíe otro)", esOk(r) && creado?.abogadoResponsableId === uid.D, ver(r));

// Alertas: el abogado solo procesa las de sus expedientes
r = await accion(D, "/audiencias", "enviarAlertasAhora", "audiencias/acciones", []);
const detalle = (r as { resultado?: { detalle: { expediente: string }[] } }).resultado?.detalle ?? [];
const propios = new Set((await prisma.expediente.findMany({ where: { abogadoResponsableId: uid.D }, select: { codigo: true } })).map((e) => e.codigo));
comprobar("Alertas: D solo procesa audiencias de sus expedientes", detalle.length > 0 && detalle.every((x) => propios.has(x.expediente)), JSON.stringify(detalle));
r = await accion(P, "/audiencias", "enviarAlertasAhora", "audiencias/acciones", []);
comprobar("Alertas: la asistente no puede enviarlas", esMsg(r, SIN_PERMISO), ver(r));

// Mi cuenta: todos pueden intentar cambiar su contraseña (aquí con la actual incorrecta)
r = await accion(P, "/configuracion", "cambiarMiContrasena", "configuracion/acciones", [], { actual: "incorrecta-123", nueva: "OtraClave#2026x", confirmacion: "OtraClave#2026x" });
comprobar("Mi cuenta: la asistente puede usar el cambio de contraseña", r.mensaje !== SIN_PERMISO, ver(r));

// ── Resultado ────────────────────────────────────────────────────────────────
await prisma.sesion.deleteMany({ where: { createdAt: { gte: inicio } } });
console.log(`\n${correctas} de ${correctas + fallidas.length} pruebas correctas.`);
if (fallidas.length) {
  console.log("Fallidas:\n - " + fallidas.join("\n - "));
  process.exitCode = 1;
}
await prisma.$disconnect();
