import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role, Session } from './Session';

/**
 * Crea un guardia de ruta que solo deja pasar a un rol.
 * @param role rol requerido.
 * @returns el guardia: permite el paso o redirige a entrar o a la cuenta.
 */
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

/**
 * Guardia de ruta que pide haber entrado.
 * Solo evita mostrar una pantalla vacía: quien decide los permisos es el servidor.
 * @returns true, o la redirección a la pantalla de entrar.
 */
export const signedIn: CanActivateFn = (_route, state) =>
  inject(Session).signedIn() || inject(Router).createUrlTree(['/login'], { queryParams: { volver: state.url } });
