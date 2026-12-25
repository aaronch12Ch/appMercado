import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { errorMessage } from './core/ApiError';
import { AuthApi } from './core/AuthApi';
import { Cart } from './core/Cart';
import { Session } from './core/Session';

const warningSeconds = 60;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './App.html',
})
export class App {
  protected readonly session = inject(Session);
  protected readonly cart = inject(Cart);
  private readonly auth = inject(AuthApi);
  private readonly router = inject(Router);

  protected readonly remaining = signal(0);
  protected readonly renewing = signal(false);
  protected readonly problem = signal('');
  protected readonly warningSeconds = warningSeconds;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const timer = setInterval(() => this.watch(), 1000);
      destroy.onDestroy(() => clearInterval(timer));
    });
  }

  // Compara horas en vez de contar segundos: el navegador frena las pestañas ocultas.
  protected watch(): void {
    if (!this.session.signedIn()) {
      this.remaining.set(0);
      return;
    }
    const left = this.session.secondsLeft();
    this.remaining.set(left);
    if (left === 0) {
      this.session.clear();
      void this.router.navigate(['/login'], { queryParams: { motivo: 'sesion' } });
    }
  }

  protected renew(): void {
    this.renewing.set(true);
    this.problem.set('');
    this.auth.renew().subscribe({
      next: (response) => {
        this.session.start(response);
        this.renewing.set(false);
        this.watch();
      },
      error: (error: unknown) => {
        this.problem.set(errorMessage(error));
        this.renewing.set(false);
      },
    });
  }
}
