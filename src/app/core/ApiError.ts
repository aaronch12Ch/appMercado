import { HttpErrorResponse } from '@angular/common/http';

/**
 * Convierte un error de una petición en un mensaje para la persona.
 * El mensaje en español que manda el servidor, o uno genérico si no hubo respuesta útil.
 * @param error lo que falló.
 * @returns el mensaje en español del servidor, o uno genérico si no hubo respuesta útil.
 */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No pudimos conectar. Revisa tu internet e intenta de nuevo.';
    }
    if (error.status === 429) {
      return error.error?.detail ?? 'Demasiados intentos. Espera unos minutos.';
    }
    const fields = Object.values((error.error?.errors ?? {}) as Record<string, string>);
    if (fields.length > 0) {
      return fields.join(' ');
    }
    if (error.error?.detail) {
      return error.error.detail;
    }
  }
  return 'Algo salió mal. Intenta más tarde.';
}
