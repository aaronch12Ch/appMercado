/** La llave con la que el servidor reconoce este teléfono, una por cada correo que ha entrado aquí. */
const key = 'telefonos';

/** @returns las llaves de teléfono guardadas, una por correo. */
function saved(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/**
 * @param email correo.
 * @returns la llave de este teléfono para ese correo, o undefined.
 */
export function deviceToken(email: string): string | undefined {
  return saved()[email.trim().toLowerCase()];
}

/**
 * Guarda la llave de este teléfono para un correo.
 * @param email correo.
 * @param token llave que dio el servidor.
 */
export function rememberDevice(email: string, token: string): void {
  localStorage.setItem(key, JSON.stringify({ ...saved(), [email.trim().toLowerCase()]: token }));
}

/**
 * Distingue este aparato, para que pueda volver a entrar aunque se cierre la app sin salir.
 * Distingue este aparato, para que pueda volver a entrar aunque se haya cerrado la app sin salir.
 * @returns el identificador guardado; lo crea la primera vez.
 */
export function deviceId(): string {
  const saved = localStorage.getItem('aparato');
  if (saved) {
    return saved;
  }
  const created = crypto.randomUUID();
  localStorage.setItem('aparato', created);
  return created;
}
