import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { AdminApi } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Market, ShopApi, Stall, Zone } from '../../core/ShopApi';
import { Field, RecordList, Values } from './RecordList';
import { StallMembers } from './StallMembers';
import { StallPapers } from './StallPapers';

type VersionedStall = Stall & { version: number };

@Component({
  selector: 'app-admin-places',
  imports: [RecordList, StallMembers, StallPapers],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './AdminPlaces.html',
})
export class AdminPlaces {
  private readonly api = inject(AdminApi);
  private readonly shop = inject(ShopApi);

  protected readonly zones = signal<Zone[]>([]);
  protected readonly markets = signal<Market[]>([]);
  protected readonly stalls = signal<VersionedStall[]>([]);
  protected readonly marketId = signal<number | null>(null);
  protected readonly problem = signal('');
  protected readonly chosen = computed(() => this.markets().filter((market) => market.id === this.marketId()));

  protected readonly zoneFields: Field[] = [
    { name: 'name', label: 'Nombre', type: 'text' },
    { name: 'deliveryFee', label: 'Envío base', type: 'number' },
    { name: 'includedKm', label: 'Kilómetros incluidos', type: 'number', optional: true },
    { name: 'feePerKm', label: 'Extra por kilómetro', type: 'number', optional: true },
  ];
  protected readonly marketFields = computed<Field[]>(() => [
    { name: 'zoneId', label: 'Zona', type: 'select', options: this.zones().map((zone) => ({ value: zone.id, label: zone.name })) },
    { name: 'name', label: 'Nombre', type: 'text' },
    { name: 'address', label: 'Dirección', type: 'text' },
    { name: 'location', label: 'Ubicación', type: 'location', optional: true },
    { name: 'photos', label: 'Fotos para la portada', type: 'images', max: 5, optional: true },
  ]);
  protected readonly stallFields: Field[] = [
    { name: 'name', label: 'Nombre', type: 'text' },
    { name: 'number', label: 'Número de puesto', type: 'text' },
    { name: 'imageUrl', label: 'Foto', type: 'image', optional: true },
    { name: 'imageUrl2', label: 'Segunda foto', type: 'image', optional: true },
  ];

  protected readonly describeZone = (zone: Zone) => `${zone.name} · envío $${zone.deliveryFee} hasta ${zone.includedKm} km, luego $${zone.feePerKm} por km`;
  protected readonly describeMarket = (market: Market) => `${market.name} · ${market.address}${market.latitude == null ? ' · sin ubicación' : ''}`;
  protected readonly describeStall = (stall: Stall) => `${stall.name} · local ${stall.number}`;

  protected readonly saveZone = (zone: Zone | null, values: Values) => this.api.save('zones', zone?.id ?? null, values);
  protected readonly removeZone = (zone: Zone) => this.api.remove('zones', zone.id);
  protected readonly saveMarket = (market: Market | null, values: Values) =>
    this.api.save('markets', market?.id ?? null, values);
  protected readonly removeMarket = (market: Market) => this.api.remove('markets', market.id);
  // La versión evita pisar el cambio que otra persona hizo mientras tanto.
  protected readonly saveStall = (stall: VersionedStall | null, values: Values) =>
    this.api.save('stalls', stall?.id ?? null, { ...values, marketId: this.marketId(), version: stall?.version ?? null });
  protected readonly removeStall = (stall: Stall) => this.api.remove('stalls', stall.id);

  /** Carga zonas y mercados. */
  constructor() {
    this.load();
  }

  /** Vuelve a pedir zonas y mercados. */
  protected load(): void {
    forkJoin({ zones: this.shop.zones(), markets: this.shop.markets() }).subscribe({
      next: ({ zones, markets }) => {
        this.zones.set(zones);
        this.markets.set(markets);
        this.problem.set('');
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /**
   * Cambia el mercado cuyos locales se muestran.
   * @param value id elegido, o vacío.
   */
  protected choose(value: string): void {
    this.marketId.set(value ? Number(value) : null);
    this.stalls.set([]);
    this.loadStalls();
  }

  /** Pide los locales del mercado elegido. */
  protected loadStalls(): void {
    const id = this.marketId();
    if (id) {
      this.shop.stalls(id).subscribe({
        next: (stalls) => this.stalls.set(stalls as VersionedStall[]),
        error: (error: unknown) => this.problem.set(errorMessage(error)),
      });
    }
  }
}
