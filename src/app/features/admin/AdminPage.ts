import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AdminAudit } from './AdminAudit';
import { AdminCatalog } from './AdminCatalog';
import { AdminOrders } from './AdminOrders';
import { AdminPayments } from './AdminPayments';
import { AdminPlaces } from './AdminPlaces';
import { AdminUsers } from './AdminUsers';

type Tab = 'places' | 'catalog' | 'users' | 'orders' | 'payments' | 'audit';

@Component({
  selector: 'app-admin-page',
  imports: [AdminPlaces, AdminCatalog, AdminUsers, AdminOrders, AdminPayments, AdminAudit],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-2xl wrap-anywhere">
      <h1 class="title">Administración</h1>
      <nav class="mb-4 flex flex-wrap gap-2" aria-label="Secciones de administración">
        @for (item of tabs; track item.id) {
          <button type="button" class="chip" [attr.aria-pressed]="tab() === item.id" (click)="tab.set(item.id)">
            {{ item.name }}
          </button>
        }
      </nav>
      @switch (tab()) {
        @case ('places') {
          <app-admin-places />
        }
        @case ('catalog') {
          <app-admin-catalog />
        }
        @case ('users') {
          <app-admin-users />
        }
        @case ('orders') {
          <app-admin-orders />
        }
        @case ('payments') {
          <app-admin-payments />
        }
        @case ('audit') {
          <app-admin-audit />
        }
      }
    </section>
  `,
})
export class AdminPage {
  protected readonly tabs: { id: Tab; name: string }[] = [
    { id: 'places', name: 'Lugares' },
    { id: 'catalog', name: 'Catálogo' },
    { id: 'users', name: 'Usuarios' },
    { id: 'orders', name: 'Pedidos' },
    { id: 'payments', name: 'Pagos' },
    { id: 'audit', name: 'Historial' },
  ];
  protected readonly tab = signal<Tab>('places');
}
