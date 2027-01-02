import { Offer, Quality, Stall } from '../../core/ShopApi';

export interface StallOffer {
  offer: Offer;
  stall: Stall;
  /** Se puede pedir: hay existencia y el local está abierto. */
  orderable: boolean;
}

export interface ProductGroup {
  productId: number;
  name: string;
  unit: Offer['unit'];
  imageUrl: string | null;
  lowestPrice: number | null;
  offers: StallOffer[];
}

export interface Filters {
  text: string;
  categoryId: number | null;
  quality: Quality | null;
  stallId: number | null;
}

/**
 * @param text texto.
 * @returns el texto sin acentos, en minúsculas, para comparar.
 */
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/**
 * Junta las ofertas por producto según los filtros; primero lo que sí se puede pedir, de mejor calidad y más barato.
 * Junta las ofertas por producto y pone primero lo que sí se puede pedir, de mejor calidad y más barato.
 * @param offers lo que se vende en el mercado.
 * @param stalls locales del mercado.
 * @param filters texto, categoría, calidad y local.
 * @returns los productos con sus ofertas, en orden alfabético.
 */
export function compare(offers: Offer[], stalls: Stall[], filters: Filters): ProductGroup[] {
  const byId = new Map(stalls.map((stall) => [stall.id, stall]));
  const text = plain(filters.text);
  const groups = new Map<number, ProductGroup>();
  for (const offer of offers) {
    const stall = byId.get(offer.stallId);
    if (
      !stall ||
      (filters.categoryId !== null && offer.categoryId !== filters.categoryId) ||
      (filters.quality !== null && offer.quality !== filters.quality) ||
      (filters.stallId !== null && offer.stallId !== filters.stallId) ||
      !plain(offer.productName).includes(text)
    ) {
      continue;
    }
    const group = groups.get(offer.productId) ?? {
      productId: offer.productId,
      name: offer.productName,
      unit: offer.unit,
      imageUrl: offer.imageUrl,
      lowestPrice: null,
      offers: [],
    };
    const orderable = offer.available && stall.open;
    if (orderable && (group.lowestPrice === null || offer.price < group.lowestPrice)) {
      group.lowestPrice = offer.price;
    }
    group.offers.push({ offer, stall, orderable });
    groups.set(offer.productId, group);
  }
  for (const group of groups.values()) {
    group.offers.sort(
      (a, b) =>
        Number(b.orderable) - Number(a.orderable) ||
        a.offer.quality.localeCompare(b.offer.quality) ||
        a.offer.price - b.offer.price,
    );
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
