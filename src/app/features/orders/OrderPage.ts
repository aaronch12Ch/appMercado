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
import { MapMarker, MapView } from '../../core/MapView';
import { Order, OrderApi, Point, partNames, refundDue, statusNames } from '../../core/OrderApi';
import { PaymentAccount, PaymentApi } from '../../core/PaymentApi';
import { ShopApi, Stall } from '../../core/ShopApi';

const refreshEvery = 15_000;
const stages = ['Recibido', 'Preparando', 'En camino', 'Entregado'];
const stageOf = { PLACED: 0, PREPARING: 1, READY: 1, PICKED_UP: 2, DELIVERED: 3, CANCELLED: -1 };

@Component({
  selector: 'app-order-page',
  imports: [RouterLink, CurrencyPipe, DatePipe, MapView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './OrderPage.html',
})
export class OrderPage implements OnInit {
  private readonly api = inject(OrderApi);
  private readonly shop = inject(ShopApi);
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly payments = inject(PaymentApi);

  /** Viene de la dirección: /pedidos/{id}. */
  readonly id = input.required<string>();

  protected readonly statusNames = statusNames;
  protected readonly stages = stages;
  protected readonly stageOf = stageOf;
  protected readonly partNames = partNames;
  protected readonly refundDue = refundDue;
  protected readonly account = signal<PaymentAccount | null>(null);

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
    return (
      !!order &&
      !this.finished() &&
      (order.decisionPending || (order.status === 'PLACED' && !order.paid && !order.paymentReported))
    );
  });

  protected readonly courier = computed(() => (this.order()?.status === 'PICKED_UP' ? this.position() : null));

  protected readonly markers = computed<MapMarker[]>(() => {
    const order = this.order();
    if (!order || this.finished()) {
      return [];
    }
    const markers: MapMarker[] = [];
    if (order.deliveryLatitude != null && order.deliveryLongitude != null) {
      markers.push({
        kind: 'destination',
        label: 'Tu entrega',
        latitude: order.deliveryLatitude,
        longitude: order.deliveryLongitude,
      });
    }
    const courier = this.courier();
    if (courier) {
      markers.push({ kind: 'courier', label: 'Repartidor', latitude: courier.latitude, longitude: courier.longitude });
    }
    return markers;
  });

  /** Carga el pedido y lo vuelve a consultar cada 15 segundos. */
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

  /** Pide el estado actual del pedido. */
  protected load(): void {
    this.api.order(Number(this.id())).subscribe({
      next: (order) => {
        this.show(order);
        this.problem.set('');
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /** Continúa el pedido sin lo rechazado. */
  protected carryOn(): void {
    this.act(this.api.carryOn(Number(this.id())));
  }

  /** Avisa que ya se transfirió el pago. */
  protected report(): void {
    this.act(this.payments.report(Number(this.id())));
  }

  /**
   * Copia un texto (por ejemplo la CLABE).
   * @param text lo que se copia.
   */
  protected copy(text: string): void {
    void this.document.defaultView?.navigator.clipboard?.writeText(text);
  }

  /** Cancela el pedido. */
  protected cancel(): void {
    this.act(this.api.cancel(Number(this.id())));
  }

  /**
   * Ejecuta una acción sobre el pedido y muestra el resultado.
   * @param request petición.
   */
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

  /**
   * Muestra el pedido y pide lo que haga falta: locales, cuenta de cobro o ubicación del repartidor.
   * @param order pedido.
   */
  private show(order: Order): void {
    this.order.set(order);
    if (this.stalls().size === 0) {
      // Sin los nombres la pantalla sigue sirviendo.
      this.shop.stalls(order.marketId).subscribe({
        next: (stalls) => this.stalls.set(new Map(stalls.map((stall) => [stall.id, stall]))),
        error: () => undefined,
      });
    }
    if (order.paymentMethod === 'TRANSFER' && !order.paid && order.status === 'PLACED' && !this.account()) {
      this.payments.account().subscribe({
        next: (account) => this.account.set(account),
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
