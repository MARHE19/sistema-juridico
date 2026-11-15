-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'ABOGADO', 'ASISTENTE');

-- CreateEnum
CREATE TYPE "TipoDocumentoIdentidad" AS ENUM ('DNI', 'RUC', 'CE', 'PASAPORTE');

-- CreateEnum
CREATE TYPE "Especialidad" AS ENUM ('CI', 'LA', 'PE', 'CO', 'FA', 'FT');

-- CreateEnum
CREATE TYPE "EstadoExpediente" AS ENUM ('EN_TRAMITE', 'PARA_SENTENCIA', 'APELACION', 'CONCLUIDO');

-- CreateEnum
CREATE TYPE "TipoParte" AS ENUM ('DEMANDANTE', 'DEMANDADO');

-- CreateEnum
CREATE TYPE "ModalidadAudiencia" AS ENUM ('PRESENCIAL', 'VIRTUAL');

-- CreateEnum
CREATE TYPE "EstadoAudiencia" AS ENUM ('PROGRAMADA', 'REALIZADA', 'REPROGRAMADA', 'SUSPENDIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoResolucion" AS ENUM ('DECRETO', 'AUTO', 'SENTENCIA');

-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'DEPOSITO');

-- CreateEnum
CREATE TYPE "ConceptoPago" AS ENUM ('HONORARIOS', 'GASTOS_JUDICIALES', 'OTROS');

