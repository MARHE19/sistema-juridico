import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { FiltrosUrl } from "@/components/tabla/filtros-url";
import { Paginacion } from "@/components/tabla/paginacion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BotonNuevoUsuario } from "@/features/usuarios/components/formularios-usuario";
import { TablaUsuarios } from "@/features/usuarios/components/tabla-usuarios";
import { leerFiltrosUsuarios, listarUsuarios } from "@/features/usuarios/consultas";
import { NOMBRES_ROL } from "@/lib/permisos";
import { requerirPermiso } from "@/lib/sesion";

export const metadata: Metadata = { title: "Usuarios" };

const DESCRIPCION_ROLES = [
  { rol: "ADMIN" as const, texto: "Acceso total: usuarios, configuración, auditoría y eliminación de expedientes, clientes y pagos." },
  { rol: "ABOGADO" as const, texto: "Gestiona expedientes, audiencias, documentos, tareas y pagos de todos los casos." },
  { rol: "ASISTENTE" as const, texto: "Registra clientes, expedientes, audiencias, documentos y tareas. Consulta pagos sin editarlos." },
];

export default async function PaginaUsuarios({ searchParams }: PageProps<"/usuarios">) {
  await requerirPermiso("usuarios:gestionar");
  const filtros = leerFiltrosUsuarios(await searchParams);
  const r = await listarUsuarios(filtros);

  return (
    <>
      <EncabezadoPagina
        titulo="Usuarios y roles"
        descripcion="Solo el Administrador accede a esta sección. Desactivar a alguien cierra sus sesiones al instante."
        acciones={<BotonNuevoUsuario />}
      />
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="flex flex-col gap-5">
            <FiltrosUrl
              placeholderBusqueda="Nombre o correo…"
              filtros={[
                { nombre: "rol", etiqueta: "Rol", opciones: Object.entries(NOMBRES_ROL).map(([valor, etiqueta]) => ({ valor, etiqueta })) },
                {
                  nombre: "estado", etiqueta: "Estado",
                  opciones: [{ valor: "activos", etiqueta: "Activos" }, { valor: "inactivos", etiqueta: "Inactivos" }],
                },
              ]}
            />
            <TablaUsuarios filas={r.filas} adminId={r.adminId} />
            <Paginacion
              ruta="/usuarios"
              parametros={{ q: filtros.q, rol: filtros.rol, estado: filtros.estado }}
              pagina={r.pagina}
              totalPaginas={r.totalPaginas}
              total={r.total}
              unidad={["usuario", "usuarios"]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Permisos por rol</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3 text-sm">
              {DESCRIPCION_ROLES.map((d) => (
                <div key={d.rol}>
                  <dt className="font-semibold">{NOMBRES_ROL[d.rol]}</dt>
                  <dd className="text-muted-foreground">{d.texto}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
