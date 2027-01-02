import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Cart, CartLine, lineCents, step } from '../../core/Cart';
import { Quote, quote } from '../../core/DeliveryFee';
import { Coordinates, MapMarker, MapView } from '../../core/MapView';
import { OrderApi, PaymentMethod, Reward } from '../../core/OrderApi';
import { PaymentApi } from '../../core/PaymentApi';
import { Session } from '../../core/Session';
import { ShopApi } from '../../core/ShopApi';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, CurrencyPipe, MapView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './CartPage.html',
})
export class CartPage {
  private readonly shop = inject(ShopApi);
  private readonly orders = inject(OrderApi);
  private readonly router = inject(Router);
  private readonly payments = inject(PaymentApi);
  private readonly view = inject(DOCUMENT).defaultView;
  protected readonly cart = inject(Cart);
  protected readonly session = inject(Session);

  protected readonly isClient = computed(() => this.session.current()?.roles.includes('CLIENT') ?? false);

  protected readonly address = signal('');
  protected readonly point = signal<Coordinates | null>(null);
  protected readonly locating = signal(false);
  protected readonly markers = computed<MapMarker[]>(() => {
    const point = this.point();
    return point ? [{ ...point, kind: 'destination', label: 'Entrega' }] : [];
  });
  protected readonly rewardId = signal<number | null>(null);
  protected readonly method = signal<PaymentMethod>('CASH');
  private readonly account = rxResource({
    params: () => this.isClient() || undefined,
    stream: () => this.payments.account().pipe(catchError(() => of(null))),
  });
  protected readonly takesTransfers = computed(() => this.account.hasValue() && !!this.account.value());
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  private readonly delivery = rxResource({
    params: () => this.cart.market()?.id,
    stream: ({ params: id }) =>
      forkJoin({ market: this.shop.market(id), zones: this.shop.zones() }).pipe(
        map(({ market, zones }) => ({ market, zone: zones.find((zone) => zone.id === market.zoneId) })),
      ),
  });

  protected readonly shipping = computed<Quote>(() => {
    const data = this.delivery.hasValue() ? this.delivery.value() : undefined;
    return data?.zone ? quote(data.market, data.zone, this.point()) : { fee: null, distance: null };
  });

  /** El mercado cobra por distancia: sin el punto no hay precio. */
  protected readonly needsPoint = computed(() => this.delivery.hasValue() && this.delivery.value()?.market.latitude != null);

  // Cambia solo al entrar o salir un local, no con cada cantidad.
  private readonly stallIds = computed(() =>
    [...new Set(this.cart.lines().map((line) => line.stallId))].sort((a, b) => a - b).join(','),
  );

  private readonly rewardData = rxResource({
    params: () => (this.isClient() && this.stallIds() ? this.stallIds() : undefined),
    stream: ({ params: ids }) =>
      forkJoin({
        balances: this.orders.balances().pipe(catchError(() => of([]))),
        // Un local sin plan de premios responde 404.
        programs: forkJoin(
          ids.split(',').map((id) => this.orders.program(Number(id)).pipe(catchError(() => of(null)))),
        ),
      }),
  });

  protected readonly rewards = computed<(Reward & { stallName: string })[]>(() => {
    if (!this.rewardData.hasValue()) {
      return [];
    }
    const { balances, programs } = this.rewardData.value();
    const points = new Map(balances.map((entry) => [entry.stallId, entry.balance]));
    const names = new Map(this.cart.lines().map((line) => [line.stallId, line.stallName]));
    return programs.flatMap((program) =>
      program?.active
        ? program.rewards
            .filter((reward) => reward.active && reward.pointsCost <= (points.get(reward.stallId) ?? 0))
            .map((reward) => ({ ...reward, stallName: names.get(reward.stallId) ?? '' }))
        : [],
    );
  });

  protected readonly reward = computed(() => this.rewards().find((item) => item.id === this.rewardId()) ?? null);

