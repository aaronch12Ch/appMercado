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
  templateUrl: './Points.html',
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
