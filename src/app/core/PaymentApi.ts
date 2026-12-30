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

  /** Nulo mientras el administrador no registre la cuenta. */
  account(): Observable<PaymentAccount | null> {
    return this.http
      .get<PaymentAccount>(`${this.base}/payment-account`)
      .pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error),
        ),
      );
  }

  saveAccount(account: PaymentAccount): Observable<void> {
    return this.http.put<void>(`${this.base}/payment-account`, account);
  }

  report(orderId: number): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${orderId}/payment-report`, null);
  }

  confirm(orderId: number): Observable<Order> {
    return this.http.post<Order>(`${this.base}/orders/${orderId}/payment-confirmation`, null);
  }

  stalls(): Observable<StallMoney[]> {
    return this.http.get<StallMoney[]>(`${this.base}/settlements`);
  }

  couriers(): Observable<CourierMoney[]> {
    return this.http.get<CourierMoney[]>(`${this.base}/settlements/couriers`);
  }

  depositToStall(stallId: number, amount: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/${stallId}/deposit`, { amount });
  }

  depositToCourier(courierId: number, amount: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/couriers/${courierId}/deposit`, { amount });
  }

  setFee(stallId: number, amount: number): Observable<void> {
    return this.http.put<void>(`${this.base}/settlements/${stallId}/fee`, { amount });
  }

  payFee(stallId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/settlements/${stallId}/fee-payment`, null);
  }

  letters(): Observable<Letter[]> {
    return this.http.get<Letter[]>(`${this.base}/media/letters`);
  }

  uploadLetter(ownerType: OwnerType, ownerId: number, file: File, signer: string, signedOn: string): Observable<void> {
    const form = new FormData();
    form.append('file', file);
    form.append('ownerType', ownerType);
    form.append('ownerId', String(ownerId));
    form.append('signer', signer);
    form.append('signedOn', signedOn);
    return this.http.post<void>(`${this.base}/media/letters`, form);
  }

  /** Se pide con la sesión: la carta no tiene dirección pública. */
  letterFile(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/media/letters/${id}/file`, { responseType: 'blob' });
  }

  authorizeStall(stallId: number): Observable<void> {
    return this.http.put<void>(`${this.base}/stalls/${stallId}/authorization`, null);
  }
}
