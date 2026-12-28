import { Coordinates } from './MapView';
import { Market, Zone } from './ShopApi';

const earthKm = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** En línea recta, a décimas. */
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

/** La misma cuenta que hace el servidor, que es quien cobra: OrderService, DeliveryFee.java. */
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
