import { CurrencyPipe, DOCUMENT, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Order, OrderApi, Point, partNames, statusNames } from '../../core/OrderApi';
import { ShopApi, Stall } from '../../core/ShopApi';

const refreshEvery = 15_000;

@Component({
  selector: 'app-order-page',
  imports: [RouterLink, CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './OrderPage.html',
})
export class OrderPage implements OnInit {
  private readonly api = inject(OrderApi);
  private readonly shop = inject(ShopApi);
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);

  /** Viene de la dirección: /pedidos/{id}. */
  readonly id = input.required<string>();

  protected readonly statusNames = statusNames;
  protected readonly partNames = partNames;

  protected readonly order = signal<Order | null>(null);
  protected readonly stalls = signal(new Map<number, Stall>());
  protected readonly position = signal<Point | null>(null);
  protected readonly problem = signal('');
  protected readonly sending = signal(false);
  protected readonly confirming = signal(false);

  protected readonly finished = computed(() => {
    const status = this.order()?.status;
    return status === 'DELIVERED' || status === 'CANCELLED';
  });

  protected readonly canCancel = computed(() => {
    const order = this.order();
    return !!order && !this.finished() && (order.status === 'PLACED' || order.decisionPending);
  });

  protected readonly mapLink = computed(() => {
    const point = this.position();
    return point && this.order()?.status === 'PICKED_UP'
      ? `https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=16/${point.latitude}/${point.longitude}`
      : null;
  });

  ngOnInit(): void {
    this.load();
    const timer = setInterval(() => {
      // No se consulta con la pestaña oculta ni cuando el pedido ya terminó.
      if (!this.document.hidden && !this.finished() && !this.sending()) {
        this.load();
      }
    }, refreshEvery);
    this.destroy.onDestroy(() => clearInterval(timer));
  }

  protected load(): void {
    this.api.order(Number(this.id())).subscribe({
      next: (order) => {
        this.show(order);
        this.problem.set('');
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  protected carryOn(): void {
    this.act(this.api.carryOn(Number(this.id())));
  }

  protected cancel(): void {
    this.act(this.api.cancel(Number(this.id())));
  }

  private act(request: Observable<Order>): void {
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: (order) => {
        this.show(order);
        this.sending.set(false);
        this.confirming.set(false);
      },
      error: (error: unknown) => {
        this.problem.set(errorMessage(error));
        this.sending.set(false);
        this.confirming.set(false);
      },
    });
  }

  private show(order: Order): void {
    this.order.set(order);
    if (this.stalls().size === 0) {
      // Sin los nombres la pantalla sigue sirviendo.
      this.shop.stalls(order.marketId).subscribe({
        next: (stalls) => this.stalls.set(new Map(stalls.map((stall) => [stall.id, stall]))),
        error: () => undefined,
      });
    }
    if (order.status === 'PICKED_UP') {
      this.api.location(order.id).subscribe({
        next: (point) => this.position.set(point),
        error: () => this.position.set(null),
      });
    }
  }
}