-- CreateEnum
CREATE TYPE "CategoriaDocumento" AS ENUM ('DEMANDA', 'ESCRITO', 'RESOLUCION', 'PRUEBA', 'CONTRATO', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoTarea" AS ENUM ('PENDIENTE', 'EN_PROGRESO', 'COMPLETADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "PrioridadTarea" AS ENUM ('BAJA', 'MEDIA', 'ALTA');

-- CreateEnum
CREATE TYPE "AccionAuditoria" AS ENUM ('CREAR', 'ACTUALIZAR', 'ELIMINAR', 'RESTAURAR');

-- CreateEnum
CREATE TYPE "EntidadAuditada" AS ENUM ('USUARIO', 'CLIENTE', 'EXPEDIENTE', 'PARTE', 'AUDIENCIA', 'RESOLUCION', 'PAGO', 'DOCUMENTO', 'TAREA', 'JUZGADO', 'ETAPA_PROCESAL', 'CONFIGURACION');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "rol" "Rol" NOT NULL DEFAULT 'ASISTENTE',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "intentosFallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoHasta" TIMESTAMP(3),
    "ultimoAcceso" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "password" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuentas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verificaciones" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verificaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "limites_solicitud" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "limites_solicitud_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "juzgados" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "distritoJudicial" TEXT NOT NULL,
    "especialidad" "Especialidad",
    "direccion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "juzgados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etapas_procesales" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL,
    "especialidad" "Especialidad",
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "etapas_procesales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" TEXT NOT NULL,
    "tipoDocumento" "TipoDocumentoIdentidad" NOT NULL,
    "numeroDocumento" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "telefono" TEXT,
    "email" TEXT,
    "direccion" TEXT,
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expedientes" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "incidente" TEXT,
    "anio" INTEGER NOT NULL,
    "especialidad" "Especialidad" NOT NULL,
    "materia" TEXT NOT NULL,
    "sumilla" TEXT,
    "estado" "EstadoExpediente" NOT NULL DEFAULT 'EN_TRAMITE',
    "honorariosPactados" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "fechaInicio" DATE NOT NULL,
    "fechaConclusion" DATE,
    "observaciones" TEXT,
    "clienteId" TEXT NOT NULL,
    "juzgadoId" TEXT NOT NULL,
    "abogadoId" TEXT NOT NULL,
    "etapaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "expedientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partes" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "tipo" "TipoParte" NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoDocumento" "TipoDocumentoIdentidad",
    "numeroDocumento" TEXT,
    "esCliente" BOOLEAN NOT NULL DEFAULT false,
    "abogado" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "partes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audiencias" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "fechaHora" TIMESTAMPTZ(3) NOT NULL,
    "modalidad" "ModalidadAudiencia" NOT NULL DEFAULT 'PRESENCIAL',
    "lugar" TEXT NOT NULL,
    "estado" "EstadoAudiencia" NOT NULL DEFAULT 'PROGRAMADA',
    "resultado" TEXT,
    "alertaEnviadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "audiencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resoluciones" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "tipo" "TipoResolucion" NOT NULL,
    "fechaEmision" DATE NOT NULL,
    "fechaNotificacion" DATE,
    "sumilla" TEXT NOT NULL,
    "documentoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "resoluciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "expedienteId" TEXT,
    "monto" DECIMAL(12,2) NOT NULL,
    "fecha" DATE NOT NULL,
    "metodo" "MetodoPago" NOT NULL,
    "concepto" "ConceptoPago" NOT NULL DEFAULT 'HONORARIOS',
    "numeroOperacion" TEXT,
    "observaciones" TEXT,
    "registradoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documentos" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "claveAlmacenamiento" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "categoria" "CategoriaDocumento" NOT NULL DEFAULT 'OTRO',
    "descripcion" TEXT,
    "subidoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "documentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tareas" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "fechaLimite" DATE NOT NULL,
    "estado" "EstadoTarea" NOT NULL DEFAULT 'PENDIENTE',
    "prioridad" "PrioridadTarea" NOT NULL DEFAULT 'MEDIA',
    "completadaAt" TIMESTAMP(3),
    "asignadoAId" TEXT NOT NULL,
    "creadoPorId" TEXT NOT NULL,
    "expedienteId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "tareas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditorias" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "accion" "AccionAuditoria" NOT NULL,
    "entidad" "EntidadAuditada" NOT NULL,
    "entidadId" TEXT NOT NULL,
    "cambios" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion_estudio" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nombre" TEXT NOT NULL,
    "ruc" TEXT,
    "direccion" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "tamanoMaxArchivoMb" INTEGER NOT NULL DEFAULT 20,
    "diasAnticipacionAlerta" INTEGER NOT NULL DEFAULT 2,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_estudio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_rol_activo_idx" ON "usuarios"("rol", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "sesiones_token_key" ON "sesiones"("token");

-- CreateIndex
CREATE INDEX "sesiones_usuarioId_idx" ON "sesiones"("usuarioId");

-- CreateIndex
CREATE INDEX "cuentas_usuarioId_idx" ON "cuentas"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_providerId_accountId_key" ON "cuentas"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verificaciones_identifier_idx" ON "verificaciones"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "limites_solicitud_key_key" ON "limites_solicitud"("key");

-- CreateIndex
CREATE UNIQUE INDEX "juzgados_nombre_key" ON "juzgados"("nombre");

-- CreateIndex
CREATE INDEX "etapas_procesales_especialidad_orden_idx" ON "etapas_procesales"("especialidad", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "etapas_procesales_especialidad_nombre_key" ON "etapas_procesales"("especialidad", "nombre");

-- CreateIndex
CREATE INDEX "clientes_deletedAt_nombre_idx" ON "clientes"("deletedAt", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_tipoDocumento_numeroDocumento_key" ON "clientes"("tipoDocumento", "numeroDocumento");

-- CreateIndex
CREATE UNIQUE INDEX "expedientes_codigo_key" ON "expedientes"("codigo");

-- CreateIndex
CREATE INDEX "expedientes_deletedAt_estado_idx" ON "expedientes"("deletedAt", "estado");

-- CreateIndex
CREATE INDEX "expedientes_especialidad_idx" ON "expedientes"("especialidad");

-- CreateIndex
CREATE INDEX "expedientes_anio_idx" ON "expedientes"("anio");

-- CreateIndex
CREATE INDEX "expedientes_clienteId_idx" ON "expedientes"("clienteId");

-- CreateIndex
CREATE INDEX "expedientes_juzgadoId_idx" ON "expedientes"("juzgadoId");

-- CreateIndex
CREATE INDEX "expedientes_abogadoId_idx" ON "expedientes"("abogadoId");

-- CreateIndex
CREATE INDEX "expedientes_etapaId_idx" ON "expedientes"("etapaId");

-- CreateIndex
CREATE INDEX "partes_expedienteId_tipo_idx" ON "partes"("expedienteId", "tipo");

-- CreateIndex
CREATE INDEX "audiencias_fechaHora_idx" ON "audiencias"("fechaHora");

-- CreateIndex
CREATE INDEX "audiencias_estado_fechaHora_idx" ON "audiencias"("estado", "fechaHora");

-- CreateIndex
CREATE INDEX "audiencias_expedienteId_idx" ON "audiencias"("expedienteId");

-- CreateIndex
CREATE UNIQUE INDEX "resoluciones_documentoId_key" ON "resoluciones"("documentoId");

-- CreateIndex
CREATE INDEX "resoluciones_expedienteId_fechaEmision_idx" ON "resoluciones"("expedienteId", "fechaEmision");

-- CreateIndex
CREATE INDEX "pagos_deletedAt_fecha_idx" ON "pagos"("deletedAt", "fecha");

-- CreateIndex
CREATE INDEX "pagos_clienteId_idx" ON "pagos"("clienteId");

-- CreateIndex
CREATE INDEX "pagos_expedienteId_idx" ON "pagos"("expedienteId");

-- CreateIndex
CREATE UNIQUE INDEX "documentos_claveAlmacenamiento_key" ON "documentos"("claveAlmacenamiento");

-- CreateIndex
CREATE INDEX "documentos_expedienteId_deletedAt_idx" ON "documentos"("expedienteId", "deletedAt");

-- CreateIndex
CREATE INDEX "documentos_subidoPorId_idx" ON "documentos"("subidoPorId");

-- CreateIndex
CREATE INDEX "tareas_asignadoAId_estado_idx" ON "tareas"("asignadoAId", "estado");

-- CreateIndex
CREATE INDEX "tareas_fechaLimite_idx" ON "tareas"("fechaLimite");

-- CreateIndex
CREATE INDEX "tareas_expedienteId_idx" ON "tareas"("expedienteId");

-- CreateIndex
CREATE INDEX "auditorias_entidad_entidadId_idx" ON "auditorias"("entidad", "entidadId");

-- CreateIndex
CREATE INDEX "auditorias_usuarioId_fecha_idx" ON "auditorias"("usuarioId", "fecha");

-- CreateIndex
CREATE INDEX "auditorias_fecha_idx" ON "auditorias"("fecha");

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas" ADD CONSTRAINT "cuentas_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_juzgadoId_fkey" FOREIGN KEY ("juzgadoId") REFERENCES "juzgados"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_abogadoId_fkey" FOREIGN KEY ("abogadoId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "etapas_procesales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partes" ADD CONSTRAINT "partes_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audiencias" ADD CONSTRAINT "audiencias_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resoluciones" ADD CONSTRAINT "resoluciones_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resoluciones" ADD CONSTRAINT "resoluciones_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "documentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_asignadoAId_fkey" FOREIGN KEY ("asignadoAId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "expedientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditorias" ADD CONSTRAINT "auditorias_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
