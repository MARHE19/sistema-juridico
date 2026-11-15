/**
 * IP del cliente. Detrás de un proxy inverso (Vercel, Nginx) la primera IP de
 * x-forwarded-for la fija el proxy; en desarrollo puede no existir.
 */
export function obtenerIpCliente(cabeceras: Headers): string {
  const reenviada = cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || cabeceras.get("x-real-ip")?.trim() || "desconocida";
}
