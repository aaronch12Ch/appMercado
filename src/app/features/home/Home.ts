import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/Session';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rounded-3xl bg-leaf-900 px-6 py-12 text-white sm:px-12">
      <p class="font-semibold text-maize-400">Del mercado a tu casa</p>
      <h1 class="mt-2 max-w-xl font-display text-4xl font-bold sm:text-5xl">Compra a los locales de tu mercado</h1>
      <p class="mt-4 max-w-lg text-lg">Elige calidad y precio en cada local, paga en efectivo y junta puntos.</p>
      @if (!session.signedIn()) {
        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <a routerLink="/registro" class="button button-accent">Crear cuenta</a>
          <a routerLink="/login" class="button button-light">Ya tengo cuenta</a>
        </div>
      }
    </section>
  `,
})
export class Home {
  protected readonly session = inject(Session);
}
