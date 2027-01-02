import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/ApiError';
import { AuthApi, Device, LoginResponse } from '../../core/AuthApi';
import { deviceToken, rememberDevice } from '../../core/Device';
import { forgetPendingLogin, pendingLogin, savePendingLogin } from '../../core/PendingLogin';
import { returnPath } from '../../core/ReturnPath';
import { Session, SessionResponse } from '../../core/Session';

@Component({
  selector: 'app-login',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './Login.html',
})
export class Login {
  private readonly auth = inject(AuthApi);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly forms = inject(FormBuilder).nonNullable;
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly query = this.route.queryParamMap;
  private back = this.query.get('volver');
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
  /** Los teléfonos de la cuenta, cuando ya son dos y este es otro. */
  protected readonly phones = signal<Device[]>([]);
  private email = '';

  /** Si se llegó desde el botón del correo, termina el acceso. */
  constructor() {
    // Solo en el navegador: ahí está el acceso pendiente.
    afterNextRender(() => this.openFromMail());
  }

  /**
   * Toma el código del enlace del correo y entra con el acceso pendiente.
   * El botón del correo llega como /login#codigo=123456.
   */
  private openFromMail(): void {
    const code = /^codigo=([0-9]{6})$/.exec(this.route.fragment ?? '')?.[1];
    if (!code) {
      return;
    }
    // El código no se queda en la dirección ni en el historial.
    void this.router.navigate([], { queryParamsHandling: 'preserve', replaceUrl: true });
    const pending = pendingLogin();
    if (!pending) {
      this.problem.set('Abre el botón en el mismo navegador donde escribiste tu contraseña, o escribe allí el código.');
      return;
    }
    this.back = pending.back;
    this.email = pending.email;
    this.challengeId.set(pending.challengeId);
    this.verification.setValue({ code });
    this.submitCode();
  }

  /**
   * Envía el código en cuanto está completo.
   * Con los seis dígitos entra solo.
   */
  protected typed(): void {
    if (this.verification.valid) {
      this.submitCode();
    }
  }

  /** Primer paso: envía correo y contraseña. */
  protected submitCredentials(): void {
    if (this.credentials.invalid) {
      this.credentials.markAllAsTouched();
      return;
    }
    const { email, password } = this.credentials.getRawValue();
    this.begin();
    this.email = email;
    this.auth.login(email, password, deviceToken(email)).subscribe({
      next: (response) => {
        this.sending.set(false);
        // En un teléfono ya confirmado no se pide código.
        if (!response.challengeId) {
          this.enter(response);
          return;
        }
        this.challengeId.set(response.challengeId);
        savePendingLogin(response.challengeId, this.back, email);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Segundo paso: confirma el código.
   * @param replaceDeviceId teléfono que se quita para dejar entrar a este.
   */
  protected submitCode(replaceDeviceId?: number): void {
    if (this.sending()) {
      return;
    }
    if (this.verification.invalid) {
      this.verification.markAllAsTouched();
      return;
    }
    this.begin();
    const { code } = this.verification.getRawValue();
    this.auth.verify(this.challengeId(), code, deviceToken(this.email), replaceDeviceId).subscribe({
      next: (response) => {
        if (response.devices) {
          this.sending.set(false);
          this.phones.set(response.devices);
          return;
        }
        this.enter(response);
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

  /** Pide otro código. */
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

  /** Vuelve al primer paso y borra lo escrito. */
  protected restart(): void {
    forgetPendingLogin();
    this.challengeId.set('');
    this.phones.set([]);
    this.verification.reset();
    // La contraseña no debe quedarse escrita para la siguiente persona.
    this.credentials.reset();
  }

  /**
   * Guarda la sesión y el teléfono y va a la pantalla que toque.
   * @param response respuesta con la sesión.
   */
  private enter(response: LoginResponse): void {
    if (response.deviceToken) {
      rememberDevice(this.email, response.deviceToken);
    }
    forgetPendingLogin();
    const session = response as SessionResponse;
    this.session.start(session);
    void this.router.navigateByUrl(returnPath(this.back, session.roles));
  }

  /** Marca que hay un envío en curso y limpia los avisos. */
  private begin(): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
  }

  /**
   * Muestra el error.
   * @param error lo que falló.
   */
  private fail(error: unknown): void {
    this.sending.set(false);
    this.problem.set(errorMessage(error));
  }
}
