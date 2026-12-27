import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { OrderApi, Reward, RewardProgram } from '../../core/OrderApi';
import { RewardData, StallApi } from '../../core/StallApi';
import { fadingMessage } from '../../core/FadingMessage';

@Component({
  selector: 'app-stall-rewards',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './StallRewards.html',
})
export class StallRewards implements OnInit {
  private readonly api = inject(StallApi);
  private readonly orders = inject(OrderApi);

  readonly stallId = input.required<number>();

  protected readonly program = signal<RewardProgram | null>(null);
  protected readonly loaded = signal(false);
  protected readonly editing = signal<Reward | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly notice = fadingMessage();

  ngOnInit(): void {
    this.orders.program(this.stallId()).subscribe({
      next: (program) => {
        this.program.set(program);
        this.loaded.set(true);
      },
      error: (error: unknown) => {
        // 404: todavía no tiene plan de premios.
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.loaded.set(true);
        } else {
          this.problem.set(errorMessage(error));
        }
      },
    });
  }

  protected saveProgram(event: Event, pesos: string, active: boolean): void {
    event.preventDefault();
    if (!(Number(pesos) >= 1)) {
      this.problem.set('Indica cuántos pesos dan un punto (mínimo 1).');
      return;
    }
    this.run(this.api.saveProgram(this.stallId(), Number(pesos), active), 'Plan guardado.');
  }

  protected saveReward(event: Event, name: string, cost: string, discount: string): void {
    event.preventDefault();
    const reward = { name: name.trim(), pointsCost: Number(cost), discount: Number(discount), active: this.editing()?.active ?? true };
    if (!reward.name || !Number.isInteger(reward.pointsCost) || reward.pointsCost < 1 || !(reward.discount >= 0.01)) {
      this.problem.set('Escribe el nombre, los puntos (sin decimales) y el descuento.');
      return;
    }
    this.run(this.api.saveReward(this.stallId(), this.editing()?.id ?? null, reward), 'Premio guardado.');
  }

  protected toggle(reward: Reward): void {
    const data: RewardData = {
      name: reward.name,
      pointsCost: reward.pointsCost,
      discount: reward.discount,
      active: !reward.active,
    };
    this.run(this.api.saveReward(this.stallId(), reward.id, data), data.active ? 'Premio activado.' : 'Premio pausado.');
  }

  private run(request: Observable<RewardProgram>, done: string): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
    request.subscribe({
      next: (program) => {
        this.program.set(program);
        this.editing.set(null);
        this.sending.set(false);
        this.notice.set(done);
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
      },
    });
  }
}
