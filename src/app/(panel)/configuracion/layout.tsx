import { EncabezadoPagina } from "@/components/encabezado-pagina";
import { NavegacionConfiguracion } from "@/features/configuracion/components/navegacion-configuracion";
import { tienePermiso, type Permiso } from "@/lib/permisos";
import { requerirUsuario } from "@/lib/sesion";

const SECCIONES: { href: string; titulo: string; permiso?: Permiso }[] = [
  { href: "/configuracion", titulo: "Mi cuenta" },
  { href: "/configuracion/estudio", titulo: "Estudio", permiso: "configuracion:estudio" },
  { href: "/configuracion/catalogos", titulo: "Catálogos", permiso: "configuracion:estudio" },
  { href: "/configuracion/papelera", titulo: "Papelera", permiso: "configuracion:estudio" },
  { href: "/configuracion/auditoria", titulo: "Auditoría", permiso: "auditoria:ver" },
];

export default async function LayoutConfiguracion({ children }: LayoutProps<"/configuracion">) {
  const usuario = await requerirUsuario();
  const secciones = SECCIONES.filter((s) => !s.permiso || tienePermiso(usuario.rol, s.permiso)).map(({ href, titulo }) => ({ href, titulo }));

  return (
    <>
      <EncabezadoPagina titulo="Configuración" descripcion="Tu cuenta y, para el Administrador, los parámetros del sistema." />
      {secciones.length > 1 && <NavegacionConfiguracion secciones={secciones} />}
      {children}
    </>
  );
}
