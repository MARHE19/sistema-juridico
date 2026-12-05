# Sistema de Gestión de Expedientes — Estudio Jurídico García Ruiz

Aplicación web para gestionar los expedientes judiciales de un estudio jurídico de Lima Sur: clientes, expedientes con sus partes y resoluciones, audiencias con recordatorios por correo, pagos, documentos, tareas, calendario, reportes en PDF y Excel, usuarios con roles y registro de auditoría.

> Proyecto académico. Toda la interfaz está en español y es responsive (escritorio y celular), con modo claro y oscuro.

---

## Contenido

1. [Tecnologías](#1-tecnologías)
2. [Requisitos](#2-requisitos)
3. [Instalación paso a paso](#3-instalación-paso-a-paso)
4. [Credenciales de prueba](#4-credenciales-de-prueba)
5. [Roles y permisos](#5-roles-y-permisos)
6. [Módulos](#6-módulos)
7. [Modelo de datos](#7-modelo-de-datos)
8. [Seguridad](#8-seguridad)
9. [Alertas de audiencias por correo](#9-alertas-de-audiencias-por-correo)
10. [Puesta en producción](#10-puesta-en-producción)
11. [Scripts disponibles](#11-scripts-disponibles)
12. [Estructura del proyecto](#12-estructura-del-proyecto)

---

## 1. Tecnologías

| Capa | Tecnología |
|---|---|
| Framework | **Next.js 16** (App Router, Server Components, Server Actions) con **TypeScript** estricto |
| Interfaz | **Tailwind CSS 4** + **shadcn/ui** (sobre Base UI), iconos Lucide |
| Base de datos | **PostgreSQL en Supabase** (usado solo como base de datos) |
| Acceso a datos | **Prisma 7** con el adaptador `@prisma/adapter-pg` |
| Validación | **Zod 4**, compartido entre el formulario (cliente) y la server action (servidor) |
| Autenticación | **Better Auth** (sesiones en base de datos, contraseñas con **bcrypt**) |
| Reportes | `jspdf` + `jspdf-autotable` (PDF) y `exceljs` (Excel), generados en el servidor |
| Correo | `nodemailer` (SMTP) |

## 2. Requisitos

- **Node.js 20.9 o superior** (desarrollado con Node 24) y **npm**.
- **Git**.
- Una cuenta gratuita en **[Supabase](https://supabase.com)**.

## 3. Instalación paso a paso

### 3.1. Obtener el código e instalar dependencias

```bash
git clone <url-del-repositorio> sistema-juridico
cd sistema-juridico
npm install          # también genera el cliente de Prisma (postinstall)
```

### 3.2. Crear la base de datos en Supabase

1. En Supabase, crea un proyecto nuevo y anota la contraseña de la base de datos.
2. Abre **Connect → ORMs → Prisma** y copia las dos cadenas de conexión:
   - **Transaction pooler** (puerto **6543**): la usa la aplicación.
   - **Session pooler o conexión directa** (puerto **5432**): la usan las migraciones.
3. Descarga el certificado de la autoridad de Supabase desde **Project Settings → Database → SSL Configuration → Download certificate**. Guárdalo como **`certs/supabase-ca.crt`**. El repositorio ya trae el certificado público de Supabase; si usas otro proveedor, reemplázalo.

### 3.3. Configurar las variables de entorno

Copia la plantilla y completa los valores:

```bash
cp .env.example .env
```

| Variable | Qué poner |
|---|---|
| `DATABASE_URL` | Cadena del *Transaction pooler* (6543), con tu contraseña en lugar de `[YOUR-PASSWORD]`. **En tu computadora, agrega `&schema=desarrollo`** (ver §10.3) |
| `DIRECT_URL` | Cadena del *Session pooler* o directa (5432). **En tu computadora, agrega `?schema=desarrollo`** |
| `BETTER_AUTH_SECRET` | Secreto aleatorio de 32 caracteres o más (ver el comando debajo de la tabla) |
| `BETTER_AUTH_URL` | `http://localhost:3000` en desarrollo; la URL pública en producción |
| `CRON_SECRET` | Otro secreto aleatorio, generado con el mismo comando (protege el endpoint de alertas) |
| `SEED_PASSWORD` | Contraseña de los usuarios de prueba, por ejemplo `Estudio2026!` |
| `SMTP_*` | Opcional. Si se dejan vacíos, los correos funcionan en **modo simulación** (ver §9) |
| `BLOB_READ_WRITE_TOKEN` | **En desarrollo, déjala vacía o comentada**: los documentos se guardan en `storage/documentos/`. Solo producción (Vercel) usa Vercel Blob (ver §10.1) |

Para generar cada secreto (funciona en PowerShell, CMD y Bash; produce 44 caracteres):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

> En CMD de Windows, usa `copy .env.example .env` en lugar de `cp`. En PowerShell y Git Bash, `cp` funciona tal cual.

> El archivo `.env` está en `.gitignore`: **nunca** se sube al repositorio. El código no contiene credenciales.

### 3.4. Crear las tablas y cargar los datos de prueba

```bash
npm run db:deploy    # aplica las migraciones (tablas + protección de la Data API de Supabase)
npm run db:seed      # BORRA los datos existentes y carga los datos de prueba
```

El seed crea:
- 5 usuarios;
- 10 juzgados y 10 etapas procesales;
- 11 clientes (uno sin expedientes);
- 12 expedientes con 24 partes, y 8 accesos compartidos (uno por cada caso de la matriz de §5, incluido uno vencido);
- 13 audiencias y 10 resoluciones;
- 10 documentos PDF (en `storage/documentos/`, o en Vercel Blob si hay token);
- 23 pagos y 9 tareas.

**Candado de seguridad.** El seed se niega a ejecutarse si `NODE_ENV=production` **o sobre el schema `public`**, que es el de producción (§10.3). Además, si la base **ya tiene datos**, muestra cuántos registros borraría y se detiene. Para confirmar hay que volver a ejecutarlo con `SEED_CONFIRMAR`, cuyo valor incluye la fecha de hoy (por ejemplo `BORRAR-2026-11-15`). El propio mensaje muestra el comando exacto para PowerShell y Bash. Así, una confirmación guardada por error en el `.env` deja de servir al día siguiente. Con una base vacía, el seed corre sin preguntar.

### 3.5. Iniciar

```bash
npm run dev
```

Abre <http://localhost:3000> e inicia sesión con alguna de las credenciales de la sección siguiente.

### 3.6. ⚠️ Recordatorio obligatorio: la Data API de Supabase

Supabase publica por defecto las tablas del esquema `public` mediante una API HTTP (PostgREST), accesible con la clave pública `anon`. Esta aplicación **no usa esa API**: accede a la base solo con Prisma, desde el servidor. Por eso:

- Las migraciones `20261115010307_proteger_data_api_supabase` (schema `public`) y `20261205120000_proteger_data_api_schema_actual` (el schema donde se aplican, p. ej. `desarrollo`) **activan RLS en todas las tablas** sin políticas (se niega todo) y **retiran los permisos** de los roles `anon` y `authenticated`, incluidos los permisos por defecto de las tablas futuras. La tabla `accesos_expediente` se protege en su propia migración.
- Además, se recomienda **desactivar la Data API** en la sección **Data API** del panel de Supabase (en la configuración del proyecto, opción *Enable Data API*). Si se mantiene activa, revisa en *Table Editor* o en *Database → Tables* que todas las tablas muestren **RLS enabled**.

Verificado en la base de este proyecto: en `public` las 18 tablas y en `desarrollo` las 19 (con `accesos_expediente`) tienen RLS activo, y `anon` y `authenticated` tienen 0 permisos.

## 4. Credenciales de prueba

La contraseña de todos los usuarios es el valor de `SEED_PASSWORD` (en este proyecto: **`Estudio2026!`**).

| Rol | Nombre | Correo | Para probar |
|---|---|---|---|
| Administrador | José Antonio García Medina | `admin@garciaruiz.test` | Todo el estudio, incluidos Usuarios, Configuración, Papelera y Auditoría. Responsable de 4 expedientes |
| Abogado | Daniela Ruiz Paredes | `abogado@garciaruiz.test` | Responsable de 4 expedientes; colaboradora en uno de Miguel (con vencimiento) y lectura en otro |
| Abogado | Miguel Ángel Castillo Torres | `mcastillo@garciaruiz.test` | Responsable de 4 expedientes; colaborador con «Ver pagos» en uno de Daniela |
| Asistente | Pamela Rojas Chávez | `asistente@garciaruiz.test` | Solo ve lo que le compartieron: colaboradora con tres responsables distintos, lectura con «Ver pagos» en uno y un acceso vencido |
| Abogado (**inactivo**) | Luis Fernando Vargas Soto | `lvargas@garciaruiz.test` | El inicio de sesión se rechaza: cuenta desactivada |

Los correos usan el dominio reservado `.test`, que nunca recibe correo real.

> Son credenciales **solo de desarrollo**. En producción no se ejecuta el seed: el Administrador crea los usuarios reales desde el módulo **Usuarios**.

## 5. Roles y permisos

El permiso final de una persona es **su ROL + su RELACIÓN con cada expediente**:

- **Rol** (lo que es en el estudio): Administrador, Abogado o Asistente.
- **Relación con el expediente** (lo que es en cada caso): **Responsable**, **Colaborador**, **Lectura** o **Sin acceso**.
- Cada expediente tiene **un abogado responsable** (`abogadoResponsableId`). Quien crea un expediente queda como responsable; solo el Administrador lo reasigna.
- El responsable (o el Administrador) lo **comparte** desde la pestaña **Equipo** con otros abogados o asistentes, con nivel *Lectura* o *Colaborador*, la opción **«Ver pagos»** (ver, nunca editar) y un **vencimiento** opcional (pasada la fecha, el acceso deja de funcionar). Se guarda en la tabla `accesos_expediente`.
- **Sin acceso, el expediente no existe para el usuario**: no aparece en listados, búsquedas, KPI, calendario ni reportes, y abrirlo responde **404** (no 403).
- Audiencias, documentos, pagos, partes, resoluciones y tareas **heredan** el permiso de su expediente.

Las reglas están en [`src/lib/permisos.ts`](src/lib/permisos.ts) (matriz) y [`src/lib/acceso.ts`](src/lib/acceso.ts) (filtros y verificación por expediente). **Todo se valida en el servidor**: server actions, páginas, route handlers y descarga de documentos. La interfaz solo oculta los botones que el usuario no puede usar.

**Dentro de un expediente**

| Acción                                   | Admin | Responsable | Abogado colab. | Asistente colab. | Lectura   |
|------------------------------------------|:-----:|:-----------:|:--------------:|:----------------:|:---------:|
| Ver expediente, documentos, audiencias   | ✅    | ✅          | ✅             | ✅               | ✅        |
| Editar datos del expediente              | ✅    | ✅          | ✅             | ✅               | —         |
| Cambiar estado y etapa procesal          | ✅    | ✅          | ✅             | —                | —         |
| Crear/editar partes y resoluciones       | ✅    | ✅          | ✅             | ✅               | —         |
| Subir/editar documentos                  | ✅    | ✅          | ✅             | ✅               | —         |
| Crear/editar audiencias                  | ✅    | ✅          | ✅             | ✅               | —         |
| Crear tareas                             | ✅    | ✅          | ✅             | ✅               | —         |
| Editar/eliminar tareas                   | ✅    | ✅          | —              | —                | —         |
| Eliminar partes, resoluciones, documentos y audiencias | ✅    | ✅          | —              | —                | —         |
| Enviar alertas por correo                | ✅    | ✅          | —              | —                | —         |
| Ver pagos y honorarios                   | ✅    | ✅          | con Ver pagos  | con Ver pagos    | con Ver pagos |
| Registrar/editar pagos y honorarios      | ✅    | ✅          | —              | —                | —         |
| Eliminar pagos                           | ✅    | —           | —              | —                | —         |
| Compartir (gestionar equipo)             | ✅    | ✅          | —              | —                | —         |
| Reasignar responsable                    | ✅    | —           | —              | —                | —         |
| Eliminar expediente                      | ✅    | —           | —              | —                | —         |

**Fuera de un expediente**

| Acción                                   | Admin | Abogado     | Asistente      |
|------------------------------------------|:-----:|:-----------:|:--------------:|
| Crear expedientes                        | ✅    | ✅          | —              |
| Crear clientes                           | ✅    | ✅          | —              |
| Eliminar clientes                        | ✅    | —           | —              |
| Administración y auditoría               | ✅    | —           | —              |
| Cambiar su propia contraseña             | ✅    | ✅          | ✅             |

Reglas complementarias:

- **Tareas.** Quien tiene una tarea asignada (y acceso a ella) puede marcarla como hecha; no puede cancelarla. Una tarea con expediente solo se asigna a alguien con acceso a ese expediente. Las tareas sin expediente las ven quien la creó, la persona asignada y el Administrador; las editan quien la creó y el Administrador.
- **Clientes.** Un cliente sin expedientes vigentes lo ven y editan el Administrador y todos los abogados (para abrirle un caso). Con expedientes, lo ven y editan el Administrador y los abogados con acceso a alguno; cada uno ve **solo** los expedientes de ese cliente a los que tiene acceso, sin contadores de los demás. El asistente solo ve los clientes de sus expedientes y no los edita.
- **Pagos.** Los pagos sin expediente solo los ve y gestiona el Administrador.
- **Dashboard, calendario, reportes y búsqueda.** Cada usuario ve solo los datos de sus expedientes visibles (incluidos KPI, contadores y gráficos); el Administrador ve todo el estudio.
- **Equipo.** No se agrega a un Administrador (ya ve todo) ni al responsable. Para quitar a alguien con tareas abiertas en el expediente, primero se reasignan. Cada acceso otorgado, cambiado o quitado queda en la auditoría y en el historial del expediente.

## 6. Módulos

| Módulo | Qué hace |
|---|---|
| **Dashboard** | Indicadores: expedientes activos, audiencias en 7 días, tareas pendientes y vencidas, ingresos del mes frente al mes anterior. Gráficos de expedientes por materia y de ingresos de 6 meses. Próximas audiencias y tareas. |
| **Clientes** | Listado con búsqueda, filtros y paginación en el servidor. Ficha con sus expedientes y pagos. Valida DNI (8 dígitos), RUC (11) y CE. |
| **Expedientes** | Código judicial (`2234-0-2026-CI`) armado en el servidor. Ficha con datos generales, saldo y pestañas de partes, audiencias, resoluciones, documentos, pagos e historial de cambios (este último, solo para el Administrador). Descarga de la ficha y del estado de cuenta en PDF. |
| **Audiencias** | Programación presencial o virtual, estados y reprogramación. Recordatorios por correo. |
| **Pagos** | Efectivo, Yape, Plin, transferencia o depósito. Resumen de cobrado, pactado y saldo por expediente. |
| **Documentos** | Subida de PDF, Word, Excel e imágenes de hasta 20 MB, con verificación del contenido real del archivo. Descarga protegida por sesión. |
| **Tareas** | Asignación, prioridad, fecha límite y estado. Resalta las vencidas. |
| **Calendario** | Vista mensual de audiencias y vencimientos de tareas, con agenda para celular. |
| **Reportes** | Expedientes, audiencias, pagos, saldos, tareas, estado de cuenta y ficha del expediente, en **PDF** y **Excel**. |
| **Usuarios** | Alta, cambio de rol, activación y desactivación, restablecimiento de contraseña y desbloqueo (solo Administrador). |
| **Configuración** | *Mi cuenta* (cambio de contraseña). Datos del estudio, catálogos de juzgados y etapas, **papelera** para restaurar lo eliminado y **registro de auditoría** con filtros. |

## 7. Modelo de datos

El esquema completo está en [`prisma/schema.prisma`](prisma/schema.prisma). Los modelos se escriben en español y en singular (`Expediente`), y se guardan en tablas en `snake_case` y plural (`expedientes`).

### 7.1. Diagrama entidad–relación

```mermaid
erDiagram
    Usuario ||--o{ Sesion : "inicia"
    Usuario ||--o{ Cuenta : "credenciales"
    Usuario ||--o{ Expediente : "es responsable de"
    Usuario ||--o{ AccesoExpediente : "recibe acceso"
    Usuario ||--o{ Tarea : "tiene asignadas"
    Usuario ||--o{ Pago : "registra"
    Usuario ||--o{ Documento : "sube"
    Usuario ||--o{ Auditoria : "realiza"

    Cliente ||--o{ Expediente : "es titular de"
    Cliente ||--o{ Pago : "paga"
    Juzgado ||--o{ Expediente : "tramita"
    EtapaProcesal ||--o{ Expediente : "etapa actual"

    Expediente ||--o{ AccesoExpediente : "se comparte con"
    Expediente ||--o{ Parte : "tiene"
    Expediente ||--o{ Audiencia : "programa"
    Expediente ||--o{ Resolucion : "recibe"
    Expediente ||--o{ Documento : "archiva"
    Expediente |o--o{ Pago : "se imputa a"
    Expediente |o--o{ Tarea : "origina"
    Resolucion |o--o| Documento : "adjunta PDF"
```

### 7.2. Entidades

| Entidad (tabla) | Propósito | Campos clave |
|---|---|---|
| **Usuario** (`usuarios`) | Personas que usan el sistema | `email` único, `rol` (ADMIN, ABOGADO, ASISTENTE), `activo`, `intentosFallidos` y `bloqueadoHasta` (bloqueo por intentos), `ultimoAcceso` |
| **Sesion** (`sesiones`) | Sesiones abiertas (Better Auth) | `token` único, `expiresAt` (8 h), IP y navegador |
| **Cuenta** (`cuentas`) | Credenciales del usuario | `password` = **hash bcrypt**, nunca texto plano |
| **Verificacion** (`verificaciones`) | Tokens temporales de Better Auth | Reservado por la librería |
| **LimiteSolicitud** (`limites_solicitud`) | Contador de intentos de login por IP | `key`, `count`, `lastRequest` |
| **Cliente** (`clientes`) | Personas o empresas patrocinadas | `tipoDocumento` + `numeroDocumento` únicos (DNI, RUC, CE, pasaporte), contacto |
| **Juzgado** (`juzgados`) | Catálogo de órganos jurisdiccionales | `nombre` único, distrito judicial, especialidad, `activo` |
| **EtapaProcesal** (`etapas_procesales`) | Catálogo de etapas | `orden`, `especialidad` (vacía = común a todas), `activo` |
| **Expediente** (`expedientes`) | Proceso judicial: entidad central | `codigo` único (`número-incidente-año-especialidad`), `especialidad`, `materia`, `estado` (EN_TRÁMITE, PARA_SENTENCIA, APELACIÓN, CONCLUIDO), `honorariosPactados` (decimal 12,2), cliente, juzgado, `abogadoResponsableId` (único responsable, Admin o Abogado) y etapa |
| **AccesoExpediente** (`accesos_expediente`) | Con quién se compartió el expediente | `usuarioId`, `nivel` (LECTURA, COLABORADOR), `verPagos`, `venceEl` (fecha opcional), `otorgadoPorId`; único por expediente + usuario |
| **Parte** (`partes`) | Demandantes y demandados | `tipo`, documento, `esCliente` (la parte que representa el estudio), abogado contrario |
| **Audiencia** (`audiencias`) | Diligencias programadas | `fechaHora` con zona horaria (se muestra en hora de Lima), `modalidad`, `lugar` o enlace, `estado`, `alertaEnviadaAt` |
| **Resolucion** (`resoluciones`) | Decretos, autos y sentencias | `numero`, `tipo`, fechas de emisión y notificación, PDF opcional |
| **Pago** (`pagos`) | Cobros al cliente | `monto` (decimal 12,2), `fecha`, `metodo` (efectivo, Yape, Plin…), `concepto`, n.° de operación; el expediente es opcional (p. ej. una consulta) |
| **Documento** (`documentos`) | Archivos del expediente | `nombreOriginal`, `claveAlmacenamiento` (UUID en disco), `tipoMime` decidido por el servidor, `tamanoBytes`, **`sha256`** (integridad), `categoria` |
| **Tarea** (`tareas`) | Pendientes del equipo | `fechaLimite`, `estado`, `prioridad`, asignado a, creado por, expediente opcional |
| **Auditoria** (`auditorias`) | Registro inalterable de cambios | usuario, `accion` (CREAR, ACTUALIZAR, ELIMINAR, RESTAURAR), `entidad`, `entidadId`, `cambios` (JSON con solo los campos modificados: antes y después), IP, navegador y `fecha` |
| **ConfiguracionEstudio** (`configuracion_estudio`) | Fila única (`id = 1`) | Nombre, RUC, dirección (membrete de los reportes), tamaño máximo de archivo y días de anticipación de las alertas |

### 7.3. Reglas del modelo

- **Borrado lógico.** Expediente, Cliente, Parte, Audiencia, Resolución, Pago, Documento y Tarea tienen `deletedAt`. "Eliminar" solo marca la fecha, y las consultas filtran `deletedAt IS NULL`.
  - Al eliminar un expediente se marcan con **la misma fecha** sus partes, audiencias, resoluciones, documentos, pagos y tareas.
  - Al restaurarlo desde la papelera vuelven **solo** los registros que se eliminaron con él; los que ya se habían eliminado antes por separado siguen eliminados.
- **Integridad referencial.** Las relaciones usan `onDelete: Restrict`, así que nada se borra físicamente en cascada. Solo las sesiones y cuentas se eliminan junto con su usuario, y los accesos compartidos junto con su expediente o usuario (que nunca se borran físicamente).
- **Auditoría.** Cada creación, edición, eliminación y restauración de expedientes, pagos y usuarios (y también de clientes, audiencias, documentos, tareas, partes, resoluciones y catálogos) se registra **dentro de la misma transacción** que el cambio: si la auditoría falla, el cambio se revierte. Las contraseñas nunca se guardan en el historial.
- **Fechas.** Las fechas de calendario (inicio, emisión, pago, límite) son `DATE`. La fecha y hora de las audiencias es `TIMESTAMPTZ` y se muestra en `America/Lima`.
- **Dinero.** Los montos usan `DECIMAL(12,2)`, nunca números de coma flotante.

## 8. Seguridad

La fase 7 incluyó una revisión de seguridad completa; sus hallazgos se corrigieron. En resumen:

| Requisito | Cómo se cumple |
|---|---|
| Contraseñas hasheadas | bcrypt con costo 12 ([`src/lib/contrasena.ts`](src/lib/contrasena.ts)). La política exige de 10 a 72 caracteres, con letras y números |
| Sesiones en cookies `httpOnly` y `secure` | Cookie `__Secure-sj.session_token` con `HttpOnly`, `Secure` (en producción) y `SameSite=Lax`. La sesión vive en la base de datos, dura 8 h y no se renueva sola |
| Límite de intentos de login | 20 intentos por IP cada 15 min, y 5 contraseñas fallidas por cuenta → bloqueo de 15 min. El intento se reserva de forma atómica, a prueba de ráfagas en paralelo |
| Autorización por rol **y por expediente** en el **servidor** | Tres capas: (1) el [proxy](src/proxy.ts) protege las secciones de administración; (2) cada página llama a `requerirPermiso`; (3) cada server action y route handler llama a `autorizar` ([`src/lib/sesion.ts`](src/lib/sesion.ts)) y, si actúa sobre un expediente o algo que le pertenece, a `autorizarEnExpediente` ([`src/lib/acceso.ts`](src/lib/acceso.ts)) dentro de la misma transacción. Sin acceso se responde **404** (el expediente "no existe"); con acceso pero sin permiso, 403. Las consultas usan filtros de visibilidad, así que listados, KPI, calendario, reportes y búsquedas nunca incluyen expedientes ajenos (§5) |
| Validación con Zod en cliente y servidor | El mismo esquema valida el formulario (React Hook Form) y la server action (`safeParse`) |
| Auditoría | Ver §7.3 |
| Borrado lógico | Ver §7.3 |
| Supabase | RLS activo y permisos públicos retirados (ver §3.6) |

Otras protecciones:
- Content-Security-Policy con nonce por petición.
- Cabeceras HSTS, `X-Frame-Options` y `nosniff`.
- Protección CSRF de las server actions.
- Archivos fuera de `public/` (o en Vercel Blob **privado**), con verificación de su contenido real e integridad SHA-256.
- Excel sin inyección de fórmulas.
- TLS verificado hacia la base de datos.
- 0 vulnerabilidades conocidas en las dependencias de producción (`npm audit --omit=dev`).

## 9. Alertas de audiencias por correo

Cada día se envía un recordatorio al **abogado responsable**, con copia a los administradores, de cada audiencia programada dentro de los próximos *N* días. *N* se configura en *Configuración → Estudio* y por defecto es 2. El envío no se duplica aunque el proceso se ejecute varias veces.

**Modo simulación.** Si las variables `SMTP_*` están vacías, nada se envía: el servidor escribe en la consola lo que enviaría y las audiencias **no** se marcan como avisadas. Así funciona este proyecto, que usa correos de prueba `.test`.

**Configurar un SMTP real (ejemplo con Gmail).** Activa la verificación en dos pasos y crea una *contraseña de aplicación*. Luego completa:

```env
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="465"
SMTP_USER="cuenta@gmail.com"
SMTP_PASSWORD="contraseña-de-aplicación"
SMTP_FROM="Estudio García Ruiz <cuenta@gmail.com>"
```

**Ejecución programada.** El endpoint `GET /api/cron/alertas-audiencias` exige la cabecera `Authorization: Bearer <CRON_SECRET>`. Si el secreto falta o tiene menos de 32 caracteres, queda cerrado.
- **En Vercel:** [`vercel.json`](vercel.json) lo programa todos los días a las 12:00 UTC (07:00 en Lima). Vercel envía la cabecera automáticamente.
- **En un servidor propio o en Windows:** el *Programador de tareas* (o `cron` en Linux) puede ejecutar:
  ```bash
  curl -H "Authorization: Bearer <CRON_SECRET>" https://<dominio>/api/cron/alertas-audiencias
  ```
- **Manualmente:** desde *Audiencias → Enviar alertas ahora* (Administrador y Abogado).

## 10. Puesta en producción

### 10.1. En Vercel (schema `public` de Supabase)

Producción usa el schema **`public`** del proyecto de Supabase; tu computadora usa el schema **`desarrollo`** del mismo proyecto (§10.3). Los documentos de producción se guardan en **Vercel Blob (privado)**, porque el disco de Vercel es temporal; en desarrollo van a `storage/documentos/`.

1. **Sube el repositorio a GitHub** (puede ser privado).
2. **En Vercel**, ve a *Add New → Project*, importa el repositorio y espera a que detecte Next.js. No despliegues todavía.
3. **Crea el almacén de documentos**: *Storage → Create → Blob*, con acceso **Private**, y conéctalo al proyecto con el entorno **Production** marcado. Vercel le da al proyecto las credenciales solo: `BLOB_STORE_ID` con un token temporal (OIDC) o `BLOB_READ_WRITE_TOKEN`; la aplicación acepta cualquiera de las dos. Luego vuelve a desplegar, porque las variables nuevas solo llegan a los despliegues posteriores.
4. **Variables de entorno** (*Settings → Environment Variables*):

   | Variable | Valor en Vercel |
   |---|---|
   | `DATABASE_URL`, `DIRECT_URL` | Las del proyecto de Supabase **sin** el parámetro `schema` (= `public`, producción) |
   | `BETTER_AUTH_URL` | La dirección pública, p. ej. `https://sistema-juridico.vercel.app` |
   | `BETTER_AUTH_SECRET`, `CRON_SECRET` | **Nuevos**, generados con el comando de §3.3 |
   | `SMTP_*` | Las mismas de tu `.env` (o vacías para el modo simulación) |
   | `SEED_PASSWORD` | No hace falta: el seed no se ejecuta en Vercel |

5. **Despliega.** [`vercel.json`](vercel.json) fija la región **São Paulo (`gru1`)**, junto a la base de Supabase (`sa-east-1`), y programa las alertas diarias.
6. **Sube los PDF existentes a Blob** (una sola vez, desde tu computadora). Copia el `BLOB_READ_WRITE_TOKEN` del almacén (*Storage → tu almacén → .env.local*) a tu `.env` local y ejecuta:
   ```bash
   npm run documentos:a-blob
   ```
   Cada archivo se sube con su misma clave interna, así que la base no cambia. Antes de subirlo se verifica su SHA-256, y puede repetirse sin duplicar nada.
7. **Prueba el inicio de sesión** con las credenciales de §4.

Límites de Vercel que conviene conocer:
- Cada subida admite como máximo **4 MB**, porque Vercel rechaza peticiones de más de 4,5 MB. La aplicación lo aplica sola en Vercel; en local siguen siendo 20 MB.
- El plan gratuito ejecuta el cron **una vez al día**, que es justo lo que se usa.

### 10.2. Lista de verificación general

```bash
npm run build
npm run db:deploy
npm start
```

Lista de verificación:

- [ ] `.env` de producción con secretos **nuevos**. `BETTER_AUTH_URL` debe ser la URL pública con `https://`.
- [ ] `certs/supabase-ca.crt` presente: en producción la aplicación **se niega a conectarse** sin verificar el certificado de la base.
- [ ] Servir **solo por HTTPS** detrás de un proxy inverso (Vercel, Nginx, Caddy). El proxy debe **agregar** la IP real al final de `X-Forwarded-For`, que es la que usa el límite de intentos.
- [ ] No ejecutar el seed. Crear el primer Administrador real y desactivar o eliminar las cuentas `.test`.
- [ ] Desactivar la Data API de Supabase o verificar RLS (§3.6).
- [ ] **Documentos:** en Vercel van a Vercel Blob privado (§10.1). En un servidor propio sin token, se guardan en `storage/documentos/`, que debe ser un disco persistente con copias de seguridad. Todo el acceso pasa por [`src/lib/almacenamiento.ts`](src/lib/almacenamiento.ts).
- [ ] Copias de seguridad de la base (Supabase las ofrece en sus planes de pago, o con `pg_dump` / `npm run db:respaldo`).

### 10.3. Dos entornos en el mismo proyecto de Supabase

| Schema | Entorno | Quién lo usa | Documentos |
|---|---|---|---|
| `public` | **Producción** (demo en Vercel) | Vercel: `DATABASE_URL` y `DIRECT_URL` **sin** `schema` | Vercel Blob (privado) |
| `desarrollo` | **Desarrollo** (tu computadora) | `.env` local con `schema=desarrollo` en ambas URL | `storage/documentos/` |

**Por qué schemas y no dos proyectos.** El plan gratuito de Supabase permite solo 2 proyectos. Un schema es un espacio de nombres separado dentro de la misma base: las tablas de `desarrollo` y las de `public` no se mezclan, cada una tiene su propio historial de migraciones (`_prisma_migrations`) y su propia protección RLS. Así se prueban cambios con datos de prueba sin tocar los datos de la demo.

**Cómo se elige el schema.** La CLI de Prisma (migraciones, seed) lo toma del parámetro `?schema=` de `DIRECT_URL`. La aplicación lo toma de `DATABASE_URL` en [`src/lib/db.ts`](src/lib/db.ts) y se lo pasa al adaptador de PostgreSQL, que no lo lee solo. El seed se niega a correr sobre `public`.

```env
# .env local (desarrollo)
DATABASE_URL="postgresql://…:6543/postgres?pgbouncer=true&schema=desarrollo"
DIRECT_URL="postgresql://…:5432/postgres?schema=desarrollo"
# BLOB_READ_WRITE_TOKEN=""   ← comentado: los PDF van a storage/documentos/
```

**Cómo se pasan los cambios de desarrollo a producción.** Siempre con migraciones, nunca copiando datos:

1. Se cambia `prisma/schema.prisma` y se escribe la migración en `prisma/migrations/` (revisando el SQL: ninguna migración debe borrar datos; si Prisma propone `DROP COLUMN` para un renombre, se reescribe con `RENAME`).
2. Se aplica y prueba en `desarrollo`: `npm run db:deploy`, `npm run db:seed`, `npm run test:permisos`.
3. Se hace un respaldo de `public`: `npm run db:respaldo` (queda en `backups/`, fuera de Git).
4. Se aplican las mismas migraciones a `public` con la URL de producción (`DIRECT_URL` sin `schema`): `npx prisma migrate deploy`.
5. Se despliega el código en Vercel (push a `main`).

Los datos de cada entorno se quedan en su schema; la asignación de datos que necesite una migración (por ejemplo, el responsable de cada expediente) va **dentro** del archivo de migración, no en el seed, para que también se aplique en producción.

## 11. Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo en <http://localhost:3000> |
| `npm run build` / `npm start` | Compilación y servidor de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Genera los tipos de rutas y verifica TypeScript |
| `npm run db:deploy` | Aplica las migraciones pendientes |
| `npm run db:migrate` | Crea una migración nueva a partir de cambios en el schema (desarrollo) |
| `npm run db:seed` | Borra los datos y carga los datos de prueba. Si la base tiene datos, pide confirmación (§3.4) |
| `npm run documentos:a-blob` | Sube a Vercel Blob los PDF de `storage/documentos/` (una vez, al pasar a Vercel) |
| `npm run db:respaldo [schema]` | Respaldo lógico de solo lectura del schema (`public` por defecto) en `backups/` (JSON + SQL de restauración) |
| `npm run test:permisos` | 88 pruebas de la matriz de permisos por HTTP. Requiere `npm run dev`, el schema `desarrollo` y el seed recién cargado |
| `npm run db:studio` | Explorador visual de la base (Prisma Studio) |
| `npm run db:generate` | Regenera el cliente de Prisma |

## 12. Estructura del proyecto

```
├── certs/                     Certificado público de la autoridad de Supabase (TLS)
├── prisma/
│   ├── schema.prisma          Modelo de datos
│   ├── migrations/            Migraciones SQL (incluye la protección RLS)
│   └── seed.ts                Datos de prueba
├── scripts/                   subir-documentos-a-blob.ts (paso de documentos a Vercel Blob)
├── storage/documentos/        Archivos subidos sin Blob (privados; fuera de public/; no se versionan)
└── src/
    ├── proxy.ts               Primera barrera: CSP con nonce, sesión y rutas solo de Admin
    ├── app/
    │   ├── (auth)/login/      Inicio de sesión
    │   ├── (panel)/           Pantallas del sistema (layout con sesión obligatoria)
    │   └── api/               Descarga de documentos, reportes y cron de alertas
    ├── features/<módulo>/     Código por módulo:
    │   ├── esquemas.ts          Validación Zod (compartida cliente/servidor)
    │   ├── consultas.ts         Lecturas (solo servidor; autoriza y devuelve DTO)
    │   ├── acciones.ts          Server actions (autoriza → valida → transacción + auditoría)
    │   └── components/          Componentes de interfaz del módulo
    ├── components/            Componentes compartidos (layout, formularios, tablas, gráficos, ui/)
    └── lib/                   Infraestructura: auth, sesión (DAL), permisos, db, auditoría,
                               almacenamiento, correo, exportación PDF/Excel, formato y validación
```
