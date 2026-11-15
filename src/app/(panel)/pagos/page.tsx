import type { Metadata } from "next";

import { ModuloPendiente } from "@/components/modulo-pendiente";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Pagos" };

export default async function PaginaPagos() {
  await requerirPermiso("pagos:ver");
  return <ModuloPendiente titulo="Pagos" descripcion="Honorarios pactados, pagos registrados y saldos por cobrar." fase={5} />;
}
