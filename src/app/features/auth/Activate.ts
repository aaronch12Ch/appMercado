import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi } from '../../core/AuthApi';

@Component({
  selector: 'app-activate',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Activate.html',
})
export class Activate {
  private readonly auth = inject(AuthApi);
  private readonly token = this.takeToken();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    repeated: ['', Validators.required],
  });
  protected readonly step = signal<'start' | 'password' | 'done' | 'invalid'>(this.token ? 'start' : 'invalid');
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  /** Continúa con el enlace sin contraseña. */
  protected confirm(): void {
    this.send(null);
  }

  /** Valida las dos contraseñas y activa la cuenta. */
  protected submit(): void {
    const { password, repeated } = this.form.getRawValue();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (password !== repeated) {
      this.problem.set('Las contraseñas no coinciden.');
      return;
    }
    this.send(password);
  }

  /**
   * Manda el enlace al servidor y decide el siguiente paso.
   * @param password contraseña nueva, o null.
   */
  private send(password: string | null): void {
    this.sending.set(true);
    this.problem.set('');
    this.auth.activate(this.token, password).subscribe({
      next: () => this.step.set('done'),
      error: (error: unknown) => {
        this.sending.set(false);
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        if (status === 410) {
          this.step.set('invalid');
        } else if (status === 400 && password === null) {
          // Invitaciones y recuperaciones piden contraseña; la confirmación de correo, no.
          this.step.set('password');
        } else {
          this.problem.set(errorMessage(error));
        }
      },
    });
  }

  /**
   * El token llega después de # para que no viaje al servidor; se quita de la barra al leerlo.
   * @returns el código del enlace, quitándolo de la barra de direcciones.
   */
  private takeToken(): string {
    const view = inject(DOCUMENT).defaultView;
    const token = view?.location.hash.slice(1) ?? '';
    if (token) {
      view?.history.replaceState(null, '', view.location.pathname);
    }
    return token;
  }
}
