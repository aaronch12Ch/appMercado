import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { OrderItem, OrderStatus } from './OrderApi';

export interface Availability {
  available: boolean;
  zoneId: number | null;
}

export interface AvailableOrder {
  orderId: number;
  marketName: string;
  marketAddress: string;
  stallCount: number;
  deliveryFee: number;
}

export interface Stop {
  stallId: number;
  stallName: string;
  stallNumber: string;
  amount: number;
  items: Omit<OrderItem, 'stallProductId'>[];
}

export interface Delivery {
  orderId: number;
  status: OrderStatus;
  marketName: string;
  marketAddress: string;
  address: string;
  deliveryFee: number;
  total: number;
  stops: Stop[];
  /** Pagado por transferencia: no se paga en los locales ni se cobra al cliente. */
  prepaid?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}

@Injectable({ providedIn: 'root' })
export class DeliveryApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1/deliveries';

  availability(): Observable<Availability> {
    return this.http.get<Availability>(`${this.base}/availability`);
  }

  setAvailability(availability: Availability): Observable<Availability> {
    return this.http.put<Availability>(`${this.base}/availability`, availability);
  }

  available(): Observable<AvailableOrder[]> {
    return this.http.get<AvailableOrder[]>(`${this.base}/available`);
  }

  current(): Observable<Delivery> {
    return this.http.get<Delivery>(`${this.base}/current`);
  }

  take(orderId: number): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/take`, null);
  }

  release(orderId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${orderId}/release`, null);
  }

  pickUp(orderId: number): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/pickup`, null);
  }

  complete(orderId: number, code: string): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/complete`, { code });
  }

  move(orderId: number, latitude: number, longitude: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${orderId}/location`, { latitude, longitude });
  }
}
