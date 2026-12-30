import { DatePipe, JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AdminApi, AuditEntry, AuditFilters, auditPageSize } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Filters } from '../../core/Filters';
import { ShopApi } from '../../core/ShopApi';

const entities: Record<string, string> = {
  ZONE: 'Zona',
  MARKET: 'Mercado',
  STALL: 'Local',
  CATEGORY: 'Categoría',
  PRODUCT: 'Producto',
  PRICE: 'Precio',
  REWARD: 'Premio',
  REWARD_PROGRAM: 'Plan de puntos',
  ORDER: 'Pedido',
  USER: 'Usuario',
  PAYMENT_ACCOUNT: 'Cuenta de cobro',
};

const actions: Record<string, string> = {
  CREATED: 'Creado',
  UPDATED: 'Cambiado',
  DELETED: 'Eliminado',
  SAVED: 'Guardado',
  CANCELLED: 'Cancelado',
  INVITED: 'Invitado',
  ROLE_CHANGED: 'Cambio de rol',
  MEMBER_ADDED: 'Trabajador agregado',
  MEMBER_REMOVED: 'Trabajador quitado',
  AUTHORIZED: 'Autorizado',
  PAYMENT_CONFIRMED: 'Pago confirmado',
  DEPOSITED: 'Depositado',
  FEE_CHANGED: 'Cuota cambiada',
  FEE_PAID: 'Cuota pagada',
};

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe, JsonPipe, Filters],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-filters label="Filtrar">
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-2" (submit)="search($event, entity.value, action.value, from.value, to.value)">
      <label class="label">
        Qué
        <select #entity class="field mt-1 font-normal">
          <option value="">Todo</option>
          @for (item of entityOptions; track item[0]) {
            <option [value]="item[0]">{{ item[1] }}</option>
          }
        </select>
      </label>
      <label class="label">
        Acción
        <select #action class="field mt-1 font-normal">
          <option value="">Todas</option>
          @for (item of actionOptions; track item[0]) {
            <option [value]="item[0]">{{ item[1] }}</option>
          }
        </select>
      </label>
      <label class="label">Desde <input #from class="field mt-1 font-normal" type="date" /></label>
      <label class="label">Hasta <input #to class="field mt-1 font-normal" type="date" /></label>
      <button type="submit" class="button sm:col-span-2">Buscar</button>
    </form>
    </app-filters>

    @if (problem()) {
      <p class="alert mt-3" role="alert">{{ problem() }}</p>
    }
    <ul class="mt-4 grid grid-cols-1 gap-3">
      @for (entry of entries(); track entry.id) {
        <li class="rounded-2xl border border-line bg-white p-4">
          <p class="font-bold">{{ title(entry) }} · {{ actionName(entry.action) }}</p>
          <p class="text-sm text-muted">
            {{ entry.occurredAt | date: 'd/M/yyyy, h:mm a' }} · {{ entry.authorName ?? 'Sin nombre' }}
            {{ entry.authorEmail ? '(' + entry.authorEmail + ')' : '' }}
          </p>
          <details>
            <summary class="link">Ver cambios</summary>
            <p class="font-semibold">Antes</p>
            <pre class="overflow-x-auto text-sm">{{ entry.oldValue | json }}</pre>
            <p class="font-semibold">Después</p>
            <pre class="overflow-x-auto text-sm">{{ entry.newValue | json }}</pre>
          </details>
        </li>
      } @empty {
        <li class="text-muted">Sin movimientos.</li>
      }
    </ul>
    @if (more()) {
      <button type="button" class="button button-light mt-4" (click)="load()">Ver más</button>
    }
  `,
})
export class AdminAudit {
  private readonly api = inject(AdminApi);
  private readonly products = signal(new Map<number, string>());
  protected readonly entityOptions = Object.entries(entities);
  protected readonly actionOptions = Object.entries(actions);
  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly more = signal(false);
  protected readonly problem = signal('');
  private filters: AuditFilters = { entity: '', action: '', from: '', to: '' };
  private page = 0;

  constructor() {
    this.load();
    // Sin los nombres el historial sigue sirviendo.
    inject(ShopApi)
      .products()
      .subscribe({
        next: (products) => this.products.set(new Map(products.map((product) => [product.id, product.name]))),
        error: () => undefined,
      });
  }

  /** Con el nombre de lo que cambió; si no se conoce, con su número. */
  protected title(entry: AuditEntry): string {
    const value = (entry.newValue ?? entry.oldValue) as { name?: string; product_id?: number; quality?: string } | null;
    const product = value?.product_id ? this.products().get(value.product_id) : undefined;
    const name = product ? `${product} (${value?.quality === 'SECOND' ? 'segunda' : 'primera'})` : value?.name;
    return `${this.entityName(entry.entity)} ${name ? '· ' + name : entry.entityId}`;
  }

  protected entityName(entity: string): string {
    return entities[entity] ?? entity;
  }

  protected actionName(action: string): string {
    return actions[action] ?? action;
  }

  protected search(event: Event, entity: string, action: string, from: string, to: string): void {
    event.preventDefault();
    this.filters = { entity, action, from, to };
    this.page = 0;
    this.entries.set([]);
    this.load();
  }

  protected load(): void {
    this.problem.set('');
    this.api.audit(this.filters, this.page).subscribe({
      next: (found) => {
        this.page++;
        this.entries.update((list) => [...list, ...found]);
        this.more.set(found.length === auditPageSize);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }
}
