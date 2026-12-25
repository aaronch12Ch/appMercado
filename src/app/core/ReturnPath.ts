// Lista cerrada: la dirección llega por la barra y no debe poder llevar a cualquier parte.
const allowed = /^\/(carrito|puntos|pedidos(\/[0-9]+)?)$/;

export const returnPath = (value: string | null) => (value && allowed.test(value) ? value : '/cuenta');
