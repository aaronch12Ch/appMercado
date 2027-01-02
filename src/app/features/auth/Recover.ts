import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi } from '../../core/AuthApi';

@Component({
  selector: 'app-recover',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h1 class="title">Recuperar contraseña</h1>
      @if (done()) {
        <p class="notice" role="status">{{ done() }}</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label class="label" for="email">Correo</label>
          <input id="email" class="field" type="email" formControlName="email" autocomplete="email" />
          @if (form.controls.email.touched && form.controls.email.invalid) {
            <p class="error-text">Escribe un correo válido.</p>
          }
          <button class="button mt-6 w-full" type="submit" [disabled]="sending()">
            {{ sending() ? 'Enviando…' : 'Enviar enlace' }}
          </button>
        </form>
      }
      <p class="mt-4"><a class="link" routerLink="/login">Volver a entrar</a></p>
      <div aria-live="polite">
        @if (problem()) {
          <p class="alert mt-4">{{ problem() }}</p>
        }
      </div>
    </section>
  `,
})
export class Recover {
  private readonly auth = inject(AuthApi);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly done = signal('');

  /** Pide el correo para recuperar la contraseña. */
  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    this.auth.recover(this.form.getRawValue().email).subscribe({
      next: ({ message }) => this.done.set(message),
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
      },
    });
  }
}
