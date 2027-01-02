import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminApi, User } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { Stall } from '../../core/ShopApi';

@Component({
  selector: 'app-stall-members',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './StallMembers.html',
})
export class StallMembers {
  private readonly api = inject(AdminApi);

  readonly stalls = input.required<Stall[]>();

  protected readonly stallId = signal<number | null>(null);
  private readonly ids = signal<number[]>([]);
  private readonly users = signal<User[]>([]);
  protected readonly problem = signal('');
  protected readonly adding = signal(false);

  protected readonly members = computed(() =>
    this.ids().map((id) => ({ id, name: this.users().find((user) => user.id === id)?.name ?? `Usuario ${id}` })),
  );
  protected readonly workers = computed(() =>
    this.users().filter((user) => user.roles.includes('WORKER') && !this.ids().includes(user.id)),
  );

  /** Carga los usuarios. */
  constructor() {
    this.api.allUsers().subscribe({
      next: (users) => this.users.set(users),
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /**
   * Cambia el local que se está viendo.
   * @param value id elegido, o vacío.
   */
  protected choose(value: string): void {
    this.stallId.set(value ? Number(value) : null);
    this.ids.set([]);
    this.problem.set('');
    this.load();
  }

  /** Abre la ventana para agregar a alguien. */
  protected open(): void {
    this.problem.set('');
    this.adding.set(true);
  }

  /**
   * Asigna al trabajador elegido.
   * @param value id del usuario.
   */
  protected add(value: string): void {
    if (value) {
      this.run(this.api.addMember(this.stallId()!, Number(value)));
    }
  }

  /**
   * Quita a alguien del local.
   * @param userId id del usuario.
   */
  protected remove(userId: number): void {
    this.run(this.api.removeMember(this.stallId()!, userId));
  }

  /** Pide quién atiende el local elegido. */
  private load(): void {
    const id = this.stallId();
    if (id) {
      this.api.members(id).subscribe({
        next: (ids) => this.ids.set(ids),
        error: (error: unknown) => this.problem.set(errorMessage(error)),
      });
    }
  }

  /**
   * Ejecuta una acción y recarga la lista.
   * @param request petición.
   */
  private run(request: Observable<void>): void {
    this.problem.set('');
    request.subscribe({
      next: () => {
        this.adding.set(false);
        this.load();
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }
}
