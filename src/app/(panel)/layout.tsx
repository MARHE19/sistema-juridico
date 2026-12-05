import { cookies } from "next/headers";

import { BarraLateral } from "@/components/layout/barra-lateral";
import { Encabezado } from "@/components/layout/encabezado";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { audienciasVisibles } from "@/lib/acceso";
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/sesion";

/** Layout de todas las pantallas internas: exige sesión válida. */
export default async function LayoutPanel({ children }: LayoutProps<"/">) {
  const usuario = await requerirUsuario();

  const ahora = new Date();
  const [estadoCookies, audienciasProximas] = await Promise.all([
    cookies(),
    prisma.audiencia.count({
      where: {
        ...audienciasVisibles(usuario), // solo las de sus expedientes
        estado: "PROGRAMADA",
        fechaHora: { gte: ahora, lte: new Date(ahora.getTime() + 2 * 24 * 60 * 60 * 1000) },
      },
    }),
  ]);
  const sidebarAbierto = estadoCookies.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={sidebarAbierto}>
      <BarraLateral usuario={usuario} audienciasProximas={audienciasProximas} />
      <SidebarInset className="min-w-0">
        <Encabezado usuario={usuario} />
        <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-6 px-4 py-6 md:px-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
