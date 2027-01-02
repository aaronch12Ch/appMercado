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

  /**
   * Crea un registro del catálogo, o lo actualiza si ya tiene id.
   * @param kind qué se guarda: zonas, mercados, locales, categorías o productos.
   * @param id id del registro que se edita, o null para crear uno.
   * @param body datos del formulario.
   * @returns el registro que responde el servidor.
   */
  save(kind: Kind, id: number | null, body: object): Observable<unknown> {
    return id === null
      ? this.http.post(`${this.base}/${kind}`, body)
      : this.http.put(`${this.base}/${kind}/${id}`, body);
  }

  /**
   * Borra un registro del catálogo.
   * @param kind qué se borra.
   * @param id id del registro.
   * @returns termina cuando el servidor confirma.
   */
  remove(kind: Kind, id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/${kind}/${id}`);
  }

  /**
   * Sube una imagen.
   * @param file archivo elegido.
   * @returns la dirección pública de la imagen guardada.
   */
  upload(file: File): Observable<string> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ url: string }>(`${this.base}/media/images`, form).pipe(map((saved) => saved.url));
  }

  /**
   * Pide una página de usuarios.
   * @param page número de página, desde 0.
   * @returns los usuarios de esa página.
   */
  users(page: number): Observable<User[]> {
    return this.http.get<User[]>(`${this.base}/users`, { params: new HttpParams().set('page', page) });
  }

  /**
   * Junta todas las páginas de usuarios.
   * @returns la lista completa de usuarios.
   */
  allUsers(): Observable<User[]> {
    return allPages((page) => this.users(page), userPageSize);
  }

  /**
   * Crea un usuario del personal y le envía su invitación por correo.
   * @param name nombre.
   * @param email correo.
   * @param role rol que tendrá.
   * @returns el usuario creado.
   */
  invite(name: string, email: string, role: Role): Observable<User> {
    return this.http.post<User>(`${this.base}/users`, { name, email, role });
  }

  /**
   * Vuelve a enviar la invitación.
   * @param id id del usuario.
   * @returns termina cuando se acepta el envío.
   */
  resendInvitation(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/users/${id}/invitation`, null);
  }

  /**
   * Cambia el rol de un usuario.
   * @param id id del usuario.
   * @param role rol nuevo.
   * @returns termina cuando se guarda.
   */
  changeRole(id: number, role: Role): Observable<void> {
    return this.http.put<void>(`${this.base}/users/${id}/role`, { role });
  }

  /**
   * Desbloquea una cuenta bloqueada por intentos fallidos.
   * @param id id del usuario.
   * @returns termina cuando se desbloquea.
   */
  unlock(id: number): Observable<void> {
    return this.http.put<void>(`${this.base}/users/${id}/unlock`, null);
  }

  /**
   * Borra un usuario.
   * @param id id del usuario.
   * @returns termina cuando se borra.
   */
  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/${id}`);
  }

  /**
   * Pide quién atiende un local.
   * @param stallId id del local.
   * @returns los ids de los usuarios asignados.
   */
  members(stallId: number): Observable<number[]> {
    return this.http.get<number[]>(`${this.base}/stalls/${stallId}/members`);
  }

  /**
   * Asigna una persona a un local.
   * @param stallId id del local.
   * @param userId id del usuario.
   * @returns termina cuando se asigna.
   */
  addMember(stallId: number, userId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/stalls/${stallId}/members`, { userId });
  }

  /**
   * Quita a una persona de un local.
   * @param stallId id del local.
   * @param userId id del usuario.
   * @returns termina cuando se quita.
   */
  removeMember(stallId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/stalls/${stallId}/members/${userId}`);
  }

  /**
   * Busca en el historial de cambios.
   * @param filters tipo, acción y rango de días; los vacíos no filtran.
   * @param page número de página, desde 0.
   * @returns las entradas del historial de esa página.
   */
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
