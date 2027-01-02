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
import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, skip } from 'rxjs';
import { errorMessage } from './core/ApiError';
import { AuthApi } from './core/AuthApi';
import { Cart } from './core/Cart';
import { Dialog } from './core/Dialog';
import { DeliveryApi } from './core/DeliveryApi';
import { isPublicPage } from './core/ReturnPath';
import { Session, idleCloseSeconds, idlePromptSeconds, warningSeconds } from './core/Session';

const activityEvents = ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart', 'input'];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './App.html',
})
export class App {
  protected readonly session = inject(Session);
  protected readonly cart = inject(Cart);
  private readonly auth = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly deliveries = inject(DeliveryApi);
  private readonly document = inject(DOCUMENT);
  private checking = false;
  /** El último aviso se puede cerrar para guardar lo que se estaba haciendo. */
  private acknowledged = 0;

  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected readonly remaining = signal(0);
  protected readonly renewing = signal(false);
  protected readonly problem = signal('');
  protected readonly prompt = signal<'idle' | 'ending' | null>(null);

  /** Lleva el foco al contenido al cambiar de pantalla y vigila cada segundo la sesión y la actividad. */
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
      const active = () => this.session.touch();
      const options = { capture: true, passive: true };
      activityEvents.forEach((name) => this.document.addEventListener(name, active, options));
      destroy.onDestroy(() => {
        clearInterval(timer);
        activityEvents.forEach((name) => this.document.removeEventListener(name, active, options));
      });
    });
  }

  /**
   * Enlace «saltar al contenido».
   * Con <base href="/">, seguir el enlace llevaría a la portada en vez de saltar.
   * @param event clic del enlace.
   */
  protected skip(event: Event): void {
    event.preventDefault();
    this.content().nativeElement.focus();
  }

  /**
   * Revisa el tiempo de la sesión: muestra avisos o la cierra por inactividad o porque venció.
   * Compara horas en vez de contar segundos: el navegador frena las pestañas ocultas.
   */
  protected watch(): void {
    const session = this.session.current();
    this.prompt.set(null);
    if (!session) {
      return;
    }
    const now = Date.now();
    if (session.endsAt <= now) {
      this.close('sesion', false);
      return;
    }
    const left = this.session.secondsLeft(now);
    if (session.held) {
      if (left === 0) {
        this.checkDelivery();
      }
      return;
    }
    const idle = this.session.idleSeconds(now);
    if (idle >= idleCloseSeconds) {
      this.close('inactividad', true);
    } else if (left === 0) {
      this.close('sesion', true);
    } else if (idle >= idlePromptSeconds) {
      this.remaining.set(Math.min(left, idleCloseSeconds - idle));
      this.prompt.set('idle');
    } else if (left <= warningSeconds && session.windowEndsAt !== this.acknowledged) {
      this.remaining.set(left);
      this.prompt.set('ending');
    }
  }

  /** Continúa la sesión desde el aviso: marca actividad, abre otro periodo o pide otro token. */
  protected resume(): void {
    this.problem.set('');
    if (this.prompt() === 'idle') {
      this.session.touch(true);
      this.watch();
    } else if (this.session.extendsHere()) {
      this.session.extend(true);
      this.watch();
    } else {
      this.renew();
    }
  }

  /** Cierra el último aviso para poder guardar lo que se estaba haciendo. */
  protected acknowledge(): void {
    this.acknowledged = this.session.current()?.windowEndsAt ?? 0;
    this.prompt.set(null);
  }

  /** Cierra la sesión a petición de la persona. */
  protected logout(): void {
    this.close(null, true);
  }

  /** Pide un token nuevo y reinicia el periodo. */
  private renew(): void {
    this.renewing.set(true);
    const token = this.session.current()?.token;
    this.auth.renew().subscribe({
      next: (response) => {
        this.renewing.set(false);
        // Si mientras tanto se cerró la sesión, la respuesta no debe volver a abrirla.
        if (this.session.current()?.token !== token) {
          return;
        }
        this.session.start(response);
        this.watch();
      },
      error: (error: unknown) => {
        this.problem.set(errorMessage(error));
        this.renewing.set(false);
      },
    });
  }

  /**
   * Con el periodo vencido y pedido encima, comprueba si la entrega sigue en curso.
   * La pantalla de reparto puede no estar abierta cuando el pedido ya terminó.
   */
  private checkDelivery(): void {
    if (this.checking) {
      return;
    }
    this.checking = true;
    this.deliveries.current().subscribe({
      next: () => {
        this.checking = false;
        this.session.extend(false);
      },
      error: (error: unknown) => {
        this.checking = false;
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.session.hold(false);
        } else {
          this.session.extend(false);
        }
      },
    });
  }

  /**
   * Cierra la sesión y manda a la pantalla de entrar.
   * @param reason motivo que se mostrará, o null si salió por gusto.
   * @param tellServer si también se avisa al servidor.
   */
  private close(reason: 'sesion' | 'inactividad' | null, tellServer: boolean): void {
    if (tellServer) {
      // La petición sale con el token antes de borrarlo.
      this.auth.logout().subscribe({ error: () => undefined });
    }
    this.session.clear();
    this.prompt.set(null);
    // Si venció mientras solo veía mercados, no hay nada que avisar ni a dónde mandarlo.
    if (reason && isPublicPage(this.router.url)) {
      return;
    }
    void this.router.navigate(['/login'], { queryParams: reason ? { motivo: reason } : {} });
  }
}
