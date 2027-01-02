import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { Offer, Quality } from './ShopApi';

export type OrderStatus = 'PLACED' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';
export type PartStatus = 'PENDING' | 'ACCEPTED' | 'READY' | 'REJECTED';

export type PaymentMethod = 'CASH' | 'TRANSFER';

export interface OrderItem {
  stallProductId: number;
  productName: string;
  quality: Quality;
  unit: Offer['unit'];
  unitPrice: number;
  quantity: number;
}

export interface OrderPart {
  id: number;
  stallId: number;
  status: PartStatus;
  rejectReason: string | null;
  items: OrderItem[];
}

export interface Order {
  id: number;
  marketId: number;
  status: OrderStatus;
  deliveryAddress: string;
  deliveryCode: string | null;
  deliveryFee: number;
  discount: number;
  total: number;
  cancelReason: string | null;
  decisionPending: boolean;
  createdAt: string;
  parts: OrderPart[];
  deliveryLatitude?: number | null;
  deliveryLongitude?: number | null;
  paymentMethod?: PaymentMethod;
  paymentReported?: boolean;
  paid?: boolean;
  paidAmount?: number | null;
}

/**
 * Calcula lo que hay que devolver a quien pagó por transferencia y no recibió todo.
 * Lo que hay que regresarle a quien pagó por transferencia y al final no recibió todo.
 * @param order pedido.
 * @returns importe a devolver, o 0.
 */
export function refundDue(order: Order): number {
  if (!order.paid || order.paidAmount == null) {
    return 0;
  }
  const cents = Math.round((order.paidAmount - (order.status === 'CANCELLED' ? 0 : order.total)) * 100);
  return Math.max(0, cents) / 100;
}

export interface NewOrder {
  paymentMethod?: PaymentMethod;
  requestId: string;
  marketId: number;
  address: string;
  items: { stallProductId: number; quantity: number; expectedPrice: number }[];
  rewardId: number | null;
  expectedDeliveryFee?: number | null;
  latitude?: number;
  longitude?: number;
}

export interface Balance {
  stallId: number;
  balance: number;
}

export interface Reward {
  id: number;
  stallId: number;
  name: string;
  pointsCost: number;
  discount: number;
  active: boolean;
}

export interface RewardProgram {
  stallId: number;
  pesosPerPoint: number;
  active: boolean;
  rewards: Reward[];
}

export interface Point {
  latitude: number;
  longitude: number;
  at: string;
}

export const orderPageSize = 20;
export const balancePageSize = 50;

export const statusNames: Record<OrderStatus, string> = {
  PLACED: 'Recibido',
  PREPARING: 'Preparando',
  READY: 'Listo para el repartidor',
  PICKED_UP: 'En camino',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

export const partNames: Record<PartStatus, string> = {
  PENDING: 'Esperando al local',
  ACCEPTED: 'Preparando',
  READY: 'Listo',
  REJECTED: 'No se pudo surtir',
};

@Injectable({ providedIn: 'root' })
export class OrderApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  /**
   * Envía un pedido nuevo.
   * @param order productos, dirección, pago y premio.
   * @returns el pedido creado.
   */
  place(order: NewOrder): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders`, order);
  }

  /**
   * @param page número de página, desde 0.
   * @returns los pedidos del cliente.
   */
  list(page: number): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.base}/orders`, { params: new HttpParams().set('page', page) });
  }

  /**
   * @param id id del pedido.
   * @returns el pedido.
   */
  order(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.base}/orders/${id}`);
  }

  /**
   * Continúa el pedido sin lo que un local rechazó.
   * @param id id del pedido.
   * @returns el pedido actualizado.
   */
  carryOn(id: number): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${id}/continue`, null);
  }

  /**
   * Cancela un pedido.
   * @param id id del pedido.
   * @param reason motivo, opcional.
   * @returns el pedido cancelado.
   */
  cancel(id: number, reason?: string): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${id}/cancel`, reason ? { reason } : null);
  }

  /**
   * @param id id del pedido.
   * @returns la última ubicación del repartidor.
   */
  location(id: number): Observable<Point> {
    return this.http.get<Point>(`${this.base}/deliveries/${id}/location`);
  }

  /**
   * @param page número de página.
   * @returns los puntos del cliente en cada local.
   */
  balances(page = 0): Observable<Balance[]> {
    return this.http.get<Balance[]>(`${this.base}/rewards/balances`, { params: new HttpParams().set('page', page) });
  }

  /**
   * @param stallId id del local.
   * @returns su programa de puntos y premios.
   */
  program(stallId: number): Observable<RewardProgram> {
    return this.http.get<RewardProgram>(`${this.base}/stalls/${stallId}/reward-program`);
  }
}
