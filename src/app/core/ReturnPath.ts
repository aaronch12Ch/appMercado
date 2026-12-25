import { Role } from './Session';

// Lista cerrada: la dirección llega por la barra y no debe poder llevar a cualquier parte.
const allowed = /^\/(carrito|puntos|pedidos(\/[0-9]+)?|local|reparto)$/;

/** A dónde ir después de entrar: lo que se pidió o la pantalla de trabajo de cada quien. */
export function returnPath(value: string | null, roles: Role[] = []): string {
  if (value && allowed.test(value)) {
    return value;
  }
  if (roles.includes('WORKER')) {
    return '/local';
  }
  return roles.includes('COURIER') ? '/reparto' : '/cuenta';
}
