import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { errorMessage } from '../../core/ApiError';
import { Stall } from '../../core/ShopApi';
import { StallApi } from '../../core/StallApi';
import { StallOffers } from './StallOffers';
import { StallOrders } from './StallOrders';
import { StallRewards } from './StallRewards';

type Tab = 'orders' | 'offers' | 'rewards';

@Component({
  selector: 'app-stall-panel',
  imports: [StallOrders, StallOffers, StallRewards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-2xl wrap-anywhere">
      @if (stall(); as stall) {
        <h1 class="title mb-1">{{ stall.name }}</h1>
        <p class="text-muted">Local {{ stall.number }}</p>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
          <p class="font-bold">{{ stall.open ? 'Abierto: recibes pedidos' : 'Cerrado: no recibes pedidos' }}</p>
          <button type="button" class="button" [class.button-light]="stall.open" [disabled]="sending()" (click)="toggle(stall)">
            {{ stall.open ? 'Cerrar local' : 'Abrir local' }}
          </button>
        </div>

        <nav class="my-4 flex gap-2" aria-label="Secciones del local">
          @for (item of tabs; track item.id) {
            <button type="button" class="chip" [attr.aria-pressed]="tab() === item.id" (click)="tab.set(item.id)">
              {{ item.name }}
            </button>
          }
        </nav>

        @switch (tab()) {
          @case ('orders') {
            <app-stall-orders />
          }
          @case ('offers') {
            <app-stall-offers [stallId]="stall.id" />
          }
          @case ('rewards') {
            <app-stall-rewards [stallId]="stall.id" />
          }
        }
      } @else if (!problem()) {
        <p role="status">Cargando…</p>
      }
      @if (problem()) {
        <p class="alert mt-4" role="alert">{{ problem() }}</p>
        @if (!stall()) {
          <button type="button" class="button mt-3" (click)="load()">Intentar de nuevo</button>
        }
      }
    </section>
  `,
})
export class StallPanel {
  private readonly api = inject(StallApi);
  protected readonly tabs: { id: Tab; name: string }[] = [
    { id: 'orders', name: 'Pedidos' },
    { id: 'offers', name: 'Productos' },
    { id: 'rewards', name: 'Premios' },
  ];
  protected readonly tab = signal<Tab>('orders');
  protected readonly stall = signal<Stall | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  constructor() {
    this.load();
  }

  protected load(): void {
    this.problem.set('');
    this.api.mine().subscribe({
      next: (stall) => this.stall.set(stall),
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  protected toggle(stall: Stall): void {
    this.sending.set(true);
    this.problem.set('');
    this.api.setOpen(stall.id, !stall.open).subscribe({
      next: () => {
        this.stall.set({ ...stall, open: !stall.open });
        this.sending.set(false);
      },
      error: (error: unknown) => {
        this.problem.set(errorMessage(error));
        this.sending.set(false);
      },
    });
  }
}
