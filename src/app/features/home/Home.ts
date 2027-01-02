import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Session } from '../../core/Session';
import { ShopApi } from '../../core/ShopApi';
import { MarketPreview } from './MarketPreview';

/** Cuántas de las seis columnas ocupa cada foto, para que ninguna cantidad (de 1 a 5) deje huecos. */
const photoSpans = [
  [6],
  [3, 3],
  [6, 3, 3],
  [3, 3, 3, 3],
  [3, 3, 2, 2, 2],
];
// Las clases van escritas completas: Tailwind no genera las que se arman al vuelo.
const spanClasses: Record<number, string> = { 2: 'col-span-2', 3: 'col-span-3', 6: 'col-span-6' };

@Component({
  selector: 'app-home',
  imports: [RouterLink, CurrencyPipe, MarketPreview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Home.html',
})
export class Home {
  private readonly api = inject(ShopApi);
  protected readonly session = inject(Session);

  protected readonly data = rxResource({
    stream: () => forkJoin({ zones: this.api.zones(), markets: this.api.markets() }),
  });

  /** Solo las zonas que ya tienen algún mercado. */
  protected readonly zones = computed(() => {
    if (!this.data.hasValue()) {
      return [];
    }
    const { zones, markets } = this.data.value();
    return zones
      .map((zone) => ({ ...zone, markets: markets.filter((market) => market.zoneId === zone.id) }))
      .filter((zone) => zone.markets.length > 0);
  });

  /**
   * @param count cuántas fotos hay.
   * @param index posición de la foto.
   * @returns la clase que dice cuántas columnas ocupa.
   */
  protected spanOf(count: number, index: number): string {
    return spanClasses[photoSpans[count - 1]?.[index] ?? 2];
  }
}
