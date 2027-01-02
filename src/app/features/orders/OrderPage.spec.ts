import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { OrderPage } from './OrderPage';
import { Orders } from './Orders';

const order = {
  id: 4,
  marketId: 1,
  status: 'PREPARING',
  deliveryAddress: 'Calle 1',
  deliveryCode: '0042',
  deliveryFee: 25,
  discount: 0,
  total: 85,
  cancelReason: null,
  decisionPending: true,
  createdAt: '2026-01-01T12:00:00Z',
  parts: [{ id: 1, stallId: 2, status: 'REJECTED', rejectReason: 'Sin producto', items: [] }],
};

describe('orders', () => {
  let server: HttpTestingController;
  const request = (path: string) => server.expectOne((call) => call.urlWithParams.endsWith(path));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.useRealTimers());

  it('asks what to do after a rejection, then follows the courier until it ends', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('id', '4');
    TestBed.tick();
    request('/orders/4').flush(order);
    request('/stalls?marketId=1&page=0').flush([{ id: 2, name: 'Don Beto' }]);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Don Beto');
    expect(page.textContent).toContain('0042');

    const carryOn = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Continuar'))!;
    carryOn.click();
    request('/orders/4/continue').flush({ ...order, decisionPending: false, status: 'PICKED_UP' });
    request('/deliveries/4/location').flush({ latitude: 19.4, longitude: -99.1, at: '2026-01-01T12:10:00Z' });
    await fixture.whenStable();
    expect(page.textContent).toContain('Última ubicación del repartidor');
    expect(page.querySelector('app-map-view')?.textContent).toContain('Repartidor');

    vi.advanceTimersByTime(15_000);
    request('/orders/4').flush({ ...order, status: 'DELIVERED', decisionPending: false });
    await fixture.whenStable();
    expect(page.textContent).not.toContain('0042');
    vi.advanceTimersByTime(60_000);
    server.expectNone(() => true);
  });

  it('shows a delivered order without parts still marked as ready', async () => {
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('id', '4');
    TestBed.tick();
    const parts = [
      { id: 1, stallId: 2, status: 'READY', rejectReason: null, items: [] },
      { id: 2, stallId: 3, status: 'REJECTED', rejectReason: 'Sin producto', items: [] },
    ];
    request('/orders/4').flush({ ...order, status: 'DELIVERED', decisionPending: false, parts });
    request('/stalls?marketId=1&page=0').flush([]);
    await fixture.whenStable();
    const states = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li > p')].map((p) =>
      p.textContent?.trim(),
    );
    expect(states).toEqual(['Entregado', 'No se pudo surtir: Sin producto']);
  });

  it('cancels only after confirming', async () => {
    const fixture = TestBed.createComponent(OrderPage);
    fixture.componentRef.setInput('id', '4');
    TestBed.tick();
    request('/orders/4').flush({ ...order, status: 'PLACED', decisionPending: false, parts: [] });
    request('/stalls?marketId=1&page=0').flush([]);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const button = (text: string) => [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
    button('Cancelar pedido').click();
    await fixture.whenStable();
    server.expectNone(() => true);
    button('Sí, cancelar').click();
    request('/orders/4/cancel').flush({ ...order, status: 'CANCELLED', decisionPending: false });
    await fixture.whenStable();
    expect(page.textContent).toContain('Cancelado');
  });

  it('lists orders page by page', async () => {
    const fixture = TestBed.createComponent(Orders);
    request('/orders?page=0').flush(Array.from({ length: 20 }, (_, index) => ({ ...order, id: index + 1 })));
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    page.querySelector('button')!.click();
    request('/orders?page=1').flush([{ ...order, id: 21 }]);
    await fixture.whenStable();
    expect(page.querySelectorAll('li')).toHaveLength(21);
    expect(page.querySelector('button')).toBeNull();
  });
});
