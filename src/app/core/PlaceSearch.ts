import { Coordinates } from './MapView';

export interface Place extends Coordinates {
  name: string;
}

/**
 * Buscador de OpenStreetMap. Es gratuito y pide no pasar de una consulta por segundo ni buscar mientras se escribe:
 * por eso solo se llama al tocar «Buscar».
 */
export const searchUrl = 'https://nominatim.openstreetmap.org/search';

const pair = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

/** Unas coordenadas pegadas, como las que copia Google Maps: «19.39, -99.10». */
export function coordinatesIn(text: string): Coordinates | null {
  const found = pair.exec(text);
  if (!found) {
    return null;
  }
  const latitude = Number(found[1]);
  const longitude = Number(found[2]);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

/** Con fetch y no con HttpClient, para que la sesión nunca salga hacia otro sitio. */
export async function searchPlaces(text: string): Promise<Place[]> {
  const query = new URLSearchParams({ q: text, format: 'jsonv2', limit: '5', countrycodes: 'mx', 'accept-language': 'es' });
  const response = await fetch(`${searchUrl}?${query}`);
  if (!response.ok) {
    throw new Error(`search ${response.status}`);
  }
  const found = (await response.json()) as { lat: string; lon: string; display_name: string }[];
  return found.map((item) => ({ latitude: Number(item.lat), longitude: Number(item.lon), name: item.display_name }));
}
