import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StallPanel } from './StallPanel';

describe('StallPanel', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<StallPanel>;
  let page: HTMLElement;

  const request = (path: string, method = 'GET') =>
    server.expectOne((call) => call.method === method && call.urlWithParams.endsWith(path));
  const button = (text: string) => [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const settle = () => fixture.whenStable();
  const part = (status: string) => ({
    id: 3,
    orderId: 9,
    status,
    orderStatus: 'PLACED',
    createdAt: '2026-01-01T12:00:00Z',
    items: [{ stallProductId: 1, productName: 'Limón', quality: 'FIRST', unit: 'KILOGRAM', unitPrice: 30, quantity: 2 }],
  });
  const offer = { id: 5, stallId: 2, productName: 'Limón', quality: 'FIRST', unit: 'KILOGRAM', price: 30, available: true, version: 1 };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StallPanel);
    page = fixture.nativeElement;
    request('/stalls/mine').flush({ id: 2, marketId: 1, name: 'Lupita', number: '3', open: false });
    TestBed.tick();
    request('/stall-orders?page=0').flush([part('PENDING')]);
    await settle();
  });

  it('opens the stall and moves an order forward', async () => {
    expect(page.textContent).toContain('Tienes 1 por aceptar.');
    button('Abrir local').click();
    const open = request('/stalls/2/open', 'PUT');
    expect(open.request.body).toEqual({ open: true });
    open.flush(null);

    button('Aceptar').click();
    request('/stall-orders/3/accept', 'POST').flush(part('ACCEPTED'));
    request('/stall-orders?page=0').flush([part('ACCEPTED')]);
    await settle();
    expect(page.textContent).toContain('Cerrar local');

    button('No puedo surtirlo').click();
    await settle();
    button('Rechazar').click();
    await settle();
    server.expectNone((call) => call.method === 'POST');
    page.querySelector('input')!.value = 'Se acabó';
    button('Rechazar').click();
    const reject = request('/stall-orders/3/reject', 'POST');
    expect(reject.request.body).toEqual({ reason: 'Se acabó' });
    reject.flush(part('REJECTED'));
    request('/stall-orders?page=0').flush([part('REJECTED')]);
  });

  it('changes a price with its version and reloads on conflict', async () => {
    button('Productos').click();
    TestBed.tick();
    request('/stalls/2/products?page=0').flush([offer]);
    request('/products?page=0').flush([{ id: 1, categoryId: 1, name: 'Limón', unit: 'KILOGRAM' }]);
    await settle();

    button('Editar').click();
    await settle();
    const price = page.querySelector<HTMLInputElement>('#newPrice')!;
    price.value = '0';
    button('Guardar').click();
    server.expectNone((call) => call.method === 'PUT');
    price.value = '32.5';
    button('Guardar').click();
    const change = request('/stalls/2/products/5', 'PUT');
    expect(change.request.body).toEqual({ price: 32.5, available: true, version: 1 });
    change.flush({ detail: 'El precio cambió.' }, { status: 409, statusText: 'Conflict' });
    request('/stalls/2/products?page=0').flush([{ ...offer, version: 2 }]);
    request('/products?page=0').flush([{ id: 1, categoryId: 1, name: 'Limón', unit: 'KILOGRAM' }]);
    await settle();

    button('Agregar producto').click();
    await settle();
    page.querySelector<HTMLSelectElement>('#product')!.value = '1';
    page.querySelector<HTMLInputElement>('#price')!.value = '20';
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    const added = request('/stalls/2/products', 'POST');
    expect(added.request.body).toEqual({ productId: 1, quality: 'FIRST', price: 20 });
  });

  it('creates the reward plan and its first reward', async () => {
    button('Premios').click();
    TestBed.tick();
    request('/stalls/2/reward-program').flush(null, { status: 404, statusText: 'Not Found' });
    await settle();

    button('Crear plan').click();
    await settle();
    page.querySelector<HTMLInputElement>('#pesos')!.value = '10';
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    request('/stalls/2/reward-program', 'PUT').flush({ stallId: 2, pesosPerPoint: 10, active: true, rewards: [] });
    await settle();

    button('Nuevo premio').click();
    await settle();
    page.querySelector<HTMLInputElement>('#rewardName')!.value = 'Regalo';
    page.querySelector<HTMLInputElement>('#cost')!.value = '50';
    page.querySelector<HTMLInputElement>('#discount')!.value = '10';
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    const reward = { id: 7, stallId: 2, name: 'Regalo', pointsCost: 50, discount: 10, active: true };
    request('/stalls/2/rewards', 'POST').flush({ stallId: 2, pesosPerPoint: 10, active: true, rewards: [reward] });
    await settle();

    button('Pausar').click();
    const paused = request('/stalls/2/rewards/7', 'PUT');
    expect(paused.request.body).toMatchObject({ active: false });
  });
});
