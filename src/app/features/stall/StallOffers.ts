import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { errorMessage } from '../../core/ApiError';
import { Dialog } from '../../core/Dialog';
import { Product, Quality, ShopApi } from '../../core/ShopApi';
import { StallApi, StallOffer } from '../../core/StallApi';
import { fadingMessage } from '../../core/FadingMessage';

/**
 * Mayor que cero y con dos decimales como máximo.
 * @param price precio.
 * @returns true si es válido.
 */
export const validPrice = (price: number) => price >= 0.01 && /^\d+(\.\d{1,2})?$/.test(String(price));

@Component({
  selector: 'app-stall-offers',
  imports: [CurrencyPipe, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './StallOffers.html',
})
export class StallOffers implements OnInit {
  private readonly api = inject(StallApi);
  private readonly shop = inject(ShopApi);

  readonly stallId = input.required<number>();

  protected readonly offers = signal<StallOffer[] | null>(null);
  protected readonly products = signal<Product[]>([]);
  protected readonly sending = signal(false);
  protected readonly removing = signal<number | null>(null);
  protected readonly adding = signal(false);
  protected readonly editing = signal<StallOffer | null>(null);
  protected readonly problem = signal('');
  protected readonly notice = fadingMessage();

  /** Carga los productos del local. */
  ngOnInit(): void {
    this.load();
  }

  /** Pide lo que vende el local y el catálogo. */
  protected load(): void {
    forkJoin({
      offers: this.shop.stallOffers<StallOffer>(this.stallId()),
      products: this.shop.products(),
    }).subscribe({
      next: ({ offers, products }) => {
        this.offers.set(offers);
        this.products.set(products);
      },
      error: (error: unknown) => this.problem.set(errorMessage(error)),
    });
  }

  /** Abre la ventana para agregar un producto. */
  protected openAdd(): void {
    this.problem.set('');
    this.adding.set(true);
  }

  /**
   * Abre la ventana para editar.
   * @param offer producto.
   */
  protected openEdit(offer: StallOffer): void {
    this.problem.set('');
    this.editing.set(offer);
  }

  /** Cierra las ventanas. */
  protected close(): void {
    this.problem.set('');
    this.adding.set(false);
    this.editing.set(null);
  }

  /**
   * Guarda precio y existencia.
   * @param offer producto.
   * @param price precio escrito.
   * @param available si hay.
   */
  protected save(offer: StallOffer, price: string, available: boolean): void {
    if (!validPrice(Number(price))) {
      this.problem.set('Escribe un precio mayor que cero, con dos decimales como máximo.');
      return;
    }
    this.run(this.api.changeOffer(offer, Number(price), available), `${offer.productName} guardado.`);
  }

  /**
   * Pone un producto a la venta.
   * @param event envío del formulario.
   * @param product id del producto.
   * @param quality calidad.
   * @param price precio escrito.
   */
  protected add(event: Event, product: string, quality: string, price: string): void {
    event.preventDefault();
    if (!product || !validPrice(Number(price))) {
      this.problem.set('Elige un producto y escribe un precio válido.');
      return;
    }
    this.run(
      this.api.addOffer(this.stallId(), Number(product), quality as Quality, Number(price)),
      'Producto agregado.',
    );
  }

  /**
   * Quita un producto de la venta.
   * @param offer producto.
   */
  protected remove(offer: StallOffer): void {
    this.run(this.api.removeOffer(offer), `${offer.productName} quitado.`);
  }

  /**
   * Ejecuta un cambio, avisa y recarga; si otro lo cambió antes, muestra lo actual.
   * @param request petición.
   * @param done mensaje de éxito.
   */
  private run(request: Observable<unknown>, done: string): void {
    this.sending.set(true);
    this.problem.set('');
    this.notice.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.removing.set(null);
        this.notice.set(done);
        this.close();
        this.load();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        this.problem.set(errorMessage(error));
        // Alguien más lo cambió: se muestra lo actual.
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.editing.set(null);
          this.adding.set(false);
          this.load();
        }
      },
    });
  }
}
