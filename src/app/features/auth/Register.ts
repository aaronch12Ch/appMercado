import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi } from '../../core/AuthApi';
import { termsVersion } from '../../core/Legal';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card">
      <h1 class="title">Crear cuenta</h1>
      @if (done()) {
        <p class="notice" role="status">{{ done() }}</p>
        <a class="button mt-6 w-full" routerLink="/login">Ir a entrar</a>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label class="label" for="name">Nombre</label>
          <input id="name" class="field" formControlName="name" autocomplete="name" maxlength="120" />
          @if (invalid('name')) {
            <p class="error-text">Escribe tu nombre.</p>
          }
          <label class="label" for="email">Correo</label>
          <input id="email" class="field" type="email" formControlName="email" autocomplete="email" />
          @if (invalid('email')) {
            <p class="error-text">Escribe un correo válido.</p>
          }
          <label class="label" for="phone">Teléfono</label>
          <input id="phone" class="field" type="tel" formControlName="phone" autocomplete="tel" />
          @if (invalid('phone')) {
            <p class="error-text">De 10 a 15 dígitos, sin espacios.</p>
          }
          <label class="label" for="password">Contraseña</label>
          <input
            id="password"
            class="field"
            type="password"
            formControlName="password"
            autocomplete="new-password"
            aria-describedby="passwordHelp"
          />
          <p id="passwordHelp" [class]="invalid('password') ? 'error-text' : 'help'">De 12 a 72 caracteres.</p>
          <label class="mt-4 flex items-start gap-3">
            <input type="checkbox" class="mt-1 size-6 shrink-0 accent-leaf-700" formControlName="accepted" />
            <span>
              Acepto el
              <a class="font-semibold text-leaf-700 underline" href="/privacidad" target="_blank">aviso de privacidad</a>
              y los
              <a class="font-semibold text-leaf-700 underline" href="/terminos" target="_blank">términos de uso</a>.
            </span>
          </label>
          @if (invalid('accepted')) {
            <p class="error-text">Para crear tu cuenta necesitas aceptarlos.</p>
          }
          <button class="button mt-6 w-full" type="submit" [disabled]="sending()">
            {{ sending() ? 'Enviando…' : 'Crear cuenta' }}
          </button>
        </form>
      }
      <div aria-live="polite">
        @if (problem()) {
          <p class="alert mt-4">{{ problem() }}</p>
        }
      </div>
    </section>
  `,
})
export class Register {
  private readonly auth = inject(AuthApi);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[0-9]{10,15}$/)]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    accepted: [false, Validators.requiredTrue],
  });
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly done = signal('');

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.problem.set('');
    const { name, email, phone, password } = this.form.getRawValue();
    this.auth.register({ name, email, phone, password, acceptedTerms: termsVersion }).subscribe({
      next: ({ message }) => this.done.set(message),
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
      },
    });
  }
}
