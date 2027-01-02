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

  /** @returns si el repartidor está disponible y en qué zona. */
  availability(): Observable<Availability> {
    return this.http.get<Availability>(`${this.base}/availability`);
  }

  /**
   * Cambia la disponibilidad del repartidor.
   * @param availability disponible o no, y la zona.
   * @returns la disponibilidad guardada.
   */
  setAvailability(availability: Availability): Observable<Availability> {
    return this.http.put<Availability>(`${this.base}/availability`, availability);
  }

  /** @returns los pedidos listos que se pueden tomar. */
  available(): Observable<AvailableOrder[]> {
    return this.http.get<AvailableOrder[]>(`${this.base}/available`);
  }

  /** @returns la entrega que el repartidor tiene en curso. */
  current(): Observable<Delivery> {
    return this.http.get<Delivery>(`${this.base}/current`);
  }

  /**
   * El repartidor toma un pedido.
   * @param orderId id del pedido.
   * @returns la entrega con sus paradas.
   */
  take(orderId: number): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/take`, null);
  }

  /**
   * Suelta un pedido antes de recogerlo.
   * @param orderId id del pedido.
   * @returns termina cuando se libera.
   */
  release(orderId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${orderId}/release`, null);
  }

  /**
   * Marca el pedido como recogido.
   * @param orderId id del pedido.
   * @returns la entrega actualizada.
   */
  pickUp(orderId: number): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/pickup`, null);
  }

  /**
   * Termina la entrega con el código del cliente.
   * @param orderId id del pedido.
   * @param code código que da el cliente.
   * @returns la entrega terminada.
   */
  complete(orderId: number, code: string): Observable<Delivery> {
    return this.http.post<Delivery>(`${this.base}/${orderId}/complete`, { code });
  }

  /**
   * Manda la ubicación del repartidor.
   * @param orderId id del pedido.
   * @param latitude latitud.
   * @param longitude longitud.
   * @returns termina cuando se guarda.
   */
  move(orderId: number, latitude: number, longitude: number): Observable<void> {
    return this.http.post<void>(`${this.base}/${orderId}/location`, { latitude, longitude });
  }
}
