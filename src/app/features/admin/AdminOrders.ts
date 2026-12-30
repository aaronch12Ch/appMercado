import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { Order, OrderApi, orderPageSize, refundDue, statusNames } from '../../core/OrderApi';
import { PaymentApi } from '../../core/PaymentApi';

@Component({
  selector: 'app-admin-orders',
  imports: [CurrencyPipe, DatePipe, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem() && !cancelling()) {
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
          @if (order.paymentMethod === 'TRANSFER') {
            <p class="text-sm font-bold">
              Transferencia ·
              {{ order.paid ? 'pago confirmado' : order.paymentReported ? 'el cliente dice que ya pagó' : 'sin pagar' }}
            </p>
          }
          @if (refundDue(order) > 0) {
            <p class="text-sm text-chile-700">Devolver al cliente {{ refundDue(order) | currency: 'MXN' : 'symbol-narrow' }}</p>
          }
          @if (order.paymentMethod === 'TRANSFER' && !order.paid && order.status === 'PLACED') {
            @if (confirming() === order.id) {
              <p class="mt-2 text-sm">¿Ya ves en tu banco el depósito con el concepto «Pedido {{ order.id }}»?</p>
              <div class="mt-2 flex flex-wrap items-center gap-4">
                <button type="button" class="button" [disabled]="sending()" (click)="confirm(order.id)">Sí, confirmar pago</button>
                <button type="button" class="link" (click)="confirming.set(null)">No</button>
              </div>
            } @else {
              <button type="button" class="button mt-2 mr-4" (click)="confirming.set(order.id)">Confirmar pago</button>
            }
          }
          @if (order.status !== 'DELIVERED' && order.status !== 'CANCELLED') {
            <button type="button" class="link" (click)="open(order.id)">Cancelar…</button>
          }
        </li>
      } @empty {
        <li class="text-muted">No hay pedidos.</li>
      }
    </ul>
    @if (cancelling(); as id) {
      <app-dialog [heading]="'Cancelar el pedido ' + id" (dismissed)="close()">
        <label class="label" for="reason">Motivo de la cancelación</label>
        <input #reason id="reason" class="field" maxlength="255" />
        @if (problem()) {
          <p class="alert mt-3" role="alert">{{ problem() }}</p>
        }
        <div class="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" class="button button-accent" [disabled]="sending()" (click)="cancel(id, reason.value)">
            Cancelar pedido
          </button>
          <button type="button" class="link" (click)="close()">Volver</button>
        </div>
      </app-dialog>
    }
    @if (more()) {
      <button type="button" class="button button-light mt-4" (click)="showMore()">Ver más</button>
    }
  `,
})
export class AdminOrders {
  private readonly api = inject(OrderApi);
  private readonly payments = inject(PaymentApi);
  protected readonly names = statusNames;
  protected readonly refundDue = refundDue;
  protected readonly confirming = signal<number | null>(null);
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

  protected confirm(id: number): void {
    this.sending.set(true);
    this.problem.set('');
    this.payments.confirm(id).subscribe({
      next: () => {
        this.sending.set(false);
        this.confirming.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.confirming.set(null);
        this.problem.set(errorMessage(error));
        this.load();
      },
    });
  }

  protected showMore(): void {
    this.pages++;
    this.load();
  }

  protected open(id: number): void {
    this.problem.set('');
    this.cancelling.set(id);
  }

  protected close(): void {
    this.problem.set('');
    this.cancelling.set(null);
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
