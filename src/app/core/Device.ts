/** La llave con la que el servidor reconoce este teléfono, una por cada correo que ha entrado aquí. */
const key = 'telefonos';

function saved(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export function deviceToken(email: string): string | undefined {
  return saved()[email.trim().toLowerCase()];
}

export function rememberDevice(email: string, token: string): void {
  localStorage.setItem(key, JSON.stringify({ ...saved(), [email.trim().toLowerCase()]: token }));
}

/** Distingue este aparato, para que pueda volver a entrar aunque se haya cerrado la app sin salir. */
export function deviceId(): string {
  const saved = localStorage.getItem('aparato');
  if (saved) {
    return saved;
  }
  const created = crypto.randomUUID();
  localStorage.setItem('aparato', created);
  return created;
}
