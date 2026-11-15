"use client";

import { ThemeProvider } from "next-themes";
import { z } from "zod";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

// Zod intenta compilar validadores con `new Function`; la Content-Security-Policy
// lo prohíbe en el navegador, así que se usa su modo sin compilación.
z.config({ jitless: true });

/** Proveedores globales del lado del cliente: tema claro/oscuro, tooltips y avisos. */
export function Proveedores({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    // El nonce permite que el script que evita el parpadeo de tema pase la Content-Security-Policy.
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce}>
      <TooltipProvider>
        {children}
        <Toaster position="bottom-center" richColors closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
