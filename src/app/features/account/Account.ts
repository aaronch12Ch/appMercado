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
  templateUrl: './Account.html',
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

  /** Carga los teléfonos de la cuenta al abrir la pantalla. */
  constructor() {
    this.loadPhones();
  }

  /**
   * Quita un teléfono; si es el que se usa, sale de la sesión.
   * @param phone teléfono elegido.
   */
  protected remove(phone: Device): void {
    this.removing.set(null);
    this.phonesProblem.set('');
    this.auth.removeDevice(phone.id).subscribe({
      next: () => (phone.current ? this.leave({}) : this.loadPhones()),
      error: (error: unknown) => this.phonesProblem.set(errorMessage(error)),
    });
  }

  /** Pide los teléfonos; solo aplica a clientes. */
  private loadPhones(): void {
    if (this.session.current()?.roles.includes('CLIENT')) {
      this.auth.devices().subscribe({
        next: (phones) => this.phones.set(phones),
        error: (error: unknown) => this.phonesProblem.set(errorMessage(error)),
      });
    }
  }

  /** Abre la ventana para cambiar la contraseña. */
  protected open(): void {
    this.form.reset();
    this.problem.set('');
    this.changing.set(true);
  }

  /** Valida y cambia la contraseña; después hay que volver a entrar. */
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

  /** Cierra la sesión. */
  protected logout(): void {
    // La petición sale con el token; la sesión se borra sin esperar la respuesta.
    this.auth.logout().subscribe({ error: () => undefined });
    this.leave({});
  }

  /**
   * Borra la sesión local y va a la pantalla de entrar.
   * @param queryParams datos para el aviso de esa pantalla.
   */
  private leave(queryParams: Record<string, string>): void {
    this.session.clear();
    void this.router.navigate(['/login'], { queryParams });
  }
}
