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
  templateUrl: './AdminAudit.html',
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

  /** Carga la primera página del historial y los nombres de productos. */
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

  /**
   * Con el nombre de lo que cambió; si no se conoce, con su número.
   * @param entry cambio del historial.
   * @returns su título con el nombre de lo que cambió, o su número si no se conoce.
   */
  protected title(entry: AuditEntry): string {
    const value = (entry.newValue ?? entry.oldValue) as { name?: string; product_id?: number; quality?: string } | null;
    const product = value?.product_id ? this.products().get(value.product_id) : undefined;
    const name = product ? `${product} (${value?.quality === 'SECOND' ? 'segunda' : 'primera'})` : value?.name;
    return `${this.entityName(entry.entity)} ${name ? '· ' + name : entry.entityId}`;
  }

  /**
   * @param entity tipo en el servidor.
   * @returns su nombre en español.
   */
  protected entityName(entity: string): string {
    return entities[entity] ?? entity;
  }

  /**
   * @param action acción en el servidor.
   * @returns su nombre en español.
   */
  protected actionName(action: string): string {
    return actions[action] ?? action;
  }

  /**
   * Busca con los filtros elegidos, desde la primera página.
   * @param event envío del formulario.
   * @param entity tipo.
   * @param action acción.
   * @param from día inicial.
   * @param to día final.
   */
  protected search(event: Event, entity: string, action: string, from: string, to: string): void {
    event.preventDefault();
    this.filters = { entity, action, from, to };
    this.page = 0;
    this.entries.set([]);
    this.load();
  }

  /** Agrega la siguiente página del historial. */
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
