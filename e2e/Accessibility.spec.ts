import AxeBuilder from '@axe-core/playwright';
import { Page, expect, test } from '@playwright/test';
import { addToCart, signIn } from './Support';

test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:8299/__reset');
});

/** Sin fallos automáticos de WCAG 2.2 AA y sin desplazamiento horizontal desde 320 píxeles. */
async function review(page: Page, screen: string) {
  await expect(page.getByRole('status').filter({ hasText: 'Cargando' })).toHaveCount(0);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const found = result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target)}`);
  expect.soft(found, screen).toEqual([]);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: size.height });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect.soft(width, `${screen} at 320 px`).toBeLessThanOrEqual(320);
  await page.setViewportSize(size);
}

test('public screens', async ({ page }) => {
  for (const path of ['/', '/mercados/1', '/login', '/registro', '/recuperar', '/activar#simulated', '/carrito', '/privacidad', '/terminos']) {
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await review(page, path);
  }
  await addToCart(page);
  await page.goto('/carrito');
  await review(page, 'cart with products');
});

test('client screens', async ({ page }) => {
  await addToCart(page);
  await page.getByRole('link', { name: /Ver carrito/ }).click();
  await expect(page.getByLabel('Dirección de entrega')).toBeVisible();
  await review(page, 'checkout');
  await page.getByLabel('Dirección de entrega').fill('Calle de prueba 5');
  await page.getByRole('button', { name: 'Hacer pedido' }).click();
  await expect(page.getByText('0042')).toBeVisible();
  await review(page, 'order');
  for (const [link, screen] of [['Pedidos', 'orders'], ['Puntos', 'points'], ['Mi cuenta', 'account']]) {
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: link }).click();
    await review(page, screen);
  }
});

test('stall and courier screens', async ({ page }) => {
  await signIn(page, 'worker');
  for (const tab of ['Pedidos', 'Productos', 'Premios']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await review(page, `stall ${tab}`);
  }
  await page.getByRole('link', { name: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await signIn(page, 'courier');
  await review(page, 'courier');
});

test('administration screens', async ({ page }) => {
  await signIn(page, 'admin');
  for (const tab of ['Lugares', 'Catálogo', 'Usuarios', 'Pedidos', 'Pagos', 'Historial']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await review(page, `admin ${tab}`);
  }
  await page.getByRole('button', { name: 'Lugares', exact: true }).click();
  await page.getByLabel('Ver los locales de').selectOption('1');
  await expect(page.getByText('Falta carta').first()).toBeVisible();
  await review(page, 'letters and fees');
});

test('the keyboard can skip to the content and follows each new screen', async ({ page }) => {
  await page.goto('/registro');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/\/registro$/);
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Entrar' }).click();
  await expect(page.locator('main')).toBeFocused();
});
