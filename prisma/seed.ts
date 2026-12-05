/**
 * Datos de prueba realistas (Corte Superior de Justicia de Lima Sur).
 *
 *   npm run db:seed
 *
 * ADVERTENCIA: borra todos los datos existentes (y los documentos guardados)
 * antes de insertar. Por eso:
 *  - se niega a ejecutarse con NODE_ENV=production o sobre el schema "public",
 *    que es el de producción (el entorno local usa el schema "desarrollo");
 *  - si la base ya tiene datos, exige confirmar con SEED_CONFIRMAR, cuyo valor
 *    incluye la fecha de hoy: una confirmación olvidada en el .env deja de
 *    servir al día siguiente. El mensaje muestra el comando exacto.
 */
import "dotenv/config";
import {
  CategoriaDocumento,
  ConceptoPago,
  EstadoAudiencia,
  EstadoExpediente,
  EstadoTarea,
  MetodoPago,
  ModalidadAudiencia,
  PrioridadTarea,
  Rol,
  TipoDocumentoIdentidad,
  TipoParte,
  TipoResolucion,
  type Especialidad,
} from "../src/generated/prisma/enums";
import { construirCodigoExpediente } from "../src/features/expedientes/codigo";
import { guardarArchivo, usaBlob, vaciarAlmacenamiento } from "../src/lib/almacenamiento";
import { hashearContrasena } from "../src/lib/contrasena";
import { prisma, SCHEMA_BD } from "../src/lib/db";

// ───────────────────────────── Fechas (America/Lima, UTC-5) ─────────────────

const HOY_LIMA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
const [ANIO_ACTUAL, MES_ACTUAL, DIA_ACTUAL] = HOY_LIMA.split("-").map(Number) as [number, number, number];

/** Fecha calendario relativa a hoy, para columnas @db.Date. */
function dia(desplazamiento: number): Date {
  return new Date(Date.UTC(ANIO_ACTUAL, MES_ACTUAL - 1, DIA_ACTUAL + desplazamiento));
}

/** Fecha y hora de Lima relativa a hoy, para columnas con hora. */
function fechaHora(desplazamiento: number, hora: string): Date {
  const ymd = dia(desplazamiento).toISOString().slice(0, 10);
  return new Date(`${ymd}T${hora}:00-05:00`);
}

// ───────────────────────────── PDF de prueba ────────────────────────────────

