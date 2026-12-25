import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi } from '../../core/AuthApi';
import { returnPath } from '../../core/ReturnPath';
import { Session } from '../../core/Session';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Login.html',
})
export class Login {
  private readonly auth = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder).nonNullable;
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly reason = this.query.get('motivo');

  protected readonly credentials = this.forms.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly verification = this.forms.group({
    code: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]],
  });

  protected readonly challengeId = signal('');
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly notice = signal('');

  protected submitCredentials(): void {
    if (this.credentials.invalid) {
      this.credentials.markAllAsTouched();
      return;
    }
    const { email, password } = this.credentials.getRawValue();
    this.begin();
    this.auth.login(email, password).subscribe({
      next: ({ challengeId }) => {
        this.sending.set(false);
        this.challengeId.set(challengeId);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected submitCode(): void {
    if (this.verification.invalid) {
      this.verification.markAllAsTouched();
      return;
    }
    this.begin();
    this.auth.verify(this.challengeId(), this.verification.getRawValue().code).subscribe({
      next: (response) => {
        this.session.start(response);
        void this.router.navigateByUrl(returnPath(this.query.get('volver'), response.roles));
      },
      error: (error: unknown) => {
        // El código venció: hay que empezar de nuevo.
        if (error instanceof HttpErrorResponse && error.status === 410) {
          this.restart();
        }
        this.fail(error);
      },
    });
  }

  protected resend(): void {
    this.begin();
    this.auth.resend(this.challengeId()).subscribe({
      next: () => {
        this.sending.set(false);
        this.notice.set('Te enviamos otro código.');
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected restart(): void {
    this.challengeId.set('');
    this.verification.reset();
  }

  private begin(): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
  }

  private fail(error: unknown): void {
    this.sending.set(false);
    this.problem.set(errorMessage(error));
  }
}
