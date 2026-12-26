import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Order, OrderApi, orderPageSize, statusNames } from '../../core/OrderApi';

@Component({
  selector: 'app-admin-orders',
  imports: [CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem()) {
      <p class="alert mb-3" role="alert">{{ problem() }}</p>
    }
    <ul class="grid grid-cols-1 gap-3">
      @for (order of orders(); track order.id) {
        <li class="rounded-2xl border border-line bg-white p-4">
          <p class="flex justify-between gap-3 font-bold">
            <span>Pedido {{ order.id }} · {{ names[order.status] }}</span>
            <span class="shrink-0 whitespace-nowrap">{{ order.total | currency: 'MXN' : 'symbol-narrow' }}</span>
          </p>
          <p class="text-sm text-muted">{{ order.createdAt | date: 'd/M/yyyy, h:mm a' }} · {{ order.deliveryAddress }}</p>
          @if (order.cancelReason) {
            <p class="text-sm">{{ order.cancelReason }}</p>
          }
          @if (order.status !== 'DELIVERED' && order.status !== 'CANCELLED') {
            @if (cancelling() === order.id) {
              <label class="label" [for]="'reason' + order.id">Motivo de la cancelación</label>
              <input #reason class="field" maxlength="255" [id]="'reason' + order.id" />
              <button type="button" class="button button-accent mt-2" [disabled]="sending()" (click)="cancel(order.id, reason.value)">
                Cancelar pedido
              </button>
            } @else {
              <button type="button" class="link" (click)="cancelling.set(order.id)">Cancelar…</button>
            }
          }
        </li>
      } @empty {
        <li class="text-muted">No hay pedidos.</li>
      }
    </ul>
    @if (more()) {
      <button type="button" class="button button-light mt-4" (click)="showMore()">Ver más</button>
    }
  `,
})
export class AdminOrders {
  private readonly api = inject(OrderApi);
  protected readonly names = statusNames;
  protected readonly orders = signal<Order[]>([]);
  protected readonly more = signal(false);
  protected readonly cancelling = signal<number | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  private pages = 1;

  constructor() {
    this.load();
  }

  protected load(): void {
    forkJoin(Array.from({ length: this.pages }, (_, page) => this.api.list(page))).subscribe({
      next: (found) => {
        this.orders.set(found.flat());
        this.more.set(found[found.length - 1].length === orderPageSize);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  protected showMore(): void {
    this.pages++;
    this.load();
  }

  protected cancel(id: number, reason: string): void {
    if (!reason.trim()) {
      this.problem.set('Escribe el motivo.');
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.api.cancel(id, reason.trim()).subscribe({
      next: () => {
        this.sending.set(false);
        this.cancelling.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
      },
    });
  }
}
