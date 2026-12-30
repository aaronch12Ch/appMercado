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

  mine(): Observable<Stall> {
    return this.http.get<Stall>(`${this.base}/stalls/mine`);
  }

  setOpen(stallId: number, open: boolean): Observable<void> {
    return this.http.put<void>(`${this.base}/stalls/${stallId}/open`, { open });
  }

  orders(page: number): Observable<StallOrder[]> {
    return this.http.get<StallOrder[]>(`${this.base}/stall-orders`, { params: new HttpParams().set('page', page) });
  }

  accept(partId: number): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/accept`, null);
  }

  ready(partId: number): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/ready`, null);
  }

  reject(partId: number, reason: string): Observable<StallOrder> {
    return this.http.post<StallOrder>(`${this.base}/stall-orders/${partId}/reject`, { reason });
  }

  addOffer(stallId: number, productId: number, quality: Quality, price: number): Observable<StallOffer> {
    return this.http.post<StallOffer>(`${this.base}/stalls/${stallId}/products`, { productId, quality, price });
  }

  changeOffer(offer: StallOffer, price: number, available: boolean): Observable<StallOffer> {
    return this.http.put<StallOffer>(`${this.base}/stalls/${offer.stallId}/products/${offer.id}`, {
      price,
      available,
      version: offer.version,
    });
  }

  removeOffer(offer: StallOffer): Observable<void> {
    return this.http.delete<void>(`${this.base}/stalls/${offer.stallId}/products/${offer.id}`);
  }

  saveProgram(stallId: number, pesosPerPoint: number, active: boolean): Observable<RewardProgram> {
    return this.http.put<RewardProgram>(`${this.base}/stalls/${stallId}/reward-program`, { pesosPerPoint, active });
  }

  saveReward(stallId: number, rewardId: number | null, reward: RewardData): Observable<RewardProgram> {
    const url = `${this.base}/stalls/${stallId}/rewards`;
    return rewardId === null
      ? this.http.post<RewardProgram>(url, reward)
      : this.http.put<RewardProgram>(`${url}/${rewardId}`, reward);
  }
}
