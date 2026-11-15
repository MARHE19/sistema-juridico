/**
 * Copia a Vercel Blob los documentos que hoy están en storage/documentos.
 * Se ejecuta UNA vez, al pasar a Vercel:
 *
 *   npm run documentos:a-blob
 *
 * Requiere BLOB_READ_WRITE_TOKEN en el .env. Cada archivo se sube con su misma
 * clave interna, así que la base de datos no cambia. Antes de subirlo se
 * verifica su SHA-256 contra la base; los que ya están en Blob se omiten,
 * por lo que puede ejecutarse varias veces sin duplicar nada.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { BlobNotFoundError, head } from "@vercel/blob";

import { DIRECTORIO_DOCUMENTOS, guardarArchivo, usaBlob } from "../src/lib/almacenamiento";
import { prisma } from "../src/lib/db";

async function existeEnBlob(clave: string): Promise<boolean> {
  try {
    await head(`documentos/${clave}`);
    return true;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return false;
    throw error;
  }
}

async function main() {
  if (!usaBlob()) {
    throw new Error("Falta BLOB_READ_WRITE_TOKEN en el .env (Vercel → Storage → tu almacén Blob → .env.local).");
  }

  // Se incluyen también los documentos en la papelera, para poder restaurarlos.
  const documentos = await prisma.documento.findMany({
    select: { claveAlmacenamiento: true, nombreOriginal: true, sha256: true },
    orderBy: { createdAt: "asc" },
  });
  console.log(`Documentos registrados en la base: ${documentos.length}\n`);

  const resumen = { subidos: 0, yaEstaban: 0, faltanEnDisco: 0, alterados: 0 };
  for (const d of documentos) {
    const etiqueta = d.nombreOriginal.padEnd(50).slice(0, 50);
    if (await existeEnBlob(d.claveAlmacenamiento)) {
      resumen.yaEstaban++;
      console.log(`  =  ${etiqueta} ya estaba en Blob`);
      continue;
    }
    let contenido: Buffer;
    try {
      contenido = await readFile(path.join(DIRECTORIO_DOCUMENTOS, d.claveAlmacenamiento));
    } catch {
      resumen.faltanEnDisco++;
      console.log(`  ✘  ${etiqueta} no está en storage/documentos`);
      continue;
    }
    if (createHash("sha256").update(contenido).digest("hex") !== d.sha256) {
      resumen.alterados++;
      console.log(`  ✘  ${etiqueta} su contenido no coincide con el SHA-256 registrado: no se sube`);
      continue;
    }
    await guardarArchivo(contenido, d.claveAlmacenamiento);
    resumen.subidos++;
    console.log(`  ✔  ${etiqueta} subido`);
  }

  console.log(
    `\nSubidos: ${resumen.subidos} · Ya estaban: ${resumen.yaEstaban} · ` +
      `No encontrados en disco: ${resumen.faltanEnDisco} · Alterados: ${resumen.alterados}`,
  );
  if (resumen.faltanEnDisco || resumen.alterados) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
