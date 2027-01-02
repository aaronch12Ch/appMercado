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
  templateUrl: './StallPapers.html',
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

  /** Carga cartas y cuotas. */
  constructor() {
    this.load();
  }

  /**
   * @param owner mercado o local.
   * @returns sus cartas.
   */
  protected lettersOf(owner: Owner): Letter[] {
    return this.letters().filter((letter) => letter.ownerType === owner.type && letter.ownerId === owner.id);
  }

  /**
   * @param stallId id del local.
   * @returns su cuota y estado; si no hay datos, la cuota por omisión sin pagar.
   */
  protected moneyOf(stallId: number): StallMoney {
    return (
      this.money().find((item) => item.stallId === stallId) ?? { stallId, owed: 0, monthlyFee: defaultFee, feePaid: false }
    );
  }

  /**
   * Abre la ventana para subir una carta.
   * @param owner mercado o local.
   */
  protected open(owner: Owner): void {
    this.problem.set('');
    this.uploading.set(owner);
  }

  /** Cierra esa ventana. */
  protected close(): void {
    this.problem.set('');
    this.uploading.set(null);
  }

  /**
   * Sube la carta y, si es de un local, lo autoriza.
   * @param owner mercado o local.
   * @param input selector del archivo.
   * @param signer quién firmó.
   * @param signedOn fecha de firma.
   */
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

  /**
   * Guarda la cuota mensual.
   * @param stallId id del local.
   * @param value importe escrito.
   */
  protected setFee(stallId: number, value: string): void {
    if (value === '' || Number(value) < 0) {
      this.problem.set('Escribe la cuota.');
      return;
    }
    this.working.set(`fee-${stallId}`);
    this.run(this.api.setFee(stallId, Number(value)), () => this.saved.set('Cuota guardada.'));
  }

  /**
   * Marca pagada la cuota de este mes.
   * @param stallId id del local.
   */
  protected payFee(stallId: number): void {
    this.working.set(`pay-${stallId}`);
    this.run(this.api.payFee(stallId), () => this.saved.set('Cuota marcada como pagada.'));
  }

  /**
   * Descarga una carta y avisa dónde quedó.
   * @param letter carta.
   */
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

  /**
   * Ejecuta un cambio, muestra el resultado y recarga.
   * @param request petición.
   * @param done qué hacer si sale bien.
   */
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

  /** Pide cartas y cuotas. */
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
