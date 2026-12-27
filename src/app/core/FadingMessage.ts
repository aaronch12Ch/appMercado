import { effect, signal, WritableSignal } from '@angular/core';

export const messageDuration = 2000;

/** Texto de confirmación que se borra solo. Los errores no lo usan: deben dar tiempo a leerse. */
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
