import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { ShopApi } from '../../core/ShopApi';

const shownProducts = 8;
const shownStalls = 3;

/** Lo que se vende en un mercado y algunos de sus locales, para la portada. */
@Component({
  selector: 'app-market-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './MarketPreview.html',
})
export class MarketPreview {
  private readonly api = inject(ShopApi);
  readonly marketId = input.required<number>();

  protected readonly data = rxResource({
    params: () => this.marketId(),
    stream: ({ params }) => forkJoin({ stalls: this.api.stalls(params), offers: this.api.offers(params) }),
  });

  protected readonly products = computed(() => {
    if (!this.data.hasValue()) {
      return { names: '', more: 0 };
    }
    const { offers, stalls } = this.data.value();
    // Un local que aún no se muestra tampoco anuncia sus productos.
    const shown = new Set(stalls.map((stall) => stall.id));
    const names = [...new Set(offers.filter((offer) => offer.available && shown.has(offer.stallId)).map((offer) => offer.productName))];
    return { names: names.slice(0, shownProducts).join(', '), more: Math.max(0, names.length - shownProducts) };
  });

  /** Primero los locales que tienen fotos. */
  protected readonly stalls = computed(() => {
    if (!this.data.hasValue()) {
      return [];
    }
    return this.data
      .value()
      .stalls.map((stall) => ({ ...stall, photos: [stall.imageUrl, stall.imageUrl2].filter((url): url is string => !!url) }))
      .sort((a, b) => b.photos.length - a.photos.length)
      .slice(0, shownStalls);
  });
}
