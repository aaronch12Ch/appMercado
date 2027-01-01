import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi, Device } from '../../core/AuthApi';
import { Dialog } from '../../core/Dialog';
import { Role, Session } from '../../core/Session';

const roleNames: Record<Role, string> = {
  ADMIN: 'Administrador',
  WORKER: 'Trabajador de local',
  COURIER: 'Repartidor',
  CLIENT: 'Cliente',
};

@Component({
  selector: 'app-account',
  imports: [DatePipe, ReactiveFormsModule, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h1 class="title">Mi cuenta</h1>
      <p>Entraste como <strong>{{ roles() }}</strong>.</p>

      <button type="button" class="button mt-8 w-full" (click)="open()">Cambiar contraseña</button>
      @if (changing()) {
        <app-dialog heading="Cambiar contraseña" (dismissed)="changing.set(false)">
          <form [formGroup]="form" (ngSubmit)="change()" novalidate>
            <label class="label" for="current">Contraseña actual</label>
            <input id="current" class="field" type="password" formControlName="current" autocomplete="current-password" />
            <label class="label" for="next">Contraseña nueva</label>
            <input id="next" class="field" type="password" formControlName="next" autocomplete="new-password" />
            <p [class]="form.controls.next.touched && form.controls.next.invalid ? 'error-text' : 'help'">
              De 12 a 72 caracteres.
            </p>
            @if (problem()) {
              <p class="alert mt-3" role="alert">{{ problem() }}</p>
            }
            <div class="mt-4 flex flex-wrap items-center gap-4">
              <button class="button" type="submit" [disabled]="sending()">
                {{ sending() ? 'Guardando…' : 'Guardar contraseña' }}
              </button>
              <button type="button" class="link" (click)="changing.set(false)">Cancelar</button>
            </div>
          </form>
        </app-dialog>
      }

      @if (phones().length) {
        <h2 class="mt-8 font-display text-xl font-bold">Tus teléfonos</h2>
        <p class="help">Puedes usar tu cuenta en 2 como máximo. Una computadora también cuenta.</p>
        <ul>
          @for (phone of phones(); track phone.id) {
            <li class="border-t border-line py-3">
              <p class="font-bold">{{ phone.name }}{{ phone.current ? ' · este' : '' }}</p>
              <p class="help">Último acceso: {{ phone.lastUsedAt | date: 'd/M/yyyy, h:mm a' }}</p>
              <button type="button" class="link" (click)="removing.set(phone)">Quitar…</button>
            </li>
          }
        </ul>
      }
      @if (removing(); as phone) {
        <app-dialog heading="Quitar teléfono" (dismissed)="removing.set(null)">
          <p class="mt-3">
            Se cerrará la sesión en {{ phone.name }}{{ phone.current ? ' (el que estás usando)' : '' }}. Para volver a
            entrar ahí se pedirá un código.
          </p>
          <div class="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" class="button" (click)="remove(phone)">Quitar</button>
            <button type="button" class="link" (click)="removing.set(null)">Cancelar</button>
          </div>
        </app-dialog>
      }
      @if (phonesProblem()) {
        <p class="alert mt-3" role="alert">{{ phonesProblem() }}</p>
      }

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
  protected readonly changing = signal(false);
  protected readonly phones = signal<Device[]>([]);
  protected readonly removing = signal<Device | null>(null);
  protected readonly phonesProblem = signal('');

  constructor() {
    this.loadPhones();
  }

  protected remove(phone: Device): void {
    this.removing.set(null);
    this.phonesProblem.set('');
    this.auth.removeDevice(phone.id).subscribe({
      next: () => (phone.current ? this.leave({}) : this.loadPhones()),
      error: (error: unknown) => this.phonesProblem.set(errorMessage(error)),
    });
  }

  private loadPhones(): void {
    if (this.session.current()?.roles.includes('CLIENT')) {
      this.auth.devices().subscribe({
        next: (phones) => this.phones.set(phones),
        error: (error: unknown) => this.phonesProblem.set(errorMessage(error)),
      });
    }
  }

  protected open(): void {
    this.form.reset();
    this.problem.set('');
    this.changing.set(true);
  }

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
    // La petición sale con el token; la sesión se borra sin esperar la respuesta.
    this.auth.logout().subscribe({ error: () => undefined });
    this.leave({});
  }

  private leave(queryParams: Record<string, string>): void {
    this.session.clear();
    void this.router.navigate(['/login'], { queryParams });
  }
}
