import { DOCUMENT, InjectionToken, inject } from '@angular/core';

/** La dirección de ApiGateway la escribe el servidor en la página, para no compilar una imagen por ambiente. */
export const apiUrl = new InjectionToken<string>('apiUrl', {
  providedIn: 'root',
  factory: () =>
    inject(DOCUMENT).querySelector('meta[name="api-url"]')?.getAttribute('content') || 'http://localhost:8080',
});
