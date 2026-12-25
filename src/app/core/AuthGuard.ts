import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './Session';

// Solo evita mostrar una pantalla vacía: quien decide los permisos es el servidor.
export const signedIn: CanActivateFn = (_route, state) =>
  inject(Session).signedIn() || inject(Router).createUrlTree(['/login'], { queryParams: { volver: state.url } });
