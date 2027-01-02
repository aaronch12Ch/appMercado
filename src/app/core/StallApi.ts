import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { OrderItem, OrderStatus, PartStatus, RewardProgram } from './OrderApi';
import { Offer, Quality, Stall } from './ShopApi';

export interface StallOrder {
  id: number;
  orderId: number;
  status: PartStatus;
  orderStatus: OrderStatus;
  paymentMethod?: 'CASH' | 'TRANSFER';
  createdAt: string;
  items: OrderItem[];
}

export type StallOffer = Offer & { version: number };

export interface RewardData {
  name: string;
  pointsCost: number;
  discount: number;
  active: boolean;
}

@Injectable({ providedIn: 'root' })
export class StallApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  /** @returns el local de quien entró. */
  mine(): Observable<Stall> {
    return this.http.get<Stall>(`${this.base}/stalls/mine`);
  }

  /**
   * Abre o cierra el local.
   * @param stallId id del local.
   * @param open true para abrir.
   * @returns termina cuando se guarda.
   */
  setOpen(stallId: number, open: boolean): Observable<void> {
    return this.http.put<void>(`${this.base}/stalls/${stallId}/open`, { open });
  }

  /**
   * @param page número de página, desde 0.
   * @returns los pedidos que le tocan al local.
   */
  orders(page: number): Observable<StallOrder[]> {
    return this.http.get<StallOrder[]>(`${this.base}/stall-orders`, { params: new HttpParams().set('page', page) });
  }

  /**
   * El local acepta su parte del pedido.
   * @param partId id de esa parte.
   * @returns la parte actualizada.
   */
  accept(partId: number): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/accept`, null);
  }

  /**
   * El local avisa que ya está listo.
   * @param partId id de esa parte.
   * @returns la parte actualizada.
   */
  ready(partId: number): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/ready`, null);
  }

  /**
   * El local rechaza su parte.
   * @param partId id de esa parte.
   * @param reason motivo.
   * @returns la parte actualizada.
   */
  reject(partId: number, reason: string): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/reject`, { reason });
  }

  /**
   * Pone un producto a la venta.
   * @param stallId id del local.
   * @param productId producto del catálogo.
   * @param quality primera o segunda.
   * @param price precio.
   * @returns la oferta creada.
   */
  addOffer(stallId: number, productId: number, quality: Quality, price: number): Observable<StallOffer> {
    return this.http.post<StallOffer>(`${this.base}/stalls/${stallId}/products`, { productId, quality, price });
  }

  /**
   * Cambia precio o disponibilidad.
   * @param offer oferta, con su versión.
   * @param price precio nuevo.
   * @param available si hay existencia.
   * @returns la oferta actualizada.
   */
  changeOffer(offer: StallOffer, price: number, available: boolean): Observable<StallOffer> {
    return this.http.put<StallOffer>(`${this.base}/stalls/${offer.stallId}/products/${offer.id}`, {
      price,
      available,
      version: offer.version,
    });
  }

  /**
   * Quita un producto de la venta.
   * @param offer oferta.
   * @returns termina cuando se quita.
   */
  removeOffer(offer: StallOffer): Observable<void> {
    return this.http.delete<void>(`${this.base}/stalls/${offer.stallId}/products/${offer.id}`);
  }

  /**
   * Guarda el programa de puntos del local.
   * @param stallId id del local.
   * @param pesosPerPoint pesos que dan un punto.
   * @param active si está activo.
   * @returns el programa guardado.
   */
  saveProgram(stallId: number, pesosPerPoint: number, active: boolean): Observable<RewardProgram> {
    return this.http.put<RewardProgram>(`${this.base}/stalls/${stallId}/reward-program`, { pesosPerPoint, active });
  }

  /**
   * Crea o edita un premio.
   * @param stallId id del local.
   * @param rewardId premio que se edita, o null para crear.
   * @param reward nombre, costo en puntos y descuento.
   * @returns el programa actualizado.
   */
  saveReward(stallId: number, rewardId: number | null, reward: RewardData): Observable<RewardProgram> {
    const url = `${this.base}/stalls/${stallId}/rewards`;
    return rewardId === null
      ? this.http.post<RewardProgram>(url, reward)
      : this.http.put<RewardProgram>(`${url}/${rewardId}`, reward);
  }
}
