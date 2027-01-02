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

  /**
   * Registra a un cliente.
   * @param registration nombre, correo, teléfono, contraseña y versión de términos aceptada.
   * @returns el mensaje del servidor.
   */
  register(registration: Registration): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/register`, registration);
  }

  /**
   * Activa una cuenta o fija una contraseña nueva con el enlace del correo.
   * @param token código que trae el enlace.
   * @param password contraseña nueva, o null si la cuenta ya tiene una.
   * @returns termina cuando se activa.
   */
  activate(token: string, password: string | null): Observable<void> {
    return this.http.post<void>(`${this.base}/activate`, { token, password });
  }

  /**
   * Pide el correo para recuperar la contraseña.
   * @param email correo de la cuenta.
   * @returns el mensaje del servidor, igual exista o no la cuenta.
   */
  recover(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/password/recover`, { email });
  }

  /**
   * Cambia la contraseña de la sesión actual.
   * @param currentPassword contraseña actual.
   * @param newPassword contraseña nueva.
   * @returns termina cuando se cambia.
   */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.put<void>(`${this.base}/password`, { currentPassword, newPassword });
  }

  /**
   * Primer paso para entrar: correo y contraseña.
   * @param email correo.
   * @param password contraseña.
   * @param deviceToken llave del teléfono ya confirmado, si la hay.
   * @returns un reto para el código, o la sesión si el teléfono ya es conocido.
   */
  login(email: string, password: string, deviceToken?: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/login`, { email, password, deviceToken, deviceId: deviceId() });
  }

  /**
   * Segundo paso para entrar: confirma el código del correo.
   * @param challengeId reto recibido al entrar.
   * @param code código de 6 dígitos.
   * @param deviceToken llave del teléfono, si la hay.
   * @param replaceDeviceId teléfono que se quita para dejar entrar a este.
   * @returns la sesión, o la lista de teléfonos si hay que quitar uno.
   */
  verify(challengeId: string, code: string, deviceToken?: string, replaceDeviceId?: number): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/login/verify`, {
      challengeId,
      code,
      deviceToken,
      replaceDeviceId,
      deviceId: deviceId(),
    });
  }

  /**
   * Pide los teléfonos de la cuenta.
   * @returns los teléfonos registrados.
   */
  devices(): Observable<Device[]> {
    return this.http.get<Device[]>(`${this.base}/devices`);
  }

  /**
   * Quita un teléfono y cierra su sesión.
   * @param id id del teléfono.
   * @returns termina cuando se quita.
   */
  removeDevice(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/devices/${id}`);
  }

  /**
   * Vuelve a enviar el código de acceso.
   * @param challengeId reto en curso.
   * @returns termina cuando se envía.
   */
  resend(challengeId: string): Observable<void> {
    return this.http.post<void>(`${this.base}/login/resend`, { challengeId });
  }

  /**
   * Alarga la sesión actual.
   * @returns la sesión con su token nuevo.
   */
  renew(): Observable<SessionResponse> {
    return this.http.post<SessionResponse>(`${this.base}/session/renew`, null);
  }

  /**
   * Cierra la sesión en el servidor.
   * @returns termina cuando se cierra.
   */
  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/logout`, null);
  }
}
