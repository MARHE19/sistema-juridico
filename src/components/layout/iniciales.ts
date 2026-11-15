/** "José Antonio García Medina" → "JG" (primer nombre + primer apellido). */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  const primera = partes[0]?.[0] ?? "";
  const segunda = partes.length >= 3 ? partes[partes.length - 2]?.[0] : partes[1]?.[0];
  return `${primera}${segunda ?? ""}`.toUpperCase();
}
