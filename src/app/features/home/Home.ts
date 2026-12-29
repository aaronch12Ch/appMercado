import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Session } from '../../core/Session';
import { ShopApi } from '../../core/ShopApi';
import { MarketPreview } from './MarketPreview';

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
}
