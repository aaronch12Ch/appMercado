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
  templateUrl: './Register.html',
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

  /**
   * @param name campo del formulario.
   * @returns true si ya se tocó y está mal.
   */
  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  /** Valida y registra al cliente. */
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
