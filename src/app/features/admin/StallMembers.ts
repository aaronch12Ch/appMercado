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
  template: `
    <section class="mt-6 rounded-2xl border border-line bg-white p-4">
      <h2 class="font-display text-xl font-bold">Quién atiende cada local</h2>
      <label class="label">
        Local
        <select #stall class="field mt-1 font-normal" (change)="choose(stall.value)">
          <option value="">Elige un local</option>
          @for (item of stalls(); track item.id) {
            <option [value]="item.id">{{ item.name }}</option>
          }
        </select>
      </label>
      @if (problem() && !adding()) {
        <p class="alert mt-3" role="alert">{{ problem() }}</p>
      }
      @if (stallId()) {
        <ul class="mt-2">
          @for (member of members(); track member.id) {
            <li class="flex items-center justify-between gap-3">
              <span>{{ member.name }}</span>
              <button type="button" class="link" (click)="remove(member.id)">Quitar</button>
            </li>
          } @empty {
            <li class="text-muted">Nadie todavía.</li>
          }
        </ul>
        <button type="button" class="button mt-3" (click)="open()">Agregar trabajador</button>
      }
      @if (adding()) {
        <app-dialog heading="Agregar trabajador" (dismissed)="adding.set(false)">
          <label class="label">
            Trabajador
            <select #worker class="field mt-1 font-normal">
              <option value="">Elige uno</option>
              @for (item of workers(); track item.id) {
                <option [value]="item.id">{{ item.name }} ({{ item.email }})</option>
              }
            </select>
          </label>
          @if (problem()) {
            <p class="alert mt-3" role="alert">{{ problem() }}</p>
          }
          <div class="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" class="button" (click)="add(worker.value)">Agregar</button>
            <button type="button" class="link" (click)="adding.set(false)">Cancelar</button>
          </div>
        </app-dialog>
      }
    </section>
  `,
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

  constructor() {
    this.api.allUsers().subscribe({
      next: (users) => this.users.set(users),
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  protected choose(value: string): void {
    this.stallId.set(value ? Number(value) : null);
    this.ids.set([]);
    this.problem.set('');
    this.load();
  }

  protected open(): void {
    this.problem.set('');
    this.adding.set(true);
  }

  protected add(value: string): void {
    if (value) {
      this.run(this.api.addMember(this.stallId()!, Number(value)));
    }
  }

  protected remove(userId: number): void {
    this.run(this.api.removeMember(this.stallId()!, userId));
  }

  private load(): void {
    const id = this.stallId();
    if (id) {
      this.api.members(id).subscribe({
        next: (ids) => this.ids.set(ids),
        error: (error: unknown) => this.problem.set(errorMessage(error)),
      });
    }
  }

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
