import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { apiUrl } from './ApiUrl';
import { isPublicPage } from './ReturnPath';
import { Session } from './Session';

/**
 * Agrega el token a las peticiones propias y, si el servidor lo rechaza (401), cierra la sesión.
 * @param request petición que sale.
 * @param next siguiente paso de la cadena.
 * @returns la respuesta de la petición.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(Session);
  const router = inject(Router);
  const token = session.current()?.token;
  // El token solo viaja a la API propia.
  if (!token || !request.url.startsWith(inject(apiUrl) + '/')) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        session.clear();
        if (isPublicPage(router.url)) {
          // Se queda donde estaba, como visitante: lo que estaba leyendo se vuelve a pedir sin el token vencido.
          if (request.method === 'GET') {
            return next(request);
          }
        } else {
          void router.navigate(['/login'], { queryParams: { motivo: 'sesion' } });
        }
      }
      return throwError(() => error);
    }),
  );
};
