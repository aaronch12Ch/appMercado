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
  templateUrl: './AdminPayments.html',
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

  /** Carga la cuenta de cobro y lo que se debe. */
  constructor() {
    this.api.account().subscribe({
      next: (account) => this.account.set(account),
      error: (error: unknown) => this.fail(error),
    });
    this.load();
  }

  /**
   * Guarda la cuenta donde transfieren los clientes.
   * @param event envío del formulario.
   * @param clabe CLABE.
   * @param bank banco.
   * @param holder titular.
   */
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

  /**
   * Registra que ya se depositó una deuda.
   * @param debt a quién y cuánto.
   */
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

  /** Arma la lista de lo que se debe a locales y repartidores, con sus nombres. */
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

  /**
   * Muestra el error y libera los botones.
   * @param error lo que falló.
   */
  private fail(error: unknown): void {
    this.sending.set(false);
    this.problem.set(errorMessage(error));
  }
}