  /** El premio no descuenta más de lo que se compra en su local. */
  protected readonly discount = computed(() => {
    const reward = this.reward();
    if (!reward) {
      return 0;
    }
    const cents = this.cart
      .lines()
      .filter((line) => line.stallId === reward.stallId)
      .reduce((sum, line) => sum + lineCents(line), 0);
    return Math.min(reward.discount, cents / 100);
  });

  protected readonly total = computed(() =>
    this.shipping().fee === null ? null : this.cart.subtotal() + this.shipping().fee! - this.discount(),
  );

  private lastRequest = { content: '', id: '' };

  /**
   * @param line renglón del carrito.
   * @returns su importe en pesos.
   */
  protected amount(line: CartLine): number {
    return lineCents(line) / 100;
  }

  /**
   * Sube o baja un paso la cantidad.
   * @param line renglón.
   * @param direction 1 sube, -1 baja.
   */
  protected change(line: CartLine, direction: 1 | -1): void {
    this.cart.setQuantity(line.stallProductId, line.quantity + direction * step(line.unit));
  }

  /**
   * Toma la cantidad escrita a mano.
   * @param line renglón.
   * @param input caja de texto.
   */
  protected type(line: CartLine, input: HTMLInputElement): void {
    this.cart.setQuantity(line.stallProductId, input.value === '' ? line.quantity : Number(input.value));
    // Muestra lo que de verdad quedó, por si se ajustó.
    input.value = String(this.cart.lines().find((item) => item.stallProductId === line.stallProductId)?.quantity);
  }

  /** Usa la ubicación del equipo como punto de entrega. */
  protected locate(): void {
    const geolocation = this.view?.navigator.geolocation;
    if (!geolocation) {
      this.problem.set('Este equipo no puede dar su ubicación. Marca el punto en el mapa.');
      return;
    }
    this.locating.set(true);
    this.problem.set('');
    geolocation.getCurrentPosition(
      ({ coords }) => {
        this.point.set({ latitude: coords.latitude, longitude: coords.longitude });
        this.locating.set(false);
      },
      () => {
        this.problem.set('No pudimos leer tu ubicación. Marca el punto en el mapa.');
        this.locating.set(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  /**
   * Valida y envía el pedido; si cambiaron los precios, actualiza el carrito.
   * @param event envío del formulario.
   */
  protected submit(event: Event): void {
    event.preventDefault();
    const market = this.cart.market();
    const address = this.address().trim();
    if (!market) {
      return;
    }
    if (!address) {
      this.problem.set('Escribe la dirección de entrega.');
      return;
    }
    if (this.needsPoint() && !this.point()) {
      this.problem.set('Marca tu punto en el mapa para calcular el envío.');
      return;
    }
    const order = {
      marketId: market.id,
      address,
      items: this.cart.lines().map((line) => ({
        stallProductId: line.stallProductId,
        quantity: line.quantity,
        expectedPrice: line.price,
      })),
      rewardId: this.reward()?.id ?? null,
      ...this.point(),
      expectedDeliveryFee: this.shipping().fee,
      paymentMethod: this.takesTransfers() ? this.method() : ('CASH' as const),
    };
    // Reintentar el mismo pedido usa el mismo identificador, para no duplicarlo.
    const content = JSON.stringify(order);
    if (content !== this.lastRequest.content) {
      this.lastRequest = { content, id: crypto.randomUUID() };
    }
    this.sending.set(true);
    this.problem.set('');
    this.orders.place({ requestId: this.lastRequest.id, ...order }).subscribe({
      next: (placed) => {
        this.cart.clear();
        void this.router.navigate(['/pedidos', placed.id]);
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.shop.offers(market.id).subscribe({ next: (offers) => this.cart.refresh(offers), error: () => undefined });
          this.rewardData.reload();
          this.delivery.reload();
        }
      },
    });
  }
}
