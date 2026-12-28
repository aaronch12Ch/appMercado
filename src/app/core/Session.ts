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
  /** Cuando vence el token en el servidor. */
  endsAt: number;
  /** Cuando se cierra si no se elige continuar. */
  windowEndsAt: number;
  continuesLeft: number;
  lastActivity: number;
  /** Repartidor con un pedido encima: no se le avisa ni se le cierra. */
  held: boolean;
  roles: Role[];
}

export const windowSeconds = 630;
export const warningSeconds = 90;
export const idlePromptSeconds = 240;
export const idleCloseSeconds = 300;

const continues = 2;
const activityStep = 5000;
const storageKey = 'session';

// El token del repartidor dura toda la jornada, así que sus periodos se cuentan aquí.
const countsHere = (roles: Role[]) => roles.includes('COURIER') && !roles.includes('ADMIN') && !roles.includes('WORKER');

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly state = signal<ActiveSession | null>(this.restore());

  readonly current = this.state.asReadonly();
  readonly signedIn = computed(() => this.state() !== null);

  start(response: SessionResponse): void {
    // Se usa la duración y no la fecha del servidor, por si el reloj del equipo está mal.
    const now = Date.now();
    const endsAt = now + response.expiresInSeconds * 1000;
    const local = countsHere(response.roles);
    this.save({
      token: response.token,
      endsAt,
      windowEndsAt: local ? Math.min(endsAt, now + windowSeconds * 1000) : endsAt,
      continuesLeft: local ? continues : Math.min(continues, response.renewalsLeft),
      lastActivity: now,
      held: false,
      roles: response.roles,
    });
  }

  /** Si continuar en este periodo no necesita pedir otro token. */
  extendsHere(): boolean {
    const session = this.state();
    return session !== null && countsHere(session.roles);
  }

  /** Abre otro periodo sin cambiar de token. Con `spend` gasta una de las veces que se puede continuar. */
  extend(spend: boolean): void {
    const session = this.state();
    if (session) {
      const now = Date.now();
      this.save({
        ...session,
        windowEndsAt: Math.min(session.endsAt, now + windowSeconds * 1000),
        continuesLeft: spend ? Math.max(0, session.continuesLeft - 1) : continues,
        lastActivity: now,
      });
    }
  }

  hold(held: boolean): void {
    const session = this.state();
    if (!session || !countsHere(session.roles) || session.held === held) {
      return;
    }
    this.save({ ...session, held });
    // Al soltar el pedido las reglas empiezan de cero.
    if (!held) {
      this.extend(false);
    }
  }

  /** Anota actividad. Con el aviso de inactividad a la vista solo cuenta si se pide continuar. */
  touch(force = false): void {
    const session = this.state();
    if (!session) {
      return;
    }
    const now = Date.now();
    const quiet = now - session.lastActivity;
    if (force || (quiet >= activityStep && quiet < idlePromptSeconds * 1000)) {
      this.save({ ...session, lastActivity: now });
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
    return session ? Math.max(0, Math.ceil((session.windowEndsAt - now) / 1000)) : 0;
  }

  idleSeconds(now = Date.now()): number {
    const session = this.state();
    return session ? Math.floor((now - session.lastActivity) / 1000) : 0;
  }

  private save(session: ActiveSession): void {
    this.state.set(session);
    // sessionStorage: sobrevive a recargar y se borra al cerrar la pestaña.
    if (this.inBrowser) {
      sessionStorage.setItem(storageKey, JSON.stringify(session));
    }
  }

  private restore(): ActiveSession | null {
    if (!this.inBrowser) {
      return null;
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as ActiveSession | null;
      return saved && saved.endsAt > Date.now() && saved.windowEndsAt && saved.lastActivity ? saved : null;
    } catch {
      return null;
    }
  }
}
