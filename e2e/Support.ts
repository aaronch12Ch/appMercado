import { Browser, Page, expect, test } from '@playwright/test';

export async function signIn(page: Page, who: 'client' | 'worker' | 'courier' | 'admin') {
  // Solo abre la pantalla en un navegador nuevo; si no, espera la que ya se pidió para no perder el regreso.
  if (page.url() === 'about:blank') {
    await page.goto('/login');
  }
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Correo').fill(`${who}@example.test`);
  await page.getByLabel('Contraseña', { exact: true }).fill('simulated-password');
  await page.getByRole('button', { name: 'Continuar' }).click();
  // Con los seis dígitos entra sin tocar otro botón.
  await page.getByLabel('Código').fill('123456');
  await expect(page).not.toHaveURL(/\/login/);
}

/** Cada persona usa su propio navegador, como en la vida real. */
export async function newPerson(browser: Browser): Promise<Page> {
  const context = await browser.newContext(test.info().project.use);
  return context.newPage();
}

export async function addToCart(page: Page) {
  // Para agregar hay que haber entrado.
  await page.goto('/login');
  await signIn(page, 'client');
  await page.goto('/mercados/1');
  await page.getByRole('button', { name: 'Agregar Jitomate de Frutas Lupita' }).click();
}
