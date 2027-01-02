import { effect, signal, WritableSignal } from '@angular/core';

export const messageDuration = 2000;

/**
 * Crea un texto de confirmación que se borra solo. No usar para errores.
 * Texto de confirmación que se borra solo. Los errores no lo usan: deben dar tiempo a leerse.
 * @returns la señal donde escribir el mensaje.
 */
export function fadingMessage(): WritableSignal<string> {
  const message = signal('');
  effect((onCleanup) => {
    if (message()) {
      const timer = setTimeout(() => message.set(''), messageDuration);
      onCleanup(() => clearTimeout(timer));
    }
  });
  return message;
}
