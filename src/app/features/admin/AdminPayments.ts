import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Observable, forkJoin, of, switchMap } from 'rxjs';
import { AdminApi } from '../../core/AdminApi';
import { errorMessage } from '../../core/ApiError';
import { PaymentAccount, PaymentApi } from '../../core/PaymentApi';
import { ShopApi } from '../../core/ShopApi';

interface Debt {
  key: string;
  name: string;
  amount: number;
  pay: () => Observable<void>;
}

@Component({
  selector: 'app-admin-payments',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem()) {
      <p class="alert mb-3" role="alert">{{ problem() }}</p>
    }
    <form class="rounded-2xl border border-line bg-white p-4" (submit)="save($event, clabe.value, bank.value, holder.value)">
      <h2 class="font-display text-xl font-bold">Cuenta para recibir transferencias</h2>
      <p class="help">La ven los clientes al pagar. Solo tú la puedes cambiar.</p>
      <label class="label" for="clabe">CLABE (18 dígitos)</label>
      <input #clabe id="clabe" class="field" inputmode="numeric" maxlength="18" autocomplete="off" [value]="account()?.clabe ?? ''" />
      <label class="label" for="bank">Banco</label>
      <input #bank id="bank" class="field" maxlength="60" [value]="account()?.bank ?? ''" />
      <label class="label" for="holder">Titular</label>
      <input #holder id="holder" class="field" maxlength="120" [value]="account()?.holder ?? ''" />
      <button type="submit" class="button mt-3" [disabled]="sending()">Guardar cuenta</button>
      @if (saved()) {
        <p class="notice mt-3" role="status">Cuenta guardada.</p>
      }
    </form>

    <h2 class="mt-6 font-display text-xl font-bold">Por depositar</h2>
    <p class="help">De pedidos pagados por transferencia y ya entregados. Deposita desde tu banco y después márcalo.</p>
    <ul class="mt-2 grid grid-cols-1 gap-3">
      @for (debt of debts(); track debt.key) {
        <li class="rounded-2xl border border-line bg-white p-4">
          <p class="flex justify-between gap-3 font-bold">
            <span>{{ debt.name }}</span>
            <span class="shrink-0 whitespace-nowrap">{{ debt.amount | currency: 'MXN' : 'symbol-narrow' }}</span>
          </p>
          @if (confirming() === debt.key) {
            <div class="mt-2 flex flex-wrap items-center gap-4">
              <button type="button" class="button" [disabled]="sending()" (click)="deposit(debt)">Sí, ya lo deposité</button>
              <button type="button" class="link" (click)="confirming.set('')">No</button>
            </div>
          } @else {
            <button type="button" class="link" (click)="confirming.set(debt.key)">Marcar como depositado…</button>
          }
        </li>
      } @empty {
        <li class="text-muted">No debes nada por ahora.</li>
      }
    </ul>
  `,
})
export class AdminPayments {
  private readonly api = inject(PaymentApi);
  private readonly shop = inject(ShopApi);
  private readonly users = inject(AdminApi);

  protected readonly account = signal<PaymentAccount | null>(null);
  protected readonly debts = signal<Debt[]>([]);
  protected readonly confirming = signal('');
  protected readonly sending = signal(false);
  protected readonly saved = signal(false);
  protected readonly problem = signal('');

  constructor() {
    this.api.account().subscribe({
      next: (account) => this.account.set(account),
      error: (error: unknown) => this.fail(error),
    });
    this.load();
  }

  protected save(event: Event, clabe: string, bank: string, holder: string): void {
    event.preventDefault();
    const account = { clabe: clabe.replace(/\s/g, ''), bank: bank.trim(), holder: holder.trim() };
    this.sending.set(true);
    this.saved.set(false);
    this.problem.set('');
    this.api.saveAccount(account).subscribe({
      next: () => {
        this.account.set(account);
        this.sending.set(false);
        this.saved.set(true);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected deposit(debt: Debt): void {
    this.sending.set(true);
    this.problem.set('');
    debt.pay().subscribe({
      next: () => {
        this.sending.set(false);
        this.confirming.set('');
        this.load();
      },
      error: (error: unknown) => {
        this.confirming.set('');
        this.fail(error);
        this.load();
      },
    });
  }

  private load(): void {
    forkJoin({ stalls: this.api.stalls(), couriers: this.api.couriers() })
      .pipe(
        switchMap(({ stalls, couriers }) => {
          const owed = stalls.filter((stall) => stall.owed > 0);
          return forkJoin({
            stalls: of(owed),
            couriers: of(couriers),
            // Los nombres solo se piden si hay algo que depositar.
            names: owed.length
              ? this.shop
                  .markets()
                  .pipe(switchMap((markets) => (markets.length ? forkJoin(markets.map((m) => this.shop.stalls(m.id))) : of([]))))
              : of([]),
            users: couriers.length ? this.users.allUsers() : of([]),
          });
        }),
      )
      .subscribe({
        next: ({ stalls, couriers, names, users }) => {
          const stallNames = new Map(names.flat().map((stall) => [stall.id, `${stall.name} · local ${stall.number}`]));
          const people = new Map(users.map((user) => [user.id, user.name]));
          this.debts.set([
            ...stalls.map((stall) => ({
              key: `s${stall.stallId}`,
              name: stallNames.get(stall.stallId) ?? `Local ${stall.stallId}`,
              amount: stall.owed,
              pay: () => this.api.depositToStall(stall.stallId, stall.owed),
            })),
            ...couriers.map((courier) => ({
              key: `c${courier.courierId}`,
              name: `Envíos de ${people.get(courier.courierId) ?? 'repartidor ' + courier.courierId}`,
              amount: courier.owed,
              pay: () => this.api.depositToCourier(courier.courierId, courier.owed),
            })),
          ]);
        },
        error: (error: unknown) => this.fail(error),
      });
  }

  private fail(error: unknown): void {
    this.sending.set(false);
    this.problem.set(errorMessage(error));
  }
}
