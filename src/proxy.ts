import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { Rol } from "@/generated/prisma/enums";
import { auth, PREFIJO_COOKIES } from "@/lib/auth";
import { tienePermiso, type Permiso } from "@/lib/permisos";

/**
 * Primera barrera de seguridad, antes de renderizar cualquier página.
 *
 *  - Content-Security-Policy con un nonce nuevo en cada petición: el navegador
 *    solo ejecuta los scripts que lleven ese nonce (los de Next.js lo reciben
 *    automáticamente). Un script inyectado por un atacante no lo tendría.
 *  - Rutas del panel: si no hay cookie de sesión, redirige al login
 *    (comprobación rápida, sin consultar la BD).
 *  - Rutas restringidas por rol: valida la sesión contra la BD y verifica
 *    el permiso del rol.
 *
 * NO es la única barrera: layouts, páginas, server actions y route handlers
 * vuelven a verificar sesión y permisos (ver src/lib/sesion.ts).
 */

/** Sin cookie de sesión. /api/cron se protege con su propio secreto (CRON_SECRET). */
const RUTAS_PUBLICAS = ["/login", "/api/cron"];

/** Secciones completas que exigen un permiso específico. */
const RUTAS_POR_PERMISO: { prefijo: string; permiso: Permiso }[] = [
  { prefijo: "/usuarios", permiso: "usuarios:gestionar" },
  { prefijo: "/configuracion/estudio", permiso: "configuracion:estudio" },
  { prefijo: "/configuracion/catalogos", permiso: "configuracion:estudio" },
  { prefijo: "/configuracion/papelera", permiso: "configuracion:estudio" },
  { prefijo: "/configuracion/auditoria", permiso: "auditoria:ver" },
];

const coincide = (ruta: string, prefijo: string) => ruta === prefijo || ruta.startsWith(`${prefijo}/`);

/**
 * Política de contenido. Los estilos admiten 'unsafe-inline' porque los
 * componentes usan atributos style (anchos de barras, posiciones de menús);
 * el riesgo real de XSS está en los scripts, y esos exigen el nonce.
 */
function politicaDeContenido(nonce: string): string {
  const desarrollo = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    // En desarrollo React necesita eval para reconstruir trazas de error.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Sin upgrade-insecure-requests: rompería `npm start` en http://localhost.
    // En producción el paso a HTTPS lo garantiza Strict-Transport-Security.
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaDeContenido(nonce);

  /** Todas las respuestas llevan la política; Next.js la lee de la petición para firmar sus scripts. */
  const conPolitica = (respuesta: NextResponse) => {
    respuesta.headers.set("Content-Security-Policy", csp);
    return respuesta;
  };
  const continuar = () => {
    const cabeceras = new Headers(request.headers);
    cabeceras.set("x-nonce", nonce);
    cabeceras.set("Content-Security-Policy", csp);
    return conPolitica(NextResponse.next({ request: { headers: cabeceras } }));
  };

  if (RUTAS_PUBLICAS.some((r) => coincide(pathname, r))) {
    return continuar();
  }

  const irAlLogin = () => {
    if (pathname.startsWith("/api/")) {
      return conPolitica(NextResponse.json({ error: "No autenticado" }, { status: 401 }));
    }
    const url = new URL("/login", request.url);
    url.searchParams.set("callbackUrl", `${pathname}${search}`);
    return conPolitica(NextResponse.redirect(url));
  };

  if (!getSessionCookie(request, { cookiePrefix: PREFIJO_COOKIES })) {
    return irAlLogin();
  }

  const restriccion = RUTAS_POR_PERMISO.find((r) => coincide(pathname, r.prefijo));
  if (restriccion) {
    const sesion = await auth.api.getSession({ headers: request.headers });
    const rol = sesion?.user.rol;
    if (!sesion || !sesion.user.activo || !Object.values(Rol).includes(rol as Rol)) {
      return irAlLogin();
    }
    if (!tienePermiso(rol as Rol, restriccion.permiso)) {
      return conPolitica(
        pathname.startsWith("/api/")
          ? NextResponse.json({ error: "Sin permiso" }, { status: 403 })
          : NextResponse.redirect(new URL("/acceso-denegado", request.url)),
      );
    }
  }

  return continuar();
}

export const config = {
  // Todo excepto archivos estáticos e imágenes de Next.js y archivos públicos.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
