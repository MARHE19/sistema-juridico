import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Literata, Public_Sans } from "next/font/google";

import { Proveedores } from "@/components/proveedores";

import "./globals.css";

const fuenteTexto = Public_Sans({ subsets: ["latin"], variable: "--fuente-texto" });
const fuenteTitulos = Literata({ subsets: ["latin"], weight: ["600", "700"], variable: "--fuente-titulos" });
const fuenteCodigo = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--fuente-codigo" });

export const metadata: Metadata = {
  title: {
    default: "García Ruiz · Gestión de expedientes",
    template: "%s · García Ruiz",
  },
  description: "Sistema de gestión de expedientes judiciales del Estudio Jurídico García Ruiz.",
  robots: { index: false, follow: false }, // sistema interno
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#15203a" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-PE"
      suppressHydrationWarning
      className={`${fuenteTexto.variable} ${fuenteTitulos.variable} ${fuenteCodigo.variable} h-full`}
    >
      <body className="min-h-full">
        <Proveedores>{children}</Proveedores>
      </body>
    </html>
  );
}
