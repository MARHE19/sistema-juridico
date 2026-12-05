import type { Metadata } from "next";
import { Source_Serif_4 } from "next/font/google";
import { redirect } from "next/navigation";

import { CourthouseIllustration, IconoBalanza } from "@/components/auth/CourthouseIllustration";
import { FormularioInicioSesion } from "@/features/auth/components/formulario-inicio-sesion";
import { destinoSeguro } from "@/features/auth/esquemas";
import { obtenerUsuarioActual } from "@/lib/sesion";

export const metadata: Metadata = { title: "Iniciar sesión" };

// Serif propia del login (títulos y frase del panel de marca).
const fuenteSerif = Source_Serif_4({ subsets: ["latin"], weight: ["600", "700"], variable: "--fuente-login-serif" });
const serif = "font-(family-name:--fuente-login-serif)";

export default async function PaginaInicioSesion({ searchParams }: PageProps<"/login">) {
  const { callbackUrl } = await searchParams;
  const destino = destinoSeguro(callbackUrl);

  // Si ya hay una sesión válida, no tiene sentido mostrar el login.
  if (await obtenerUsuarioActual()) redirect(destino);

  return (
    // Mobile-first: columna en celular y tablet (scroll normal); desde lg, dos columnas que
    // ocupan exactamente la pantalla. Si una pantalla es muy baja, solo se desplaza la columna
    // (los "-safe" evitan que el centrado corte la parte superior al desbordar).
    <main
      className={`${fuenteSerif.variable} flex min-h-dvh flex-col bg-[#F3F4F7] font-sans text-[#0E1C44] lg:grid lg:h-dvh lg:grid-cols-[1.08fr_1fr] lg:grid-rows-1 lg:overflow-hidden`}
    >
      {/* Panel de marca */}
      <section className="flex flex-col items-center gap-4 bg-[#0E1C44] px-5 pt-10 pb-14 text-center md:flex-row-reverse md:items-center md:gap-8 md:px-10 md:pt-12 md:pb-28 md:text-left lg:h-full lg:flex-col lg:justify-center-safe lg:gap-[clamp(24px,5dvh,48px)] lg:overflow-y-auto lg:p-[clamp(32px,6dvh,48px)_64px] lg:text-center">
        <div className="w-full max-w-[180px] md:max-w-[340px] md:min-w-0 md:flex-1 lg:w-full lg:max-w-[520px] lg:flex-none">
          <CourthouseIllustration className="h-auto w-full lg:max-h-[48dvh]" />
        </div>
        <p
          className={`${serif} max-w-[22ch] text-[20px] leading-snug font-semibold text-balance text-white md:max-w-none md:min-w-0 md:flex-1 md:text-[32px] md:leading-tight lg:max-w-[18ch] lg:flex-none lg:text-[clamp(26px,3.6dvh,36px)]`}
        >
          Cada expediente, cada audiencia y cada plazo, bajo control.
        </p>
      </section>

      {/* Panel del formulario */}
      <section className="relative -mt-6 flex-1 rounded-t-3xl bg-white px-5 pt-8 pb-10 md:-mt-16 md:flex-none md:rounded-none md:bg-transparent md:px-6 md:pt-0 md:pb-12 lg:mt-0 lg:flex lg:h-full lg:items-center-safe lg:justify-center lg:overflow-y-auto lg:px-12 lg:py-[clamp(24px,5dvh,48px)]">
        <div className="mx-auto flex w-full flex-col gap-6 md:max-w-[520px] md:rounded-[20px] md:border md:border-[#E3E6EC] md:bg-white md:p-10 md:shadow-[0_16px_40px_-16px_rgba(14,28,68,0.22)] lg:max-w-[440px] lg:gap-[clamp(16px,2.8dvh,24px)] lg:py-[clamp(28px,5dvh,44px)]">
          <div className="flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#C9A04A]">
              <IconoBalanza className="size-6" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className={`${serif} text-lg font-bold`}>García Ruiz</div>
              <div className="text-[13px] text-[#4B5468]">Sistema de gestión de procesos judiciales</div>
            </div>
          </div>

          <div>
            <h1 className={`${serif} text-[28px] leading-tight font-bold`}>Iniciar sesión</h1>
            <p className="mt-1.5 text-[15px] text-[#4B5468]">Ingresa con tu cuenta del estudio.</p>
          </div>

          <FormularioInicioSesion callbackUrl={destino} />

          <p className="border-t border-[#E3E6EC] pt-5 text-[13px] lg:pt-[clamp(14px,2.4dvh,20px)] leading-relaxed text-[#4B5468]">
            ¿Olvidaste tu contraseña? Solicita al administrador del estudio que la restablezca.
          </p>
        </div>
      </section>
    </main>
  );
}
