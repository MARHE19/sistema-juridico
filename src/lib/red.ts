/**
 * IP del cliente, para el límite de intentos y la auditoría.
 *
 * Se toma la ÚLTIMA dirección de x-forwarded-for: es la que agrega el proxy
 * inverso más cercano (Vercel, Nginx con $proxy_add_x_forwarded_for) y el
 * cliente no puede falsificarla. Las primeras entradas sí las puede inventar
 * el cliente, por eso no se usan.
 *
 * Sin ningún proxy delante (`next start` expuesto directamente o desarrollo
 * local), Next.js solo completa la cabecera si viene vacía, así que el cliente
 * podría fijarla. Por eso en producción la aplicación debe estar detrás de un
 * proxy inverso (ver README) y el bloqueo por cuenta no depende de la IP.
 */
export function obtenerIpCliente(cabeceras: Headers): string {
  const cadena = cabeceras.get("x-forwarded-for")?.split(",").map((ip) => ip.trim()).filter(Boolean);
  const ip = cadena?.at(-1) || cabeceras.get("x-real-ip")?.trim() || "desconocida";
  return ip.slice(0, 64); // acotada: también se guarda en la auditoría
}