/** Genera un PDF mínimo y válido (una página, Helvetica) sin dependencias. */
function crearPdfDePrueba(titulo: string, lineas: string[]): Buffer {
  const escapar = (t: string) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const texto = [
    "BT /F1 16 Tf 72 760 Td",
    `(${escapar(titulo)}) Tj`,
    "/F1 11 Tf 0 -28 Td",
    ...lineas.flatMap((l) => [`(${escapar(l)}) Tj`, "0 -16 Td"]),
    "ET",
  ].join("\n");

  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(texto, "latin1")} >>\nstream\n${texto}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];

  let pdf = "%PDF-1.4\n";
  const desplazamientos: number[] = [];
  objetos.forEach((obj, i) => {
    desplazamientos.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const inicioXref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += desplazamientos.map((d) => `${String(d).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

// ───────────────────────────── Limpieza ─────────────────────────────────────

async function limpiarBaseDeDatos() {
  // Orden inverso a las dependencias.
  await prisma.auditoria.deleteMany();
  await prisma.tarea.deleteMany();
  await prisma.resolucion.deleteMany();
  await prisma.documento.deleteMany();
  await prisma.pago.deleteMany();
  await prisma.audiencia.deleteMany();
  await prisma.parte.deleteMany();
  await prisma.accesoExpediente.deleteMany();
  await prisma.expediente.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.etapaProcesal.deleteMany();
  await prisma.juzgado.deleteMany();
  await prisma.sesion.deleteMany();
  await prisma.cuenta.deleteMany();
  await prisma.verificacion.deleteMany();
  await prisma.limiteSolicitud.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.configuracionEstudio.deleteMany();
  await vaciarAlmacenamiento();
}

// ───────────────────────────── Candado ──────────────────────────────────────

/**
 * Segunda barrera (la primera es no aceptar el schema "public"): si el schema
 * ya tiene datos, se exige una confirmación explícita y válida solo por hoy.
 */
async function confirmarBorrado() {
  const [usuarios, expedientes, clientes, pagos, documentos] = await Promise.all([
    prisma.usuario.count(),
    prisma.expediente.count(),
    prisma.cliente.count(),
    prisma.pago.count(),
    prisma.documento.count(),
  ]);
  if (usuarios + expedientes + clientes + pagos + documentos === 0) return; // base vacía

  const clave = `BORRAR-${HOY_LIMA}`;
  if (process.env.SEED_CONFIRMAR === clave) return;

  console.error(`
  ⚠  El schema "${SCHEMA_BD}" YA TIENE DATOS y el seed los borraría TODOS:
       ${usuarios} usuarios · ${clientes} clientes · ${expedientes} expedientes · ${pagos} pagos · ${documentos} documentos
     ${usaBlob() ? "y también los archivos guardados en Vercel Blob" : "y los archivos de storage/documentos"}.

  Para confirmar (válido solo hoy), ejecuta:
     PowerShell:  $env:SEED_CONFIRMAR="${clave}"; npm run db:seed; Remove-Item Env:SEED_CONFIRMAR
     Bash:        SEED_CONFIRMAR=${clave} npm run db:seed
`);
  process.exit(1);
}

// ───────────────────────────── Seed ─────────────────────────────────────────

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("El seed borra todos los datos: no se ejecuta en producción.");
  }
  if (SCHEMA_BD === "public") {
    throw new Error(
      'El schema "public" es el de producción y el seed lo borraría. ' +
        "Usa ?schema=desarrollo en DATABASE_URL y DIRECT_URL (ver README, «Entornos»).",
    );
  }
  console.log(`Schema de destino: "${SCHEMA_BD}"`);
  const contrasenaPrueba = process.env.SEED_PASSWORD;
  if (!contrasenaPrueba || contrasenaPrueba.length < 8) {
    throw new Error("Define SEED_PASSWORD (mínimo 8 caracteres) en el archivo .env.");
  }

  await confirmarBorrado();
  console.log("Limpiando datos anteriores…");
  await limpiarBaseDeDatos();

  // ── Configuración del estudio ──────────────────────────────────────────────
  await prisma.configuracionEstudio.create({
    data: {
      id: 1,
      nombre: "Estudio Jurídico García Ruiz",
      ruc: "20612345678",
      direccion: "Av. San Juan 1245, oficina 302, San Juan de Miraflores, Lima",
      telefono: "01 276 5500",
      email: "contacto@garciaruiz.test",
      tamanoMaxArchivoMb: 20,
      diasAnticipacionAlerta: 2,
    },
  });

  // ── Usuarios (uno por rol + extras) ────────────────────────────────────────
  console.log("Creando usuarios…");
  const hash = await hashearContrasena(contrasenaPrueba);
  const datosUsuarios = [
    { clave: "admin", nombre: "José Antonio García Medina", email: "admin@garciaruiz.test", rol: Rol.ADMIN, activo: true },
    { clave: "abogada", nombre: "Daniela Ruiz Paredes", email: "abogado@garciaruiz.test", rol: Rol.ABOGADO, activo: true },
    { clave: "abogado2", nombre: "Miguel Ángel Castillo Torres", email: "mcastillo@garciaruiz.test", rol: Rol.ABOGADO, activo: true },
    { clave: "asistente", nombre: "Pamela Rojas Chávez", email: "asistente@garciaruiz.test", rol: Rol.ASISTENTE, activo: true },
    { clave: "inactivo", nombre: "Luis Fernando Vargas Soto", email: "lvargas@garciaruiz.test", rol: Rol.ABOGADO, activo: false },
  ] as const;

  const u: Record<(typeof datosUsuarios)[number]["clave"], string> = {} as never;
  for (const { clave, ...datos } of datosUsuarios) {
    const usuario = await prisma.usuario.create({ data: { ...datos, emailVerified: true } });
    await prisma.cuenta.create({
      data: { usuarioId: usuario.id, accountId: usuario.id, providerId: "credential", password: hash },
    });
    u[clave] = usuario.id;
  }

  // ── Juzgados ───────────────────────────────────────────────────────────────
  console.log("Creando juzgados y etapas procesales…");
  const datosJuzgados: { clave: string; nombre: string; distritoJudicial: string; especialidad: Especialidad }[] = [
    { clave: "civil1", nombre: "1.er Juzgado Civil de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "CI" },
    { clave: "civil2", nombre: "2.° Juzgado Civil de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "CI" },
    { clave: "civil3", nombre: "3.er Juzgado Civil de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "CI" },
    { clave: "pazLaboral", nombre: "Juzgado de Paz Letrado Laboral de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "LA" },
    { clave: "trabajo", nombre: "Juzgado Especializado de Trabajo de Lima Sur", distritoJudicial: "Lima Sur", especialidad: "LA" },
    { clave: "investigacion", nombre: "1.er Juzgado de Investigación Preparatoria de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "PE" },
    { clave: "unipersonal", nombre: "Juzgado Penal Unipersonal de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "PE" },
    { clave: "familia", nombre: "Juzgado de Familia de San Juan de Miraflores", distritoJudicial: "Lima Sur", especialidad: "FA" },
    { clave: "tutelar", nombre: "Juzgado de Familia Tutelar de Villa María del Triunfo", distritoJudicial: "Lima Sur", especialidad: "FT" },
    { clave: "constitucional", nombre: "Juzgado Constitucional de Lima", distritoJudicial: "Lima", especialidad: "CO" },
  ];
  const j: Record<string, string> = {};
  for (const { clave, ...datos } of datosJuzgados) {
    j[clave] = (await prisma.juzgado.create({ data: datos })).id;
  }

  // ── Etapas procesales ──────────────────────────────────────────────────────
  const etapasComunes = ["Postulatoria", "Probatoria", "Decisoria", "Impugnatoria", "Ejecutoria"];
  const etapasPenales = ["Investigación preparatoria", "Etapa intermedia", "Juzgamiento", "Impugnación", "Ejecución"];
  const etapa: Record<string, string> = {};
  for (const [i, nombre] of etapasComunes.entries()) {
    etapa[nombre] = (await prisma.etapaProcesal.create({ data: { nombre, orden: i + 1, especialidad: null } })).id;
  }
  for (const [i, nombre] of etapasPenales.entries()) {
    etapa[nombre] = (await prisma.etapaProcesal.create({ data: { nombre, orden: i + 1, especialidad: "PE" } })).id;
  }

  // ── Clientes ───────────────────────────────────────────────────────────────
  console.log("Creando clientes…");
  const { DNI, RUC, CE } = TipoDocumentoIdentidad;
  const datosClientes = [
    { clave: "perez", tipoDocumento: DNI, numeroDocumento: "45871236", nombre: "Juan Pérez Quispe", telefono: "987654321", email: "jperez@correo.test", direccion: "Av. Los Héroes 512, San Juan de Miraflores" },
    { clave: "mamani", tipoDocumento: DNI, numeroDocumento: "40125874", nombre: "Rosa Mamani Flores", telefono: "956123478", email: "rmamani@correo.test", direccion: "Jr. Las Begonias 230, Villa El Salvador" },
    { clave: "huaman", tipoDocumento: DNI, numeroDocumento: "47895412", nombre: "Carlos Huamán Ríos", telefono: "945777120", email: "chuaman@correo.test", direccion: "Calle Los Pinos 145, Villa María del Triunfo" },
    { clave: "torres", tipoDocumento: DNI, numeroDocumento: "72015489", nombre: "Lucía Torres Vega", telefono: "934556881", email: "ltorres@correo.test", direccion: "Av. San Juan 1820, San Juan de Miraflores" },
    { clave: "alamos", tipoDocumento: RUC, numeroDocumento: "20601234571", nombre: "Asociación Vecinal Los Álamos", telefono: "012764410", email: "losalamos@correo.test", direccion: "Mz. F Lt. 12, Pamplona Alta, San Juan de Miraflores" },
    { clave: "quispe", tipoDocumento: DNI, numeroDocumento: "41236987", nombre: "Marta Quispe Lazo", telefono: "912334765", email: "mquispe@correo.test", direccion: "Jr. Túpac Amaru 77, Villa María del Triunfo" },
    { clave: "lurin", tipoDocumento: RUC, numeroDocumento: "20554871236", nombre: "Transportes Lurín Express S.A.C.", telefono: "014301122", email: "legal@lurinexpress.test", direccion: "Antigua Panamericana Sur km 32, Lurín" },
    { clave: "ccahuana", tipoDocumento: DNI, numeroDocumento: "70984512", nombre: "Jorge Luis Ccahuana Ramos", telefono: "998112233", email: "jccahuana@correo.test", direccion: "Av. Huaylas 980, Chorrillos" },
    { clave: "gutierrez", tipoDocumento: RUC, numeroDocumento: "10412569874", nombre: "Elena Gutiérrez Salas", telefono: "987001245", email: "egutierrez@correo.test", direccion: "Calle Monte Rosa 310, Santiago de Surco" },
    // Sin expedientes: lo ven el Admin y todos los abogados (para abrirle un caso).
    { clave: "pachacamac", tipoDocumento: RUC, numeroDocumento: "20609876541", nombre: "Inversiones Pachacámac S.A.C.", telefono: "014305566", email: "gerencia@pachacamac.test", direccion: "Av. Paul Poblet 450, Lurín", notas: "Consulta inicial por un contrato de arrendamiento; aún sin caso abierto." },
    { clave: "morales", tipoDocumento: CE, numeroDocumento: "001234567", nombre: "Andrés Felipe Morales Rincón", telefono: "951223004", email: "amorales@correo.test", direccion: "Jr. Junín 215, Barranco", notas: "Ciudadano colombiano. Prefiere comunicación por WhatsApp." },
  ];
  const c: Record<string, string> = {};
  for (const { clave, ...datos } of datosClientes) {
    c[clave] = (await prisma.cliente.create({ data: datos })).id;
  }

  // ── Expedientes y partes ───────────────────────────────────────────────────
  console.log("Creando expedientes y partes…");
  const A = ANIO_ACTUAL;
  type Contraria = { nombre: string; tipoDocumento?: TipoDocumentoIdentidad; numeroDocumento?: string; abogado?: string };
  const datosExpedientes: {
    clave: string; numero: string; incidente?: string; anio: number; especialidad: Especialidad;
    materia: string; sumilla: string; estado: EstadoExpediente; honorarios: number; inicio: number; conclusion?: number;
    cliente: string; rolCliente: TipoParte; contraria: Contraria; juzgado: string; abogado: string; etapa: string;
  }[] = [
    { clave: "e1", numero: "2234", incidente: "0", anio: A, especialidad: "CI", materia: "Desalojo por ocupación precaria", sumilla: "Restitución del inmueble de Av. Los Héroes 512.", estado: "EN_TRAMITE", honorarios: 4000, inicio: -120, cliente: "perez", rolCliente: "DEMANDANTE", contraria: { nombre: "Inversiones Sur S.A.C.", tipoDocumento: RUC, numeroDocumento: "20512345678", abogado: "Raúl Mendoza Arce" }, juzgado: "civil3", abogado: "admin", etapa: "Probatoria" },
    { clave: "e2", numero: "2245", anio: A - 1, especialidad: "PE", materia: "Defensa - hurto agravado", sumilla: "Defensa técnica del imputado; sentencia apelada.", estado: "APELACION", honorarios: 6000, inicio: -400, cliente: "huaman", rolCliente: "DEMANDADO", contraria: { nombre: "Ministerio Público - 2.ª Fiscalía Provincial Penal de San Juan de Miraflores" }, juzgado: "unipersonal", abogado: "admin", etapa: "Impugnación" },
    { clave: "e3", numero: "0871", anio: A - 1, especialidad: "LA", materia: "Pago de beneficios sociales", sumilla: "CTS, vacaciones truncas y gratificaciones.", estado: "EN_TRAMITE", honorarios: 2500, inicio: -160, cliente: "mamani", rolCliente: "DEMANDANTE", contraria: { nombre: "Comercial Lima Sur E.I.R.L.", tipoDocumento: RUC, numeroDocumento: "20498765432" }, juzgado: "pazLaboral", abogado: "abogada", etapa: "Probatoria" },
    { clave: "e4", numero: "1102", incidente: "0", anio: A, especialidad: "FA", materia: "Alimentos", sumilla: "Pensión de alimentos para dos menores.", estado: "EN_TRAMITE", honorarios: 1800, inicio: -95, cliente: "torres", rolCliente: "DEMANDANTE", contraria: { nombre: "Ricardo Salazar Núñez", tipoDocumento: DNI, numeroDocumento: "43218765" }, juzgado: "familia", abogado: "abogada", etapa: "Postulatoria" },
    { clave: "e5", numero: "0512", anio: A, especialidad: "CO", materia: "Proceso de amparo", sumilla: "Vulneración del derecho de propiedad por demolición de cerco perimétrico.", estado: "PARA_SENTENCIA", honorarios: 5000, inicio: -155, cliente: "alamos", rolCliente: "DEMANDANTE", contraria: { nombre: "Municipalidad Distrital de San Juan de Miraflores", tipoDocumento: RUC, numeroDocumento: "20131378034" }, juzgado: "constitucional", abogado: "admin", etapa: "Decisoria" },
    { clave: "e6", numero: "0399", incidente: "0", anio: A - 1, especialidad: "FT", materia: "Medidas de protección", sumilla: "Violencia familiar; medidas otorgadas y consentidas.", estado: "CONCLUIDO", honorarios: 1500, inicio: -320, conclusion: -180, cliente: "quispe", rolCliente: "DEMANDANTE", contraria: { nombre: "[Reservado]" }, juzgado: "tutelar", abogado: "abogada", etapa: "Ejecutoria" },
    { clave: "e7", numero: "3310", incidente: "1", anio: A, especialidad: "CI", materia: "Obligación de dar suma de dinero", sumilla: "Cobro de pagarés por S/ 18 500.", estado: "EN_TRAMITE", honorarios: 3000, inicio: -60, cliente: "perez", rolCliente: "DEMANDADO", contraria: { nombre: "Créditos Rápidos S.A.C.", tipoDocumento: RUC, numeroDocumento: "20587412369", abogado: "Silvia Paredes Lozano" }, juzgado: "civil2", abogado: "admin", etapa: "Postulatoria" },
    { clave: "e8", numero: "1458", anio: A, especialidad: "LA", materia: "Despido arbitrario - reposición", sumilla: "Reposición en el puesto de operario de producción.", estado: "EN_TRAMITE", honorarios: 3500, inicio: -75, cliente: "ccahuana", rolCliente: "DEMANDANTE", contraria: { nombre: "Textil Andina S.A.", tipoDocumento: RUC, numeroDocumento: "20100234567" }, juzgado: "trabajo", abogado: "abogado2", etapa: "Probatoria" },
    { clave: "e9", numero: "0925", anio: A, especialidad: "CI", materia: "Indemnización por daños y perjuicios", sumilla: "Accidente de tránsito en la Panamericana Sur.", estado: "EN_TRAMITE", honorarios: 7000, inicio: -52, cliente: "lurin", rolCliente: "DEMANDADO", contraria: { nombre: "Pedro Ramírez Lozano", tipoDocumento: DNI, numeroDocumento: "40871236" }, juzgado: "civil1", abogado: "abogado2", etapa: "Probatoria" },
    { clave: "e10", numero: "2087", anio: A - 1, especialidad: "PE", materia: "Defensa - lesiones culposas", sumilla: "Defensa del imputado; requerimiento acusatorio.", estado: "EN_TRAMITE", honorarios: 4500, inicio: -170, cliente: "morales", rolCliente: "DEMANDADO", contraria: { nombre: "Ministerio Público - 1.ª Fiscalía Provincial Penal de San Juan de Miraflores" }, juzgado: "investigacion", abogado: "abogado2", etapa: "Etapa intermedia" },
    { clave: "e11", numero: "0633", anio: A - 2, especialidad: "CI", materia: "Prescripción adquisitiva de dominio", sumilla: "Posesión continua y pacífica por más de 10 años.", estado: "PARA_SENTENCIA", honorarios: 8000, inicio: -600, cliente: "gutierrez", rolCliente: "DEMANDANTE", contraria: { nombre: "Sucesión intestada de Víctor Flores Paz" }, juzgado: "civil1", abogado: "abogada", etapa: "Decisoria" },
    { clave: "e12", numero: "1789", incidente: "0", anio: A, especialidad: "FA", materia: "Tenencia y régimen de visitas", sumilla: "Tenencia de la menor a favor de la madre.", estado: "EN_TRAMITE", honorarios: 2000, inicio: -30, cliente: "quispe", rolCliente: "DEMANDANTE", contraria: { nombre: "Óscar Lazo Mendoza", tipoDocumento: DNI, numeroDocumento: "42563178" }, juzgado: "familia", abogado: "abogado2", etapa: "Postulatoria" },
  ];

  const e: Record<string, { id: string; clienteId: string }> = {};
  const clientePorClave = new Map(datosClientes.map((d) => [d.clave, d]));
  for (const d of datosExpedientes) {
    const cliente = clientePorClave.get(d.cliente)!;
    const rolContraria = d.rolCliente === TipoParte.DEMANDANTE ? TipoParte.DEMANDADO : TipoParte.DEMANDANTE;
    const exp = await prisma.expediente.create({
      data: {
        codigo: construirCodigoExpediente(d),
        numero: d.numero,
        incidente: d.incidente ?? null,
        anio: d.anio,
        especialidad: d.especialidad,
        materia: d.materia,
        sumilla: d.sumilla,
        estado: d.estado,
        honorariosPactados: d.honorarios,
        fechaInicio: dia(d.inicio),
        fechaConclusion: d.conclusion === undefined ? null : dia(d.conclusion),
        clienteId: c[d.cliente]!,
        juzgadoId: j[d.juzgado]!,
        abogadoResponsableId: u[d.abogado as keyof typeof u],
        etapaId: etapa[d.etapa]!,
        partes: {
          create: [
            { tipo: d.rolCliente, nombre: cliente.nombre, tipoDocumento: cliente.tipoDocumento, numeroDocumento: cliente.numeroDocumento, esCliente: true },
            { tipo: rolContraria, esCliente: false, ...d.contraria },
          ],
        },
      },
    });
    e[d.clave] = { id: exp.id, clienteId: exp.clienteId };
  }

  // ── Accesos compartidos (un caso de cada fila de la matriz de permisos) ──────
  // Responsables: admin → e1 e2 e5 e7 · abogada → e3 e4 e6 e11 · abogado2 → e8 e9 e10 e12
  console.log("Compartiendo expedientes…");
  const datosAccesos: { exp: string; usuario: keyof typeof u; nivel: "LECTURA" | "COLABORADOR"; verPagos?: boolean; vence?: number; por: keyof typeof u }[] = [
    { exp: "e3", usuario: "abogado2", nivel: "COLABORADOR", verPagos: true, por: "abogada" }, // abogado colaborador con pagos
    { exp: "e3", usuario: "asistente", nivel: "COLABORADOR", por: "abogada" }, // asistente colaboradora
    { exp: "e8", usuario: "abogada", nivel: "COLABORADOR", vence: 30, por: "abogado2" }, // con vencimiento futuro
    { exp: "e9", usuario: "abogada", nivel: "LECTURA", por: "abogado2" }, // solo lectura
    { exp: "e12", usuario: "asistente", nivel: "COLABORADOR", por: "abogado2" }, // la asistente trabaja con dos abogados…
    { exp: "e5", usuario: "asistente", nivel: "COLABORADOR", por: "admin" }, // …y con el Admin
    { exp: "e1", usuario: "asistente", nivel: "LECTURA", verPagos: true, por: "admin" }, // lectura con "Ver pagos"
    { exp: "e4", usuario: "asistente", nivel: "COLABORADOR", vence: -1, por: "abogada" }, // VENCIDO: ya no funciona
  ];
  for (const a of datosAccesos) {
    await prisma.accesoExpediente.create({
      data: {
        expedienteId: e[a.exp]!.id,
        usuarioId: u[a.usuario],
        nivel: a.nivel,
        verPagos: a.verPagos ?? false,
        venceEl: a.vence === undefined ? null : dia(a.vence),
        otorgadoPorId: u[a.por],
      },
    });
  }

  // ── Audiencias ─────────────────────────────────────────────────────────────
  console.log("Creando audiencias y resoluciones…");
  const { PRESENCIAL, VIRTUAL } = ModalidadAudiencia;
  const salaLimaSur = "Sala de audiencias, sede central de la CSJ de Lima Sur";
  const meet = "Google Meet (enlace remitido por el juzgado)";
  const datosAudiencias: { exp: string; dias: number; hora: string; tipo: string; modalidad: ModalidadAudiencia; lugar: string; estado?: EstadoAudiencia; resultado?: string }[] = [
    { exp: "e1", dias: 0, hora: "16:00", tipo: "Inspección judicial", modalidad: PRESENCIAL, lugar: "Inmueble de Av. Los Héroes 512, San Juan de Miraflores" },
    { exp: "e8", dias: 1, hora: "15:00", tipo: "Audiencia de conciliación", modalidad: VIRTUAL, lugar: meet },
    { exp: "e1", dias: 2, hora: "09:30", tipo: "Audiencia de pruebas", modalidad: PRESENCIAL, lugar: salaLimaSur },
    { exp: "e3", dias: 2, hora: "11:00", tipo: "Audiencia de juzgamiento", modalidad: VIRTUAL, lugar: meet },
    { exp: "e10", dias: 4, hora: "09:00", tipo: "Audiencia de control de acusación", modalidad: PRESENCIAL, lugar: "Sala 2, Módulo Penal de San Juan de Miraflores" },
    { exp: "e2", dias: 7, hora: "10:00", tipo: "Audiencia de apelación de sentencia", modalidad: PRESENCIAL, lugar: "Sala Penal de Apelaciones de Lima Sur" },
    { exp: "e4", dias: 9, hora: "08:30", tipo: "Audiencia única", modalidad: PRESENCIAL, lugar: salaLimaSur },
    { exp: "e12", dias: 12, hora: "08:00", tipo: "Audiencia única", modalidad: PRESENCIAL, lugar: salaLimaSur },
    { exp: "e5", dias: 16, hora: "12:00", tipo: "Vista de la causa", modalidad: VIRTUAL, lugar: meet },
    { exp: "e9", dias: 23, hora: "10:30", tipo: "Audiencia de pruebas", modalidad: PRESENCIAL, lugar: salaLimaSur },
    { exp: "e4", dias: -3, hora: "08:30", tipo: "Audiencia única", modalidad: PRESENCIAL, lugar: salaLimaSur, estado: "REPROGRAMADA", resultado: "Reprogramada por inasistencia justificada del demandado." },
    { exp: "e7", dias: -6, hora: "09:00", tipo: "Audiencia de saneamiento", modalidad: PRESENCIAL, lugar: salaLimaSur, estado: "REALIZADA", resultado: "Se declaró saneado el proceso y se fijaron los puntos controvertidos." },
    { exp: "e11", dias: -20, hora: "11:00", tipo: "Audiencia de pruebas", modalidad: PRESENCIAL, lugar: salaLimaSur, estado: "REALIZADA", resultado: "Se actuaron las declaraciones testimoniales de tres vecinos." },
  ];
  for (const a of datosAudiencias) {
    const momento = fechaHora(a.dias, a.hora);
    await prisma.audiencia.create({
      data: {
        expedienteId: e[a.exp]!.id,
        tipo: a.tipo,
        fechaHora: momento,
        modalidad: a.modalidad,
        lugar: a.lugar,
        estado: a.estado ?? EstadoAudiencia.PROGRAMADA,
        resultado: a.resultado ?? null,
        // Las audiencias pasadas ya tuvieron su recordatorio.
        alertaEnviadaAt: a.dias < 0 ? fechaHora(a.dias - 2, "07:00") : null,
      },
    });
  }

  // ── Resoluciones ───────────────────────────────────────────────────────────
  const { DECRETO, AUTO, SENTENCIA } = TipoResolucion;
  const datosResoluciones: { clave: string; exp: string; numero: number; tipo: TipoResolucion; dias: number; sumilla: string }[] = [
    { clave: "r1", exp: "e1", numero: 1, tipo: AUTO, dias: -110, sumilla: "Admite a trámite la demanda de desalojo por ocupación precaria." },
    { clave: "r2", exp: "e1", numero: 2, tipo: DECRETO, dias: -80, sumilla: "Tiene por contestada la demanda." },
    { clave: "r3", exp: "e1", numero: 3, tipo: AUTO, dias: -40, sumilla: "Declara saneado el proceso y fija puntos controvertidos." },
    { clave: "r4", exp: "e2", numero: 5, tipo: SENTENCIA, dias: -60, sumilla: "Sentencia condenatoria: cuatro años de pena privativa de libertad suspendida." },
    { clave: "r5", exp: "e2", numero: 6, tipo: AUTO, dias: -45, sumilla: "Concede recurso de apelación con efecto suspensivo." },
    { clave: "r6", exp: "e3", numero: 1, tipo: AUTO, dias: -150, sumilla: "Admite a trámite la demanda laboral." },
    { clave: "r7", exp: "e5", numero: 4, tipo: DECRETO, dias: -10, sumilla: "Autos para sentenciar." },
    { clave: "r8", exp: "e6", numero: 2, tipo: AUTO, dias: -300, sumilla: "Otorga medidas de protección a favor de la víctima." },
    { clave: "r9", exp: "e6", numero: 5, tipo: AUTO, dias: -180, sumilla: "Declara consentida la resolución y dispone el archivo." },
    { clave: "r10", exp: "e11", numero: 12, tipo: DECRETO, dias: -5, sumilla: "Pasen los autos a despacho para sentenciar." },
  ];
  const r: Record<string, string> = {};
  for (const d of datosResoluciones) {
    const res = await prisma.resolucion.create({
      data: {
        expedienteId: e[d.exp]!.id,
        numero: d.numero,
        tipo: d.tipo,
        fechaEmision: dia(d.dias),
        fechaNotificacion: dia(d.dias + 3),
        sumilla: d.sumilla,
      },
    });
    r[d.clave] = res.id;
  }

  // ── Documentos (PDF de prueba reales en storage/documentos) ────────────────
  console.log("Creando documentos…");
  const { DEMANDA, ESCRITO, RESOLUCION, PRUEBA, CONTRATO } = CategoriaDocumento;
  const datosDocumentos: { exp: string; nombre: string; categoria: CategoriaDocumento; dias: number; por: keyof typeof u; resolucion?: string }[] = [
    { exp: "e1", nombre: "Demanda de desalojo.pdf", categoria: DEMANDA, dias: -115, por: "admin" },
    { exp: "e1", nombre: "Resolución N.° 3 - Saneamiento procesal.pdf", categoria: RESOLUCION, dias: -38, por: "asistente", resolucion: "r3" },
    { exp: "e2", nombre: "Sentencia de primera instancia.pdf", categoria: RESOLUCION, dias: -58, por: "asistente", resolucion: "r4" },
    { exp: "e2", nombre: "Recurso de apelación.pdf", categoria: ESCRITO, dias: -50, por: "admin" },
    { exp: "e3", nombre: "Liquidación de beneficios sociales.pdf", categoria: PRUEBA, dias: -145, por: "abogada" },
    { exp: "e4", nombre: "Partida de nacimiento.pdf", categoria: PRUEBA, dias: -88, por: "asistente" },
    { exp: "e5", nombre: "Demanda de amparo.pdf", categoria: DEMANDA, dias: -150, por: "admin" },
    { exp: "e8", nombre: "Carta de despido.pdf", categoria: PRUEBA, dias: -72, por: "abogado2" },
    { exp: "e9", nombre: "Atestado policial.pdf", categoria: PRUEBA, dias: -48, por: "abogado2" },
    { exp: "e11", nombre: "Contrato de compraventa.pdf", categoria: CONTRATO, dias: -168, por: "abogada" },
  ];
  const codigoPorClave = new Map(datosExpedientes.map((d) => [d.clave, construirCodigoExpediente(d)]));
  for (const d of datosDocumentos) {
    const pdf = crearPdfDePrueba(d.nombre.replace(/\.pdf$/, ""), [
      `Expediente: ${codigoPorClave.get(d.exp)}`,
      "Estudio Jurídico García Ruiz - San Juan de Miraflores, Lima",
      "Documento de prueba generado por el seed del sistema.",
    ]);
    const archivo = await guardarArchivo(pdf);
    const creado = dia(d.dias);
    const doc = await prisma.documento.create({
      data: {
        expedienteId: e[d.exp]!.id,
        nombreOriginal: d.nombre,
        claveAlmacenamiento: archivo.clave,
        tipoMime: "application/pdf",
        tamanoBytes: archivo.tamanoBytes,
        sha256: archivo.sha256,
        categoria: d.categoria,
        subidoPorId: u[d.por],
        createdAt: creado,
      },
    });
    if (d.resolucion) {
      await prisma.resolucion.update({ where: { id: r[d.resolucion]! }, data: { documentoId: doc.id } });
    }
  }

  // ── Pagos (distribuidos en los últimos meses para el gráfico) ─────────────
  console.log("Creando pagos…");
  const { EFECTIVO, YAPE, PLIN, TRANSFERENCIA, DEPOSITO } = MetodoPago;
  const datosPagos: { exp?: string; cliente?: string; dias: number; monto: number; metodo: MetodoPago; op?: string; concepto?: ConceptoPago; obs?: string; por: keyof typeof u }[] = [
    { exp: "e1", dias: -100, monto: 1500, metodo: TRANSFERENCIA, op: "00412345", por: "admin" },
    { exp: "e1", dias: -100, monto: 150, metodo: EFECTIVO, concepto: "GASTOS_JUDICIALES", obs: "Aranceles judiciales y cédulas de notificación.", por: "admin" },
    { exp: "e1", dias: -4, monto: 1000, metodo: YAPE, op: "18273645", por: "admin" },
    { exp: "e2", dias: -380, monto: 2000, metodo: EFECTIVO, por: "admin" },
    { exp: "e2", dias: -60, monto: 2000, metodo: TRANSFERENCIA, op: "00498712", por: "admin" },
    { exp: "e3", dias: -140, monto: 1000, metodo: PLIN, op: "55120987", por: "abogada" },
    { exp: "e3", dias: -8, monto: 500, metodo: PLIN, op: "55127741", por: "abogada" },
    { exp: "e4", dias: -90, monto: 600, metodo: YAPE, op: "18200431", por: "abogada" },
    { exp: "e4", dias: -3, monto: 600, metodo: YAPE, op: "18299810", por: "abogada" },
    { exp: "e5", dias: -150, monto: 2500, metodo: TRANSFERENCIA, op: "00387120", por: "admin" },
    { exp: "e5", dias: -20, monto: 2500, metodo: DEPOSITO, op: "7781203", por: "admin" },
    { exp: "e6", dias: -300, monto: 1500, metodo: EFECTIVO, por: "abogada" },
    { exp: "e7", dias: -2, monto: 800, metodo: TRANSFERENCIA, op: "00511236", por: "admin" },
    { exp: "e8", dias: -70, monto: 1000, metodo: YAPE, op: "18201122", por: "abogado2" },
    { exp: "e8", dias: -35, monto: 1000, metodo: YAPE, op: "18245566", por: "abogado2" },
    { exp: "e8", dias: -1, monto: 500, metodo: YAPE, op: "18301234", por: "abogado2" },
    { exp: "e9", dias: -50, monto: 3500, metodo: TRANSFERENCIA, op: "00476655", por: "abogado2" },
    { exp: "e10", dias: -160, monto: 1500, metodo: EFECTIVO, por: "abogado2" },
    { exp: "e10", dias: -45, monto: 1500, metodo: TRANSFERENCIA, op: "00488123", por: "abogado2" },
    { exp: "e11", dias: -170, monto: 4000, metodo: TRANSFERENCIA, op: "00377001", por: "abogada" },
    { exp: "e11", dias: -110, monto: 2000, metodo: TRANSFERENCIA, op: "00399456", por: "abogada" },
    { exp: "e12", dias: -25, monto: 800, metodo: YAPE, op: "18260077", por: "abogado2" },
    { cliente: "gutierrez", dias: -12, monto: 250, metodo: YAPE, op: "18288990", obs: "Consulta legal sobre contrato de arrendamiento.", por: "abogada" },
  ];
  for (const p of datosPagos) {
    const exp = p.exp ? e[p.exp]! : null;
    await prisma.pago.create({
      data: {
        clienteId: exp ? exp.clienteId : c[p.cliente!]!,
        expedienteId: exp?.id ?? null,
        monto: p.monto,
        fecha: dia(p.dias),
        metodo: p.metodo,
        concepto: p.concepto ?? ConceptoPago.HONORARIOS,
        numeroOperacion: p.op ?? null,
        observaciones: p.obs ?? null,
        registradoPorId: u[p.por],
      },
    });
  }

  // ── Tareas ─────────────────────────────────────────────────────────────────
  console.log("Creando tareas…");
  const datosTareas: { titulo: string; descripcion?: string; exp?: string; asignado: keyof typeof u; creador: keyof typeof u; dias: number; prioridad: PrioridadTarea; estado: EstadoTarea }[] = [
    { titulo: "Preparar alegatos para la audiencia de pruebas", exp: "e1", asignado: "admin", creador: "admin", dias: 1, prioridad: "ALTA", estado: "EN_PROGRESO" },
    { titulo: "Coordinar enlace de audiencia virtual con el juzgado", exp: "e3", asignado: "asistente", creador: "abogada", dias: 1, prioridad: "ALTA", estado: "PENDIENTE" },
    { titulo: "Notificar al cliente la fecha de la vista de la causa", exp: "e5", asignado: "asistente", creador: "admin", dias: 2, prioridad: "BAJA", estado: "PENDIENTE" },
    { titulo: "Presentar escrito de ofrecimiento de nuevos medios probatorios", exp: "e3", asignado: "abogada", creador: "abogada", dias: 3, prioridad: "MEDIA", estado: "PENDIENTE" },
    { titulo: "Recabar partida de nacimiento actualizada de la menor", exp: "e12", asignado: "asistente", creador: "abogado2", dias: 5, prioridad: "MEDIA", estado: "PENDIENTE" },
    { titulo: "Actualizar datos de contacto de los clientes", descripcion: "Verificar teléfonos y correos antes del cierre de mes.", asignado: "asistente", creador: "admin", dias: 14, prioridad: "BAJA", estado: "PENDIENTE" },
    { titulo: "Elaborar liquidación de remuneraciones devengadas", exp: "e8", asignado: "abogado2", creador: "abogado2", dias: -1, prioridad: "ALTA", estado: "PENDIENTE" },
    { titulo: "Revisar sentencia y evaluar recurso de apelación", exp: "e2", asignado: "admin", creador: "admin", dias: -50, prioridad: "ALTA", estado: "COMPLETADA" },
    { titulo: "Archivar físicamente el expediente concluido", exp: "e6", asignado: "asistente", creador: "abogada", dias: -170, prioridad: "BAJA", estado: "COMPLETADA" },
  ];
  for (const t of datosTareas) {
    await prisma.tarea.create({
      data: {
        titulo: t.titulo,
        descripcion: t.descripcion ?? null,
        expedienteId: t.exp ? e[t.exp]!.id : null,
        asignadoAId: u[t.asignado],
        creadoPorId: u[t.creador],
        fechaLimite: dia(t.dias),
        prioridad: t.prioridad,
        estado: t.estado,
        completadaAt: t.estado === "COMPLETADA" ? fechaHora(t.dias - 1, "17:30") : null,
      },
    });
  }

  console.log("\n✔ Seed completado.");
  console.log(`  Usuarios de prueba (contraseña = SEED_PASSWORD del .env):`);
  for (const d of datosUsuarios) {
    console.log(`  · ${d.rol.padEnd(9)} ${d.email}${d.activo ? "" : "  (inactivo)"}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error("✖ Error en el seed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
