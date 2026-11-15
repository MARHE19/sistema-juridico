import bcrypt from "bcryptjs";

/** Factor de costo de bcrypt: 2^12 iteraciones (~250 ms por hash). */
export const COSTO_BCRYPT = 12;

export function hashearContrasena(contrasena: string): Promise<string> {
  return bcrypt.hash(contrasena, COSTO_BCRYPT);
}

export function verificarContrasena(datos: { hash: string; password: string }): Promise<boolean> {
  return bcrypt.compare(datos.password, datos.hash);
}
