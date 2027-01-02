import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, throwError } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { Order } from './OrderApi';

export interface PaymentAccount {
  clabe: string;
  bank: string;
  holder: string;
}

export interface StallMoney {
  stallId: number;
  owed: number;
  monthlyFee: number;
  feePaid: boolean;
}

export interface CourierMoney {
  courierId: number;
  owed: number;
}

export type OwnerType = 'STALL' | 'MARKET';

export interface Letter {
  id: number;
  ownerType: OwnerType;
  ownerId: number;
  signer: string;
  signedOn: string;
  uploadedAt: string;
}

export const defaultFee = 200;

@Injectable({ providedIn: 'root' })
export class PaymentApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  /**
   * Nulo mientras el administrador no registre la cuenta.
   * @returns la cuenta donde se deposita, o null si aún no se registra.
   */
  account(): Observable<PaymentAccount | null> {
    return this.http
      .get<PaymentAccount>(`${this.base}/payment-account`)
      .pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error),
        ),
      );
  }

  /**
   * Guarda la cuenta donde se deposita.
   * @param account CLABE, banco y titular.
   * @returns termina cuando se guarda.
   */
  saveAccount(account: PaymentAccount): Observable<void> {
    return this.http.put<void>(`${this.base}/payment-account`, account);
  }

  /**
   * El cliente avisa que ya transfirió.
   * @param orderId id del pedido.
   * @returns el pedido actualizado.
   */
  report(orderId: number): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${orderId}/payment-report`, null);
  }

  /**
   * El administrador confirma que el dinero llegó.
   * @param orderId id del pedido.
   * @returns el pedido actualizado.
   */
  confirm(orderId: number): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${orderId}/payment-confirmation`, null);
  }

  /** @returns lo que se debe a cada local y el estado de su cuota. */
  stalls(): Observable<StallMoney[]> {
    return this.http.get<StallMoney[]>(`${this.base}/settlements`);
  }

  /** @returns lo que se debe a cada repartidor. */
  couriers(): Observable<CourierMoney[]> {
    return this.http.get<CourierMoney[]>(`${this.base}/settlements/couriers`);
  }

  /**
   * Registra un depósito a un local.
   * @param stallId id del local.
   * @param amount importe.
   * @returns termina cuando se registra.
   */
  depositToStall(stallId: number, amount: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/${stallId}/deposit`, { amount });
  }

  /**
   * Registra un depósito a un repartidor.
   * @param courierId id del repartidor.
   * @param amount importe.
   * @returns termina cuando se registra.
   */
  depositToCourier(courierId: number, amount: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/couriers/${courierId}/deposit`, { amount });
  }

  /**
   * Fija la cuota mensual de un local.
   * @param stallId id del local.
   * @param amount importe.
   * @returns termina cuando se guarda.
   */
  setFee(stallId: number, amount: number): Observable<void> {
    return this.http.put<void>(`${this.base}/settlements/${stallId}/fee`, { amount });
  }

  /**
   * Marca pagada la cuota de este mes.
   * @param stallId id del local.
   * @returns termina cuando se guarda.
   */
  payFee(stallId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/${stallId}/fee-payment`, null);
  }

  /** @returns las cartas de autorización subidas. */
  letters(): Observable<Letter[]> {
    return this.http.get<Letter[]>(`${this.base}/media/letters`);
  }

  /**
   * Sube una carta de autorización firmada.
   * @param ownerType si es de un local o de un mercado.
   * @param ownerId id del local o mercado.
   * @param file PDF o foto de la carta.
   * @param signer quién firmó.
   * @param signedOn fecha de firma (AAAA-MM-DD).
   * @returns termina cuando se sube.
   */
  uploadLetter(ownerType: OwnerType, ownerId: number, file: File, signer: string, signedOn: string): Observable<void> {
    const form = new FormData();
    form.append('file', file);
    form.append('ownerType', ownerType);
    form.append('ownerId', String(ownerId));
    form.append('signer', signer);
    form.append('signedOn', signedOn);
    return this.http.post<void>(`${this.base}/media/letters`, form);
  }

  /**
   * Descarga una carta; es privada y se pide con la sesión.
   * Se pide con la sesión: la carta no tiene dirección pública.
   * @param id id de la carta.
   * @returns el archivo.
   */
  letterFile(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/media/letters/${id}/file`, { responseType: 'blob' });
  }

  /**
   * Autoriza un local para que lo vean los clientes.
   * @param stallId id del local.
   * @returns termina cuando se autoriza.
   */
  authorizeStall(stallId: number): Observable<void> {
    return this.http.put<void>(`${this.base}/stalls/${stallId}/authorization`, null);
  }
}
