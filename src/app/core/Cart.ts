import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Offer, Quality } from './ShopApi';

export interface CartMarket {
  id: number;
  name: string;
}

export interface CartLine {
  stallProductId: number;
  stallId: number;
  stallName: string;
  productName: string;
  quality: Quality;
  unit: Offer['unit'];
  price: number;
  quantity: number;
}

interface CartState {
  market: CartMarket | null;
  lines: CartLine[];
}

const storageKey = 'cart';
const empty: CartState = { market: null, lines: [] };
export const maxLines = 50;

/**
 * @param unit unidad de venta.
 * @returns de cuánto en cuánto sube la cantidad: 0.25 por kilo, 1 por pieza.
 */
export const step = (unit: Offer['unit']) => (unit === 'KILOGRAM' ? 0.25 : 1);

/**
 * Calcula el importe de un renglón del carrito.
 * En centavos y con enteros, para redondear igual que el servidor.
 * @param line renglón con precio y cantidad.
 * @returns el importe en centavos, redondeado como en el servidor.
 */
export const lineCents = (line: CartLine) =>
  Math.round((Math.round(line.price * 100) * Math.round(line.quantity * 1000)) / 1000);

@Injectable({ providedIn: 'root' })
export class Cart {
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly state = signal<CartState>(this.restore());

  readonly market = computed(() => this.state().market);
  readonly lines = computed(() => this.state().lines);
  readonly subtotal = computed(() => this.lines().reduce((sum, line) => sum + lineCents(line), 0) / 100);

  /** Cuántas veces se ha agregado algo; el encabezado lo usa para animar el carrito. */
  readonly additions = signal(0);

  /**
   * Agrega un producto, o suma cantidad si ya estaba.
   * Devuelve falso si el carrito es de otro mercado o ya está lleno.
   * @param market mercado del producto.
   * @param line producto sin cantidad.
   * @returns false si el carrito es de otro mercado o está lleno.
   */
  add(market: CartMarket, line: Omit<CartLine, 'quantity'>): boolean {
    const { market: current, lines } = this.state();
    if (lines.length > 0 && current?.id !== market.id) {
      return false;
    }
    const existing = lines.find((item) => item.stallProductId === line.stallProductId);
    if (existing) {
      this.setQuantity(line.stallProductId, existing.quantity + step(line.unit));
      this.additions.update((count) => count + 1);
      return true;
    }
    if (lines.length >= maxLines) {
      return false;
    }
    this.save({ market, lines: [...lines, { ...line, quantity: 1 }] });
    this.additions.update((count) => count + 1);
    return true;
  }

  /**
   * Cambia la cantidad de un renglón, dentro de los límites permitidos.
   * @param stallProductId oferta del renglón.
   * @param quantity cantidad pedida.
   */
  setQuantity(stallProductId: number, quantity: number): void {
    this.save({
      ...this.state(),
      lines: this.lines().map((line) => {
        if (line.stallProductId !== stallProductId || !Number.isFinite(quantity)) {
          return line;
        }
        const rounded = line.unit === 'PIECE' ? Math.round(quantity) : Math.round(quantity * 1000) / 1000;
        return { ...line, quantity: Math.min(999, Math.max(step(line.unit), rounded)) };
      }),
    });
  }

  /**
   * Quita un renglón; si era el último, vacía el carrito.
   * @param stallProductId oferta del renglón.
   */
  remove(stallProductId: number): void {
    const lines = this.lines().filter((line) => line.stallProductId !== stallProductId);
    this.save(lines.length > 0 ? { ...this.state(), lines } : empty);
  }

  /** Vacía el carrito. */
  clear(): void {
    this.save(empty);
  }

  /**
   * Pone los precios actuales y quita lo que ya no hay.
   * @param offers ofertas vigentes del mercado.
   */
  refresh(offers: Offer[]): void {
    const current = new Map(offers.filter((offer) => offer.available).map((offer) => [offer.id, offer]));
    const lines = this.lines().flatMap((line) => {
      const offer = current.get(line.stallProductId);
      return offer ? [{ ...line, price: offer.price }] : [];
    });
    this.save(lines.length > 0 ? { ...this.state(), lines } : empty);
  }

  /**
   * Actualiza el carrito y lo guarda en el navegador.
   * @param state carrito nuevo.
   */
  private save(state: CartState): void {
    this.state.set(state);
    if (this.inBrowser) {
      localStorage.setItem(storageKey, JSON.stringify(state));
    }
  }

  /**
   * Recupera el carrito guardado.
   * @returns el carrito, o uno vacío si no hay o está dañado.
   */
  private restore(): CartState {
    if (!this.inBrowser) {
      return empty;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as CartState | null;
      return saved && Array.isArray(saved.lines) ? saved : empty;
    } catch {
      return empty;
    }
  }
}
