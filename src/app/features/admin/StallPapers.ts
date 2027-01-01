import { DOCUMENT, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Observable, forkJoin, switchMap } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { saveFile } from '../../core/SaveFile';
import { Dialog } from '../../core/Dialog';
import { Letter, OwnerType, PaymentApi, StallMoney, defaultFee } from '../../core/PaymentApi';
import { Market, Stall } from '../../core/ShopApi';

interface Owner {
  type: OwnerType;
  id: number;
  name: string;
  hidden: boolean;
}

/** Cartas firmadas (privadas, solo el administrador) y cuota mensual de cada local. */
@Component({
  selector: 'app-stall-papers',
  imports: [DatePipe, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="mt-6 font-display text-xl font-bold">Cartas y cuotas</h2>
    <p class="help">Las cartas son privadas: solo el administrador las puede subir y ver.</p>
    <ul class="mt-2 grid grid-cols-1 gap-3">
      @for (owner of owners(); track owner.type + owner.id) {
        <li class="rounded-2xl border border-line bg-white p-4">
          <h3 class="font-bold">{{ owner.name }}</h3>
          @if (lettersOf(owner); as found) {
            @if (found.length) {
              <p class="text-sm font-bold text-leaf-700">
                Autorizado · firmó {{ found[0].signer }} el {{ found[0].signedOn | date: 'd/M/yyyy' }}
              </p>
              @for (letter of found; track letter.id) {
                <p class="text-sm">
                  Subida el {{ letter.uploadedAt | date: 'd/M/yyyy, h:mm a' }} ·
                  <button type="button" class="link" [disabled]="working() !== ''" (click)="download(letter)">
                    {{ working() === 'download-' + letter.id ? 'Descargando…' : 'Descargar' }}
                  </button>
                </p>
              }
            } @else {
              <p class="text-sm font-bold text-chile-700">
                Falta carta{{ owner.hidden ? ' · oculto a los clientes' : '' }}
              </p>
            }
          }
          <button type="button" class="link" [attr.aria-label]="'Subir carta de ' + owner.name.replace('Carta del mercado: ', '')" (click)="open(owner)">
            Subir carta…
          </button>
          @if (owner.type === 'STALL') {
            @let money = moneyOf(owner.id);
            <div class="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
              <label class="label mt-0">
                Cuota mensual
                <input #fee class="field mt-1 w-28 font-normal" type="number" min="0" step="50" [value]="money.monthlyFee" />
              </label>
              <button type="button" class="button button-light" [disabled]="sending()" (click)="setFee(owner.id, fee.value)">
                {{ working() === 'fee-' + owner.id ? 'Guardando…' : 'Guardar cuota' }}
              </button>
            </div>
            <p class="mt-2 text-sm">
              Cuota de este mes: <strong>{{ money.feePaid ? 'pagada' : 'pendiente' }}</strong>
              @if (!money.feePaid) {
                · <button type="button" class="link" [disabled]="sending()" (click)="payFee(owner.id)">
                  {{ working() === 'pay-' + owner.id ? 'Guardando…' : 'Marcar pagada' }}
                </button>
              }
            </p>
          }
        </li>
      }
    </ul>
    <div aria-live="polite">
      @if (problem() && !uploading()) {
        <p class="alert fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md shadow-lg" role="alert">
          {{ problem() }} <button type="button" class="link" (click)="problem.set('')">Cerrar</button>
        </p>
      }
      @if (saved()) {
        <p class="notice fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md shadow-lg">
          {{ saved() }} <button type="button" class="link" (click)="saved.set('')">Cerrar</button>
        </p>
      }
    </div>
    @if (uploading(); as owner) {
      <app-dialog [heading]="owner.type === 'MARKET' ? owner.name : 'Carta de ' + owner.name" (dismissed)="close()">
        <label class="label" for="letter">Carta firmada (PDF, JPG o PNG, hasta 5 MB)</label>
        <input #file id="letter" class="field" type="file" accept="application/pdf,image/jpeg,image/png" />
        <label class="label" for="signer">Quién firmó</label>
        <input #signer id="signer" class="field" maxlength="120" />
        <label class="label" for="signed">Fecha de firma</label>
        <input #signed id="signed" class="field" type="date" />
        @if (problem()) {
          <p class="alert mt-3" role="alert">{{ problem() }}</p>
        }
        <div class="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" class="button" [disabled]="sending()" (click)="upload(owner, file, signer.value, signed.value)">
            {{ sending() ? 'Subiendo…' : 'Subir carta' }}
          </button>
          <button type="button" class="link" (click)="close()">Volver</button>
        </div>
      </app-dialog>
    }
  `,
})
export class StallPapers {
  private readonly api = inject(PaymentApi);
  private readonly document = inject(DOCUMENT);

  readonly market = input.required<Market>();
  readonly stalls = input.required<Stall[]>();
  /** Un local acaba de quedar visible: hay que volver a leer la lista. */
  readonly changed = output<void>();

  protected readonly letters = signal<Letter[]>([]);
  private readonly money = signal<StallMoney[]>([]);
  protected readonly uploading = signal<Owner | null>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly saved = signal('');
  /** El botón que está trabajando, para decirlo en él. */
  protected readonly working = signal('');

  protected readonly owners = computed<Owner[]>(() => [
    { type: 'MARKET', id: this.market().id, name: `Carta del mercado: ${this.market().name}`, hidden: false },
    ...this.stalls().map((stall) => ({
      type: 'STALL' as const,
      id: stall.id,
      name: `${stall.name} · local ${stall.number}`,
      hidden: stall.authorized === false,
    })),
  ]);

  constructor() {
    this.load();
  }

  protected lettersOf(owner: Owner): Letter[] {
    return this.letters().filter((letter) => letter.ownerType === owner.type && letter.ownerId === owner.id);
  }

  protected moneyOf(stallId: number): StallMoney {
    return (
      this.money().find((item) => item.stallId === stallId) ?? { stallId, owed: 0, monthlyFee: defaultFee, feePaid: false }
    );
  }

  protected open(owner: Owner): void {
    this.problem.set('');
    this.uploading.set(owner);
  }

  protected close(): void {
    this.problem.set('');
    this.uploading.set(null);
  }

  protected upload(owner: Owner, input: HTMLInputElement, signer: string, signedOn: string): void {
    const file = input.files?.[0];
    if (!file || !signer.trim() || !signedOn) {
      this.problem.set('Elige el archivo y escribe quién firmó y cuándo.');
      return;
    }
    const upload = this.api.uploadLetter(owner.type, owner.id, file, signer.trim(), signedOn);
    // Con la carta guardada, el local ya se puede mostrar.
    this.run(
      owner.type === 'STALL' ? upload.pipe(switchMap(() => this.api.authorizeStall(owner.id))) : upload,
      () => {
        this.uploading.set(null);
        this.changed.emit();
      },
    );
  }

  protected setFee(stallId: number, value: string): void {
    if (value === '' || Number(value) < 0) {
      this.problem.set('Escribe la cuota.');
      return;
    }
    this.working.set(`fee-${stallId}`);
    this.run(this.api.setFee(stallId, Number(value)), () => this.saved.set('Cuota guardada.'));
  }

  protected payFee(stallId: number): void {
    this.working.set(`pay-${stallId}`);
    this.run(this.api.payFee(stallId), () => this.saved.set('Cuota marcada como pagada.'));
  }

  protected download(letter: Letter): void {
    this.working.set(`download-${letter.id}`);
    this.problem.set('');
    this.saved.set('');
    this.api.letterFile(letter.id).subscribe({
      next: (file) => {
        const extension = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
        saveFile(this.document, file, `carta-${letter.id}.${extension}`)
          .then(
            (message) => this.saved.set(message || 'Descarga iniciada.'),
            (error: unknown) => this.problem.set(error instanceof Error ? error.message : errorMessage(error)),
          )
          .finally(() => this.working.set(''));
      },
      error: (error: unknown) => {
        this.working.set('');
        this.problem.set(errorMessage(error));
      },
    });
  }

  private run(request: Observable<unknown>, done: () => void = () => undefined): void {
    this.sending.set(true);
    this.problem.set('');
    this.saved.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.working.set('');
        done();
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.working.set('');
        this.problem.set(errorMessage(error));
      },
    });
  }

  private load(): void {
    forkJoin({ letters: this.api.letters(), money: this.api.stalls() }).subscribe({
      next: ({ letters, money }) => {
        this.letters.set(letters);
        this.money.set(money);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }
}
