import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { deviceId } from './Device';
import { SessionResponse } from './Session';

export interface Registration {
  name: string;
  email: string;
  phone: string;
  password: string;
  /** Versión del aviso y los términos que la persona aceptó. */
  acceptedTerms: string;
}

export interface Device {
  id: number;
  name: string;
  lastUsedAt: string;
  current: boolean;
}

/** Falta el código (`challengeId`), la sesión ya abrió (`token`) o hay que quitar un teléfono (`devices`). */
export type LoginResponse = Partial<SessionResponse> & {
  challengeId?: string;
  deviceToken?: string;
  devices?: Device[];
};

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

  login(email: string, password: string, deviceToken?: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/login`, { email, password, deviceToken, deviceId: deviceId() });
  }

  verify(challengeId: string, code: string, deviceToken?: string, replaceDeviceId?: number): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/login/verify`, {
      challengeId,
      code,
      deviceToken,
      replaceDeviceId,
      deviceId: deviceId(),
    });
  }

  devices(): Observable<Device[]> {
    return this.http.get<Device[]>(`${this.base}/devices`);
  }

  removeDevice(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/devices/${id}`);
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
