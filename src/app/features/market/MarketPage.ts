import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, RESPONSE_INIT, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { forkJoin, tap } from 'rxjs';
import { Cart, maxLines } from '../../core/Cart';
import { Filters } from '../../core/Filters';
import { flyToCart } from '../../core/FlyToCart';
import { Session } from '../../core/Session';
import { Quality, ShopApi } from '../../core/ShopApi';
import { StallOffer, compare } from './Comparison';

@Component({
  selector: 'app-market-page',
  imports: [RouterLink, CurrencyPipe, Filters],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './MarketPage.html',
})
export class MarketPage {
  private readonly api = inject(ShopApi);
  private readonly title = inject(Title);
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  protected readonly cart = inject(Cart);
  protected readonly session = inject(Session);
  /** Para saber quién pide, solo un cliente con sesión puede agregar al carrito. */
  protected readonly canBuy = computed(() => this.session.current()?.roles.includes('CLIENT') ?? false);
  protected readonly added = signal('');
  protected readonly full = signal(false);
  protected readonly limit = maxLines;
  /** Producto que no se agregó porque el carrito es de otro mercado. */
  protected readonly otherMarket = signal<{ name: string; option: StallOffer } | null>(null);

  /** Viene de la dirección: /mercados/{id}. */
  readonly id = input.required<string>();

  protected readonly data = rxResource({
    params: () => Number(this.id()),
    stream: ({ params: id }) =>
      forkJoin({
        market: this.api.market(id),
        stalls: this.api.stalls(id),
        categories: this.api.categories(),
        offers: this.api.offers(id),
      }).pipe(tap(({ market }) => this.title.setTitle(`${market.name} · Mercapuerta`))),
  });

  protected readonly text = signal('');
  protected readonly categoryId = signal<number | null>(null);
  protected readonly quality = signal<Quality | null>(null);
  protected readonly stallId = signal<number | null>(null);

  protected readonly missing = computed(() => {
    const error = this.data.error();
    return error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400);
  });

  protected readonly categories = computed(() => {
    if (!this.data.hasValue()) {
      return [];
    }
    const { categories, offers } = this.data.value();
    const used = new Set(offers.map((offer) => offer.categoryId));
    return categories.filter((category) => used.has(category.id));
  });

  protected readonly products = computed(() => {
    if (!this.data.hasValue()) {
      return [];
    }
    const { offers, stalls } = this.data.value();
    return compare(offers, stalls, {
      text: this.text(),
      categoryId: this.categoryId(),
      quality: this.quality(),
      stallId: this.stallId(),
    });
  });

  /** Responde 404 desde el servidor si el mercado no existe. */
  constructor() {
    effect(() => {
      if (this.response && this.missing()) {
        this.response.status = 404;
      }
    });
  }

  /**
   * Agrega un producto al carrito y avisa el resultado.
   * @param name nombre del producto.
   * @param option oferta elegida y su local.
   * @param event clic, para animar desde ese botón.
   */
  protected add(name: string, option: StallOffer, event?: Event): void {
    if (!this.data.hasValue()) {
      return;
    }
    const { id, name: marketName } = this.data.value().market;
    const { offer, stall } = option;
    const added = this.cart.add(
      { id, name: marketName },
      {
        stallProductId: offer.id,
        stallId: stall.id,
        stallName: stall.name,
        productName: offer.productName,
        quality: offer.quality,
        unit: offer.unit,
        price: offer.price,
      },
    );
    this.full.set(false);
    this.added.set('');
    if (added) {
      this.otherMarket.set(null);
      this.added.set(`${name} agregado al carrito.`);
      if (event?.currentTarget instanceof Element) {
        flyToCart(event.currentTarget);
      }
    } else if (this.cart.market()?.id === id) {
      this.full.set(true);
    } else {
      this.otherMarket.set({ name, option });
    }
  }

  /** Vacía el carrito de otro mercado y agrega el producto pendiente. */
  protected replaceCart(): void {
    const pending = this.otherMarket();
    if (pending) {
      this.cart.clear();
      this.add(pending.name, pending.option);
    }
  }

  /** @param value categoría elegida, o vacío para todas. */
  protected chooseCategory(value: string): void {
    this.categoryId.set(value ? Number(value) : null);
  }

  /** @param value calidad elegida, o vacío para todas. */
  protected chooseQuality(value: string): void {
    this.quality.set(value === 'FIRST' || value === 'SECOND' ? value : null);
  }

  /**
   * Filtra por un local; si ya estaba, quita el filtro.
   * @param id id del local.
   */
  protected toggleStall(id: number): void {
    this.stallId.update((current) => (current === id ? null : id));
  }
}
