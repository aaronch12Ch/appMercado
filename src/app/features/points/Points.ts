import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { OrderApi, balancePageSize } from '../../core/OrderApi';
import { ShopApi } from '../../core/ShopApi';

@Component({
  selector: 'app-points',
  imports: [RouterLink, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto max-w-2xl wrap-anywhere">
      <h1 class="title">Mis puntos</h1>
      <p class="text-muted">Cada local tiene sus puntos y sus premios. Úsalos en tu carrito.</p>
      @if (data.hasValue()) {
        <ul class="mt-4 grid grid-cols-1 gap-3">
          @for (entry of data.value().entries; track entry.stallId) {
            <li class="rounded-2xl border border-line bg-white p-4">
              <p class="flex justify-between gap-3 font-bold">
                @if (entry.stall) {
                  <a class="link" [routerLink]="['/mercados', entry.stall.marketId]">{{ entry.stall.name }}</a>
                } @else {
                  <span>Local</span>
                }
                <span class="shrink-0 whitespace-nowrap">{{ entry.balance }} puntos</span>
              </p>
              <ul>
                @for (reward of entry.rewards; track reward.id) {
                  <li [class.text-muted]="reward.pointsCost > entry.balance">
                    {{ reward.name }}: {{ reward.discount | currency: 'MXN' : 'symbol-narrow' }} de descuento por
                    {{ reward.pointsCost }} puntos
                  </li>
                }
              </ul>
            </li>
          } @empty {
            <li>Todavía no tienes puntos. Los ganas cuando recibes un pedido.</li>
          }
        </ul>
        @if (data.value().partial) {
          <p class="help">Se muestran los primeros locales.</p>
        }
      } @else if (data.error()) {
        <div class="alert mt-4" role="alert">
          <p>No pudimos cargar tus puntos.</p>
          <button type="button" class="button mt-3" (click)="data.reload()">Intentar de nuevo</button>
        </div>
      } @else {
        <p class="mt-4" role="status">Cargando…</p>
      }
    </section>
  `,
})
export class Points {
  private readonly api = inject(OrderApi);
  private readonly shop = inject(ShopApi);

  protected readonly data = rxResource({
    stream: () =>
      this.api.balances().pipe(
        switchMap((balances) => {
          const details = balances.map((balance) =>
            forkJoin({
              stall: this.shop.stall(balance.stallId).pipe(catchError(() => of(null))),
              program: this.api.program(balance.stallId).pipe(catchError(() => of(null))),
            }).pipe(
              map(({ stall, program }) => ({
                ...balance,
                stall,
                rewards: program?.active ? program.rewards.filter((reward) => reward.active) : [],
              })),
            ),
          );
          return (details.length > 0 ? forkJoin(details) : of([])).pipe(
            map((entries) => ({ entries, partial: balances.length === balancePageSize })),
          );
        }),
      ),
  });
}
