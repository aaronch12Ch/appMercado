import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { Order, OrderApi, orderPageSize, statusNames } from '../../core/OrderApi';

@Component({
  selector: 'app-orders',
  imports: [RouterLink, CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-2xl">
      <h1 class="title">Mis pedidos</h1>
      <ul class="grid gap-3">
        @for (order of orders(); track order.id) {
          <li>
            <a class="block rounded-2xl border border-line bg-white p-4" [routerLink]="['/pedidos', order.id]">
              <span class="flex justify-between gap-3 font-bold">
                <span>Pedido {{ order.id }}</span>
                <span class="shrink-0 whitespace-nowrap">{{ order.total | currency: 'MXN' : 'symbol-narrow' }}</span>
              </span>
              <span class="block text-muted">{{ order.createdAt | date: 'd/M/yyyy, h:mm a' }}</span>
              <span class="block font-semibold text-leaf-700">
                {{ names[order.status] }}{{ order.decisionPending ? ' · Necesita tu respuesta' : '' }}
              </span>
            </a>
          </li>
        }
      </ul>
      @if (loading()) {
        <p role="status">Cargando…</p>
      } @else if (problem()) {
        <p class="alert mt-4" role="alert">{{ problem() }}</p>
        <button type="button" class="button mt-3" (click)="load()">Intentar de nuevo</button>
      } @else if (orders().length === 0) {
        <p>Todavía no tienes pedidos.</p>
        <a class="button mt-4" routerLink="/">Elegir un mercado</a>
      } @else if (more()) {
        <button type="button" class="button button-light mt-4" (click)="load()">Ver más</button>
      }
    </section>
  `,
})
export class Orders {
  private readonly api = inject(OrderApi);
  protected readonly names = statusNames;
  protected readonly orders = signal<Order[]>([]);
  protected readonly loading = signal(false);
  protected readonly more = signal(false);
  protected readonly problem = signal('');
  private page = 0;

  /** Carga los primeros pedidos. */
  constructor() {
    this.load();
  }

  /** Agrega la siguiente página de pedidos. */
  protected load(): void {
    this.loading.set(true);
    this.problem.set('');
    this.api.list(this.page).subscribe({
      next: (found) => {
        this.page++;
        this.orders.update((list) => [...list, ...found]);
        this.more.set(found.length === orderPageSize);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.problem.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }
}
