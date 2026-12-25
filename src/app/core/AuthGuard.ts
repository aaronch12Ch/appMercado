import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role, Session } from './Session';

export const withRole =
  (role: Role): CanActivateFn =>
  (_route, state) => {
    const roles = inject(Session).current()?.roles;
    const router = inject(Router);
    if (!roles) {
      return router.createUrlTree(['/login'], { queryParams: { volver: state.url } });
    }
    return roles.includes(role) || router.createUrlTree(['/cuenta']);
  };

// Solo evita mostrar una pantalla vacía: quien decide los permisos es el servidor.
export const signedIn: CanActivateFn = (_route, state) =>
  inject(Session).signedIn() || inject(Router).createUrlTree(['/login'], { queryParams: { volver: state.url } });
