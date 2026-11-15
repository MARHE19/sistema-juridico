import * as React from "react"

const MOBILE_BREAKPOINT = 768
const CONSULTA = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function suscribirse(alCambiar: () => void) {
  const mql = window.matchMedia(CONSULTA)
  mql.addEventListener("change", alCambiar)
  return () => mql.removeEventListener("change", alCambiar)
}

/** ¿La pantalla es de celular? Se suscribe al media query sin setState en efectos. */
export function useIsMobile() {
  return React.useSyncExternalStore(
    suscribirse,
    () => window.matchMedia(CONSULTA).matches,
    () => false, // en el servidor se asume escritorio
  )
}
