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
  templateUrl: './AdminOrders.html',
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

  /** Carga los pedidos. */
  constructor() {
    this.load();
  }

  /** Pide de nuevo todas las páginas que se están mostrando. */
  protected load(): void {
    forkJoin(Array.from({ length: this.pages }, (_, page) => this.api.list(page))).subscribe({
      next: (found) => {
        this.orders.set(found.flat());
        this.more.set(found[found.length - 1].length === orderPageSize);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /**
   * Confirma que llegó la transferencia de un pedido.
   * @param id id del pedido.
   */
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

  /** Muestra una página más. */
  protected showMore(): void {
    this.pages++;
    this.load();
  }

  /**
   * Abre la ventana para cancelar un pedido.
   * @param id id del pedido.
   */
  protected open(id: number): void {
    this.problem.set('');
    this.cancelling.set(id);
  }

  /** Cierra la ventana de cancelación. */
  protected close(): void {
    this.problem.set('');
    this.cancelling.set(null);
  }

  /**
   * Cancela un pedido; el motivo es obligatorio.
   * @param id id del pedido.
   * @param reason motivo.
   */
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
