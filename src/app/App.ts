import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, skip } from 'rxjs';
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

  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected readonly remaining = signal(0);
  protected readonly renewing = signal(false);
  protected readonly problem = signal('');
  protected readonly warningSeconds = warningSeconds;

  constructor() {
    const destroy = inject(DestroyRef);
    // Al cambiar de pantalla el foco pasa al contenido, para que el lector de pantalla la anuncie. La primera no.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.content().nativeElement.focus({ preventScroll: true }));
    afterNextRender(() => {
      const timer = setInterval(() => this.watch(), 1000);
      destroy.onDestroy(() => clearInterval(timer));
    });
  }

  // Con <base href="/">, seguir el enlace llevaría a la portada en vez de saltar.
  protected skip(event: Event): void {
    event.preventDefault();
    this.content().nativeElement.focus();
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
