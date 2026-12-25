import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { allPages } from './Pages';
import { Role } from './Session';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  roles: Role[];
  enabled: boolean;
  invitationPending: boolean;
  main: boolean;
}

export interface AuditEntry {
  id: number;
  entity: string;
  action: string;
  entityId: number;
  authorName: string | null;
  authorEmail: string | null;
  oldValue: unknown;
  newValue: unknown;
  occurredAt: string;
}

export interface AuditFilters {
  entity: string;
  action: string;
  from: string;
  to: string;
}

export type Kind = 'zones' | 'markets' | 'stalls' | 'categories' | 'products';

export const userPageSize = 30;
export const auditPageSize = 50;

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1';

  save(kind: Kind, id: number | null, body: object): Observable<unknown> {
    return id === null
      ? this.http.post(`${this.base}/${kind}`, body)
      : this.http.put(`${this.base}/${kind}/${id}`, body);
  }

  remove(kind: Kind, id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/${kind}/${id}`);
  }

  upload(file: File): Observable<string> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ url: string }>(`${this.base}/media/images`, form).pipe(map((saved) => saved.url));
  }

  users(page: number): Observable<User[]> {
    return this.http.get<User[]>(`${this.base}/users`, { params: new HttpParams().set('page', page) });
  }

  allUsers(): Observable<User[]> {
    return allPages((page) => this.users(page), userPageSize);
  }

  invite(name: string, email: string, role: Role): Observable<User> {
    return this.http.post<User>(`${this.base}/users`, { name, email, role });
  }

  resendInvitation(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/users/${id}/invitation`, null);
  }

  changeRole(id: number, role: Role): Observable<void> {
    return this.http.put<void>(`${this.base}/users/${id}/role`, { role });
  }

  unlock(id: number): Observable<void> {
    return this.http.put<void>(`${this.base}/users/${id}/unlock`, null);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/${id}`);
  }

  members(stallId: number): Observable<number[]> {
    return this.http.get<number[]>(`${this.base}/stalls/${stallId}/members`);
  }

  addMember(stallId: number, userId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/stalls/${stallId}/members`, { userId });
  }

  removeMember(stallId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/stalls/${stallId}/members/${userId}`);
  }

  audit(filters: AuditFilters, page: number): Observable<AuditEntry[]> {
    let params = new HttpParams().set('page', page);
    if (filters.entity) {
      params = params.set('entity', filters.entity);
    }
    if (filters.action) {
      params = params.set('action', filters.action);
    }
    // Los días se eligen en la hora del equipo; el servidor espera instantes.
    if (filters.from) {
      params = params.set('from', new Date(`${filters.from}T00:00:00`).toISOString());
    }
    if (filters.to) {
      params = params.set('to', new Date(`${filters.to}T23:59:59.999`).toISOString());
    }
    return this.http.get<AuditEntry[]>(`${this.base}/audit`, { params });
  }
}
