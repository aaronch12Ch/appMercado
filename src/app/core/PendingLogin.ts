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

export function savePendingLogin(challengeId: string, back: string | null, email: string): void {
  localStorage.setItem(key, JSON.stringify({ challengeId, back, email, until: Date.now() + lifetime }));
}

export function pendingLogin(): PendingLogin | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingLogin | null;
    return saved && saved.until > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

export function forgetPendingLogin(): void {
  localStorage.removeItem(key);
}
