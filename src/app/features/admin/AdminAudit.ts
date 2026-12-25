import { DatePipe, JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AdminApi, AuditEntry, AuditFilters, auditPageSize } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';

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
};

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe, JsonPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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

    @if (problem()) {
      <p class="alert mt-3" role="alert">{{ problem() }}</p>
    }
    <ul class="mt-4 grid grid-cols-1 gap-3">
      @for (entry of entries(); track entry.id) {
        <li class="rounded-2xl border border-line bg-white p-4">
          <p class="font-bold">{{ entityName(entry.entity) }} {{ entry.entityId }} · {{ actionName(entry.action) }}</p>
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
  protected readonly entityOptions = Object.entries(entities);
  protected readonly actionOptions = Object.entries(actions);
  protected readonly entries = signal<AuditEntry[]>([]);
  protected readonly more = signal(false);
  protected readonly problem = signal('');
  private filters: AuditFilters = { entity: '', action: '', from: '', to: '' };
  private page = 0;

  constructor() {
    this.load();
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
