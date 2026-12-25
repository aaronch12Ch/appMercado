import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce, timeout } from 'rxjs';
import { apiUrl } from './ApiUrl';

export interface Zone {
  id: number;
  name: string;
  deliveryFee: number;
}

export interface Market {
  id: number;
  zoneId: number;
  name: string;
  address: string;
}

export interface Stall {
  id: number;
  marketId: number;
  name: string;
  number: string;
  imageUrl: string | null;
  open: boolean;
}

export interface Product {
  id: number;
  categoryId: number;
  name: string;
  unit: 'KILOGRAM' | 'PIECE';
}

export interface Category {
  id: number;
  name: string;
}

export type Quality = 'FIRST' | 'SECOND';

export interface Offer {
  id: number;
  stallId: number;
  productId: number;
  productName: string;
  categoryId: number;
  unit: 'KILOGRAM' | 'PIECE';
  imageUrl: string | null;
  quality: Quality;
  price: number;
  available: boolean;
}

// El servidor entrega de 50 en 50.
const pageSize = 50;
const maxPages = 20;
const patience = 8000;

@Injectable({ providedIn: 'root' })
export class ShopApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  zones(): Observable<Zone[]> {
    return this.all<Zone>('/zones');
  }

  markets(): Observable<Market[]> {
    return this.all<Market>('/markets');
  }

  market(id: number): Observable<Market> {
    return this.http.get<Market>(`${this.base}/markets/${id}`).pipe(timeout(patience));
  }

  stalls(marketId: number): Observable<Stall[]> {
    return this.all<Stall>('/stalls', new HttpParams().set('marketId', marketId));
  }

  stall(id: number): Observable<Stall> {
    return this.http.get<Stall>(`${this.base}/stalls/${id}`).pipe(timeout(patience));
  }

  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.base}/categories`).pipe(timeout(patience));
  }

  offers(marketId: number): Observable<Offer[]> {
    return this.all<Offer>(`/markets/${marketId}/products`);
  }

  products(): Observable<Product[]> {
    return this.all<Product>('/products');
  }

  stallOffers<T extends Offer>(stallId: number): Observable<T[]> {
    return this.all<T>(`/stalls/${stallId}/products`);
  }

  /** Junta todas las páginas: buscar o comparar sobre una parte daría resultados engañosos. */
  private all<T>(path: string, params = new HttpParams()): Observable<T[]> {
    const page = (number: number) =>
      this.http
        .get<T[]>(this.base + path, { params: params.set('page', number) })
        .pipe(timeout(patience), map((items) => ({ items, number })));
    return page(0).pipe(
      expand(({ items, number }) => (items.length === pageSize && number + 1 < maxPages ? page(number + 1) : EMPTY)),
      reduce((list, { items }) => list.concat(items), [] as T[]),
    );
  }
}
