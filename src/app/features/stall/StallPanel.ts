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
  templateUrl: './StallPanel.html',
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

  /** Carga el local de quien entró. */
  constructor() {
    this.load();
  }

  /** Pide el local. */
  protected load(): void {
    this.problem.set('');
    this.api.mine().subscribe({
      next: (stall) => this.stall.set(stall),
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /**
   * Abre o cierra el local.
   * @param stall local.
   */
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
