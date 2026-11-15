import type { NextConfig } from "next";

/** Cabeceras de seguridad HTTP aplicadas a todas las respuestas. */
const cabecerasDeSeguridad = [
  { key: "X-Frame-Options", value: "DENY" }, // evita clickjacking (iframes de terceros)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }, // solo aplica bajo HTTPS
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  /*
   * Sin cacheComponents: todas las pantallas del panel dependen del usuario y
   * su rol, y se renderizan en cada petición. Así, desactivar a un usuario o
   * cambiar su rol tiene efecto inmediato, sin cachés intermedias.
   */
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    // Subida de documentos: hasta 20 MB por archivo (+ margen del formulario).
    // El tamaño real permitido lo valida el servidor según la configuración.
    serverActions: { bodySizeLimit: "22mb" },
    proxyClientMaxBodySize: "22mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: cabecerasDeSeguridad }];
  },
};

export default nextConfig;
