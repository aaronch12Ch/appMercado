/**
 * El acceso que espera su código. Se guarda en el navegador para que el botón del correo, que abre otra pestaña,
 * pueda terminarlo. Sin el código no sirve de nada.
 */
export interface PendingLogin {
  challengeId: string;
  until: number;
  back: string | null;
  email: string;
}

const key = 'pendingLogin';
const lifetime = 10 * 60_000;

/**
 * Recuerda el acceso que espera su código, para terminarlo desde otra pestaña.
 * @param challengeId reto en curso.
 * @param back a dónde volver después.
 * @param email correo que está entrando.
 */
export function savePendingLogin(challengeId: string, back: string | null, email: string): void {
  localStorage.setItem(key, JSON.stringify({ challengeId, back, email, until: Date.now() + lifetime }));
}

/** @returns el acceso pendiente si sigue vigente, o null. */
export function pendingLogin(): PendingLogin | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingLogin | null;
    return saved && saved.until > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

/** Borra el acceso pendiente. */
export function forgetPendingLogin(): void {
  localStorage.removeItem(key);
}
