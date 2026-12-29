import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { orderPageSize, partNames } from '../../core/OrderApi';
import { poll } from '../../core/Poll';
import { StallApi, StallOrder } from '../../core/StallApi';

@Component({
  selector: 'app-stall-orders',
  imports: [CurrencyPipe, DatePipe, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './StallOrders.html',
})
export class StallOrders {
  private readonly api = inject(StallApi);
  protected readonly partNames = { ...partNames, PENDING: 'Por aceptar' };

  protected readonly orders = signal<StallOrder[] | null>(null);
  protected readonly more = signal(false);
  protected readonly problem = signal('');
  protected readonly sending = signal(false);
  protected readonly rejecting = signal<StallOrder | null>(null);
  /** Aparte del aviso general, que la consulta periódica borra. */
  protected readonly reasonProblem = signal('');
  protected readonly waiting = computed(() => this.orders()?.filter((order) => this.actionable(order) && order.status === 'PENDING').length ?? 0);
  private pages = 1;

  constructor() {
    this.load();
    poll(() => this.load());
  }

  protected actionable(order: StallOrder): boolean {
    return !['DELIVERED', 'CANCELLED', 'PICKED_UP'].includes(order.orderStatus);
  }

  protected amount(order: StallOrder): number {
    return order.items.reduce((sum, item) => sum + Math.round(item.unitPrice * item.quantity * 100), 0) / 100;
  }

  protected load(): void {
    forkJoin(Array.from({ length: this.pages }, (_, page) => this.api.orders(page))).subscribe({
      next: (found) => {
        this.orders.set(found.flat());
        this.more.set(found[found.length - 1].length === orderPageSize);
        this.problem.set('');
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  protected showMore(): void {
    this.pages++;
    this.load();
  }

  protected accept(order: StallOrder): void {
    this.act(this.api.accept(order.id));
  }

  protected ready(order: StallOrder): void {
    this.act(this.api.ready(order.id));
  }

  protected openReject(order: StallOrder): void {
    this.reasonProblem.set('');
    this.rejecting.set(order);
  }

  protected reject(order: StallOrder, reason: string): void {
    if (!reason.trim()) {
      this.reasonProblem.set('Escribe el motivo.');
      return;
    }
    this.act(this.api.reject(order.id, reason.trim()));
  }

  private act(request: Observable<StallOrder>): void {
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.rejecting.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
        this.rejecting.set(null);
      },
    });
  }
}
