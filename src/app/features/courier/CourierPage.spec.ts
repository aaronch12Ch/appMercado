import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CourierPage } from './CourierPage';

describe('CourierPage', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<CourierPage>;
  let page: HTMLElement;

  const request = (path: string, method = 'GET') =>
    server.expectOne((call) => call.method === method && call.url.endsWith(path));
  const button = (text: string) => [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const settle = () => fixture.whenStable();
  const delivery = {
    orderId: 4,
    status: 'READY',
    marketName: 'San Juan',
    marketAddress: 'x',
    address: 'Calle 1',
    deliveryFee: 25,
    total: 85,
    stops: [{ stallId: 2, stallName: 'Beto', stallNumber: '6', amount: 60, items: [] }],
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CourierPage);
    page = fixture.nativeElement;
    request('/zones').flush([{ id: 1, name: 'Centro', deliveryFee: 25 }]);
    request('/availability').flush({ available: false, zoneId: null });
    request('/current').flush(null, { status: 404, statusText: 'Not Found' });
    await settle();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('takes an order, picks it up, shares the location and delivers it', async () => {
    button('Estoy disponible').click();
    server.expectNone((call) => call.method === 'PUT');
    page.querySelector('select')!.value = '1';
    button('Estoy disponible').click();
    request('/availability', 'PUT').flush({ available: true, zoneId: 1 });
    request('/available').flush([{ orderId: 4, marketName: 'San Juan', marketAddress: 'x', stallCount: 1, deliveryFee: 25 }]);
    await settle();

    button('Tomar pedido').click();
    request('/4/take', 'POST').flush(delivery);
    await settle();
    expect(page.textContent).toContain('Cobra $85.00');
    const routes = [...page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')];
    expect(routes.map((link) => link.href)).toEqual([
      'https://www.google.com/maps/dir/?api=1&destination=San%20Juan%2C%20x',
      'https://www.google.com/maps/dir/?api=1&destination=Calle%201',
    ]);

    button('Ya recogí todo').click();
    request('/4/pickup', 'POST').flush({ ...delivery, status: 'PICKED_UP' });
    await settle();

    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (found: (position: unknown) => void) => found({ coords: { latitude: 19, longitude: -99 } }),
      },
    });
    button('Compartir mi ubicación').click();
    const location = request('/4/location', 'POST');
    expect(location.request.body).toEqual({ latitude: 19, longitude: -99 });
    location.flush(null);
    await settle();

    const code = page.querySelector<HTMLInputElement>('#code')!;
    code.value = '12';
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    server.expectNone((call) => call.url.endsWith('/complete'));
    code.value = '0042';
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    request('/4/complete', 'POST').flush({ ...delivery, status: 'DELIVERED' });
    request('/available').flush([]);
    await settle();
    expect(page.textContent).toContain('entregado');
    expect(page.textContent).toContain('Dejar de recibir pedidos');
  });
});
