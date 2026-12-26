import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi } from '../../core/AuthApi';
import { Role, Session } from '../../core/Session';

const roleNames: Record<Role, string> = {
  ADMIN: 'Administrador',
  WORKER: 'Trabajador de local',
  COURIER: 'Repartidor',
  CLIENT: 'Cliente',
};

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h1 class="title">Mi cuenta</h1>
      <p>Entraste como <strong>{{ roles() }}</strong>.</p>

      <h2 class="mt-8 font-display text-xl font-bold">Cambiar contraseña</h2>
      <form [formGroup]="form" (ngSubmit)="change()" novalidate>
        <label class="label" for="current">Contraseña actual</label>
        <input id="current" class="field" type="password" formControlName="current" autocomplete="current-password" />
        <label class="label" for="next">Contraseña nueva</label>
        <input id="next" class="field" type="password" formControlName="next" autocomplete="new-password" />
        <p [class]="form.controls.next.touched && form.controls.next.invalid ? 'error-text' : 'help'">
          De 12 a 72 caracteres.
        </p>
        <button class="button mt-4 w-full" type="submit" [disabled]="sending()">
          {{ sending() ? 'Guardando…' : 'Cambiar contraseña' }}
        </button>
      </form>
      <div aria-live="polite">
        @if (problem()) {
          <p class="alert mt-4">{{ problem() }}</p>
        }
      </div>

      <button type="button" class="button button-light mt-8 w-full" (click)="logout()">Cerrar sesión</button>
    </section>
  `,
})
export class Account {
  private readonly auth = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly roles = computed(
    () => this.session.current()?.roles.map((role) => roleNames[role]).join(', ') ?? '',
  );
  protected readonly form = inject(FormBuilder).nonNullable.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
  });
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  protected change(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { current, next } = this.form.getRawValue();
    this.sending.set(true);
    this.problem.set('');
    this.auth.changePassword(current, next).subscribe({
      // El servidor cierra las sesiones al cambiar la contraseña.
      next: () => this.leave({ motivo: 'contrasena' }),
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
      },
    });
  }

  protected logout(): void {
    // Se sale aunque el servidor no conteste.
    this.auth.logout().subscribe({ next: () => this.leave({}), error: () => this.leave({}) });
  }

  private leave(queryParams: Record<string, string>): void {
    this.session.clear();
    void this.router.navigate(['/login'], { queryParams });
  }
}
