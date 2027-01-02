import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { allPages } from './Pages';

export interface Zone {
  id: number;
  name: string;
  deliveryFee: number;
  includedKm: number;
  feePerKm: number;
}

export interface Market {
  id: number;
  zoneId: number;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  photos?: string[];
}

export interface Stall {
  id: number;
  marketId: number;
  name: string;
  number: string;
  imageUrl: string | null;
  imageUrl2?: string | null;
  open: boolean;
  /** Falso mientras no se suba la carta de un local nuevo. */
  authorized?: boolean;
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
const patience = 8000;

@Injectable({ providedIn: 'root' })
export class ShopApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  /** @returns todas las zonas. */
  zones(): Observable<Zone[]> {
    return this.all<Zone>('/zones');
  }

  /** @returns todos los mercados. */
  markets(): Observable<Market[]> {
    return this.all<Market>('/markets');
  }

  /**
   * @param id id del mercado.
   * @returns el mercado.
   */
  market(id: number): Observable<Market> {
    return this.http.get<Market>(`${this.base}/markets/${id}`).pipe(timeout(patience));
  }

  /**
   * @param marketId id del mercado.
   * @returns sus locales.
   */
  stalls(marketId: number): Observable<Stall[]> {
    return this.all<Stall>('/stalls', new HttpParams().set('marketId', marketId));
  }

  /**
   * @param id id del local.
   * @returns el local.
   */
  stall(id: number): Observable<Stall> {
    return this.http.get<Stall>(`${this.base}/stalls/${id}`).pipe(timeout(patience));
  }

  /** @returns las categorías de productos. */
  categories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.base}/categories`).pipe(timeout(patience));
  }

  /**
   * @param marketId id del mercado.
   * @returns todo lo que se vende en el mercado, con precio.
   */
  offers(marketId: number): Observable<Offer[]> {
    return this.all<Offer>(`/markets/${marketId}/products`);
  }

  /** @returns el catálogo de productos. */
  products(): Observable<Product[]> {
    return this.all<Product>('/products');
  }

  /**
   * @param stallId id del local.
   * @returns lo que vende ese local.
   */
  stallOffers<T extends Offer>(stallId: number): Observable<T[]> {
    return this.all<T>(`/stalls/${stallId}/products`);
  }

  /**
   * Pide todas las páginas de una ruta.
   * @param path ruta de la API.
   * @param params filtros.
   * @returns la lista completa.
   */
  private all<T>(path: string, params = new HttpParams()): Observable<T[]> {
    return allPages(
      (page) => this.http.get<T[]>(this.base + path, { params: params.set('page', page) }).pipe(timeout(patience)),
      pageSize,
    );
  }
}
