import { expect, test } from '@playwright/test';
import { addToCart, newPerson, signIn } from './Support';

test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:8299/__reset');
});

test('an order goes from the cart to the door', async ({ browser }) => {
  const client = await newPerson(browser);
  await client.goto('/');
  await expect(client.getByRole('link', { name: /Ver carrito/ })).toHaveCount(0);
  await client.getByRole('link', { name: /Mercado San Juan/ }).click();
  await client.getByRole('link', { name: 'Entrar para comprar' }).click();
  await signIn(client, 'client');
  await expect(client).toHaveURL(/\/mercados\/1$/);
  await client.getByRole('button', { name: 'Agregar Jitomate de Frutas Lupita' }).click();
  await client.getByRole('link', { name: /Ver carrito/ }).click();
  await client.getByLabel('Dirección de entrega').fill('Calle de prueba 5');
  await client.getByRole('button', { name: 'Hacer pedido' }).click();
  await expect(client.getByText('0042')).toBeVisible();

  const worker = await newPerson(browser);
  await signIn(worker, 'worker');
  await worker.getByRole('button', { name: 'Aceptar' }).click();
  await worker.getByRole('button', { name: 'Ya está listo' }).click();
  await expect(worker.getByText('Listo', { exact: false }).first()).toBeVisible();

  const courier = await newPerson(browser);
  await signIn(courier, 'courier');
  await courier.getByLabel('Tu zona').selectOption('1');
  await courier.getByRole('button', { name: 'Estoy disponible' }).click();
  await courier.getByRole('button', { name: 'Tomar pedido' }).click();
  await courier.getByRole('button', { name: 'Ya recogí todo' }).click();
  await courier.getByLabel('Código que te da el cliente').fill('0042');
  await courier.getByRole('button', { name: 'Entregar' }).click();
  await expect(courier.getByText(/Pedido 1 entregado/)).toBeVisible();

  await client.getByRole('link', { name: 'Mis pedidos' }).click();
  await expect(client.getByText('Entregado')).toBeVisible();
});

test('a reload keeps the cart and protected pages ask to sign in', async ({ page, browser }) => {
  await addToCart(page);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Ver carrito (1)' })).toBeVisible();
  const visitor = await newPerson(browser);
  await visitor.goto('/carrito');
  await expect(visitor).toHaveURL(/\/login\?volver=%2Fcarrito/);
  await visitor.goto('/pedidos');
  await expect(visitor).toHaveURL(/\/login\?volver=%2Fpedidos/);
});
