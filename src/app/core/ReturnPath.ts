import { Role } from './Session';

// Lista cerrada: la dirección llega por la barra y no debe poder llevar a cualquier parte.
const allowed = /^\/(carrito|puntos|mercados\/[0-9]+|pedidos(\/[0-9]+)?|local|reparto|admin)$/;

/** La portada y cada mercado se pueden ver sin cuenta: ahí no se echa a nadie si vence su sesión. */
export const isPublicPage = (url: string) => /^\/(mercados\/[0-9]+|privacidad|terminos)?([?#].*)?$/.test(url);

/** A dónde ir después de entrar: lo que se pidió o la pantalla de trabajo de cada quien. */
export function returnPath(value: string | null, roles: Role[] = []): string {
  if (value && allowed.test(value)) {
    return value;
  }
  if (roles.includes('ADMIN')) {
    return '/admin';
  }
  if (roles.includes('WORKER')) {
    return '/local';
  }
  return roles.includes('COURIER') ? '/reparto' : '/cuenta';
}
