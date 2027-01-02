import { Coordinates } from './MapView';
import { Market, Zone } from './ShopApi';

const earthKm = 6371;
/**
 * @param degrees ángulo en grados.
 * @returns el ángulo en radianes.
 */
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Mide la distancia en línea recta entre dos puntos.
 * En línea recta, a décimas.
 * @param from punto de salida.
 * @param to punto de llegada.
 * @returns kilómetros, con un decimal.
 */
export function kilometers(from: Coordinates, to: Coordinates): number {
  const half =
    Math.sin(radians(to.latitude - from.latitude) / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(radians(to.longitude - from.longitude) / 2) ** 2;
  return Math.round(2 * earthKm * Math.asin(Math.sqrt(half)) * 10) / 10;
}

export interface Quote {
  /** Nulo mientras falte el punto de entrega. */
  fee: number | null;
  distance: number | null;
}

/**
 * Calcula el envío que se mostrará; quien cobra es el servidor, con la misma cuenta.
 * La misma cuenta que hace el servidor, que es quien cobra: OrderService, DeliveryFee.java.
 * @param market mercado de origen.
 * @param zone tarifas de su zona.
 * @param point punto de entrega, o null si falta.
 * @returns el costo y la distancia; costo null mientras falte el punto.
 */
export function quote(market: Market, zone: Zone, point: Coordinates | null): Quote {
  const { latitude, longitude } = market;
  if (latitude == null || longitude == null || zone.feePerKm == null) {
    return { fee: zone.deliveryFee, distance: null };
  }
  if (!point) {
    return { fee: null, distance: null };
  }
  const distance = kilometers({ latitude, longitude }, point);
  const extra = Math.ceil(Math.max(0, distance - zone.includedKm));
  return { fee: Math.round((zone.deliveryFee + extra * zone.feePerKm) * 100) / 100, distance };
}
