import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';

/**
 * Repite una acción mientras la pantalla exista y esté a la vista. Llamar desde el constructor.
 * Repite mientras la pantalla exista y la pestaña esté a la vista. Llamar desde el constructor.
 * @param action lo que se repite.
 * @param every milisegundos entre repeticiones.
 */
export function poll(action: () => void, every = 15_000): void {
  const document = inject(DOCUMENT);
  const timer = setInterval(() => {
    if (!document.hidden) {
      action();
    }
  }, every);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
}
