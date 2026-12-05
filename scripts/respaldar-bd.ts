/**
 * Respaldo lógico de un schema de la base de datos (alternativa a pg_dump,
 * que no viene con Node). SOLO LEE: trabaja dentro de una transacción
 * READ ONLY con aislamiento REPEATABLE READ, así todas las tablas salen de
 * la misma "foto" de la base.
 *
 *   npx tsx scripts/respaldar-bd.ts            → schema public (producción)
 *   npx tsx scripts/respaldar-bd.ts desarrollo → schema desarrollo
 *
 * Usa DIRECT_URL (o PROD_DIRECT_URL si está definida). Genera, en
 * backups/<schema>-<fecha>/ (carpeta excluida de Git):
 *   - <tabla>.json   filas de cada tabla;
 *   - conteos.json   número de filas por tabla (para comparar después);
 *   - restaurar.sql  INSERT de todas las filas, en orden de dependencias (FK).
 *                    Se aplica sobre un schema con las tablas ya creadas por
 *                    las migraciones y vacías. El schema destino se elige en
 *                    la línea "SET LOCAL search_path" del principio.
 */
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";

const NOMBRE_VALIDO = /^[a-z_][a-z0-9_]*$/;

function conexion(): { url: URL; schema: string } {
  const texto = process.env.PROD_DIRECT_URL || process.env.DIRECT_URL;
  if (!texto) throw new Error("Falta DIRECT_URL en el .env.");
  const url = new URL(texto);
  const schema = process.argv[2] ?? "public";
  if (!NOMBRE_VALIDO.test(schema)) throw new Error(`Nombre de schema inválido: ${schema}`);
  return { url, schema };
}

/** Pares (tabla, tabla a la que apunta) de las claves foráneas del schema. */
async function clavesForaneas(cliente: Client, schema: string) {
  const { rows } = await cliente.query<{ hija: string; padre: string }>(
    `SELECT c.conrelid::regclass::text AS hija, c.confrelid::regclass::text AS padre
       FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE c.contype = 'f' AND n.nspname = $1`,
    [schema],
  );
  // regclass puede venir calificado ("desarrollo.tabla") o entre comillas.
  const limpiar = (t: string) => t.split(".").pop()!.replaceAll('"', "");
  return rows.map((r) => ({ hija: limpiar(r.hija), padre: limpiar(r.padre) }));
}

/** Orden topológico: primero las tablas de las que dependen las demás. */
function ordenarPorDependencias(tablas: string[], fks: { hija: string; padre: string }[]): string[] {
  const pendientes = new Set(tablas);
  const orden: string[] = [];
  while (pendientes.size > 0) {
    const listas = [...pendientes].filter((t) =>
      fks.every((fk) => fk.hija !== t || fk.padre === t || !pendientes.has(fk.padre)),
    );
    if (listas.length === 0) throw new Error("Dependencias circulares entre tablas: no se puede ordenar.");
    for (const t of listas) {
      orden.push(t);
      pendientes.delete(t);
    }
  }
  return orden;
}

function marcaDeTiempo(): string {
  return new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
}

async function main() {
  const { url, schema } = conexion();
  const rutaCa = path.join(process.cwd(), "certs", "supabase-ca.crt");
  const cliente = new Client({
    host: url.hostname,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1) || "postgres",
    ssl: existsSync(rutaCa) ? { ca: readFileSync(rutaCa, "utf8"), rejectUnauthorized: true } : { rejectUnauthorized: false },
  });
  await cliente.connect();

  try {
    await cliente.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");

    const { rows: tablas } = await cliente.query<{ tabla: string }>(
      `SELECT tablename AS tabla FROM pg_tables WHERE schemaname = $1 ORDER BY tablename`,
      [schema],
    );
    if (tablas.length === 0) throw new Error(`El schema "${schema}" no tiene tablas.`);

    const carpeta = path.join(process.cwd(), "backups", `${schema}-${marcaDeTiempo()}`);
    mkdirSync(carpeta, { recursive: true });

    const conteos: Record<string, number> = {};
    const sql: string[] = [
      `-- Respaldo del schema "${schema}" (${new Date().toISOString()})`,
      `-- Restaurar sobre tablas vacías creadas por las migraciones.`,
      "BEGIN;",
      `SET LOCAL search_path TO "${schema}"; -- schema destino de la restauración`,
    ];

    for (const tabla of ordenarPorDependencias(tablas.map((t) => t.tabla), await clavesForaneas(cliente, schema))) {
      const id = `"${schema}"."${tabla}"`;
      const { rows } = await cliente.query<{ fila: Record<string, unknown> }>(
        `SELECT row_to_json(t) AS fila FROM ${id} t`,
      );
      conteos[tabla] = rows.length;
      writeFileSync(path.join(carpeta, `${tabla}.json`), JSON.stringify(rows.map((r) => r.fila), null, 2));

      // INSERT … SELECT json_populate_record: conserva los tipos exactos
      // (fechas, decimales, enums, JSON) sin tener que convertirlos a mano.
      const { rows: inserts } = await cliente.query<{ sentencia: string }>(
        `SELECT format('INSERT INTO %I SELECT * FROM json_populate_record(NULL::%I, %L);',
                       $1::text, $1::text, row_to_json(t)::text) AS sentencia
           FROM ${id} t`,
        [tabla],
      );
      // El historial de migraciones no se restaura: lo recrea `prisma migrate deploy`.
      if (tabla === "_prisma_migrations") continue;
      sql.push(`\n-- ${tabla}: ${rows.length} filas`, ...inserts.map((r) => r.sentencia));
    }
    sql.push("\nCOMMIT;", "");

    await cliente.query("COMMIT");

    writeFileSync(path.join(carpeta, "restaurar.sql"), sql.join("\n"));
    writeFileSync(path.join(carpeta, "conteos.json"), JSON.stringify({ schema, fecha: new Date().toISOString(), conteos }, null, 2));

    console.log(`✔ Respaldo del schema "${schema}" en ${path.relative(process.cwd(), carpeta)}`);
    for (const [tabla, n] of Object.entries(conteos)) console.log(`  ${tabla.padEnd(26)} ${n}`);
  } catch (error) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await cliente.end();
  }
}

main().catch((error: unknown) => {
  console.error("✖ Error en el respaldo:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
