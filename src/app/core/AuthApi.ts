import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { SessionResponse } from './Session';

export interface Registration {
  name: string;
  email: string;
  phone: string;
  password: string;
  /** Versión del aviso y los términos que la persona aceptó. */
  acceptedTerms: string;
}

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(apiUrl) + '/api/v1/auth';

  register(registration: Registration): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/register`, registration);
  }

  activate(token: string, password: string | null): Observable<void> {
    return this.http.post<void>(`${this.base}/activate`, { token, password });
  }

  recover(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/password/recover`, { email });
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.put<void>(`${this.base}/password`, { currentPassword, newPassword });
  }

  login(email: string, password: string): Observable<{ challengeId: string }> {
    return this.http.post<{ challengeId: string }>(`${this.base}/login`, { email, password });
  }

  verify(challengeId: string, code: string): Observable<SessionResponse> {
    return this.http.post<SessionResponse>(`${this.base}/login/verify`, { challengeId, code });
  }

  resend(challengeId: string): Observable<void> {
    return this.http.post<void>(`${this.base}/login/resend`, { challengeId });
  }

  renew(): Observable<SessionResponse> {
    return this.http.post<SessionResponse>(`${this.base}/session/renew`, null);
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/logout`, null);
  }
}
