import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';

export type Role = 'ADMIN' | 'WORKER' | 'COURIER' | 'CLIENT';

export interface SessionResponse {
  token: string;
  expiresInSeconds: number;
  renewalsLeft: number;
  roles: Role[];
}

export interface ActiveSession {
  token: string;
  endsAt: number;
  renewalsLeft: number;
  roles: Role[];
}

const storageKey = 'session';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly state = signal<ActiveSession | null>(this.restore());

  readonly current = this.state.asReadonly();
  readonly signedIn = computed(() => this.state() !== null);

  start(response: SessionResponse): void {
    // Se usa la duración y no la fecha del servidor, por si el reloj del equipo está mal.
    const session: ActiveSession = {
      token: response.token,
      endsAt: Date.now() + response.expiresInSeconds * 1000,
      renewalsLeft: response.renewalsLeft,
      roles: response.roles,
    };
    this.state.set(session);
    // sessionStorage: sobrevive a recargar y se borra al cerrar la pestaña.
    if (this.inBrowser) {
      sessionStorage.setItem(storageKey, JSON.stringify(session));
    }
  }

  clear(): void {
    this.state.set(null);
    if (this.inBrowser) {
      sessionStorage.removeItem(storageKey);
    }
  }

  secondsLeft(now = Date.now()): number {
    const session = this.state();
    return session ? Math.max(0, Math.ceil((session.endsAt - now) / 1000)) : 0;
  }

  private restore(): ActiveSession | null {
    if (!this.inBrowser) {
      return null;
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as ActiveSession | null;
      return saved && saved.endsAt > Date.now() ? saved : null;
    } catch {
      return null;
    }
  }
}
