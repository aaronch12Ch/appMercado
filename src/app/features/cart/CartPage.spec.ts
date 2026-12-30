import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Cart } from '../../core/Cart';
import { Session } from '../../core/Session';
import { CartPage } from './CartPage';

describe('CartPage', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<CartPage>;
  let page: HTMLElement;

  const request = (path: string) => server.expectOne((call) => call.urlWithParams.endsWith(path));

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    TestBed.inject(Session).start({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
    TestBed.inject(Cart).add(
      { id: 1, name: 'Centro' },
      { stallProductId: 5, stallId: 2, stallName: 'Beto', productName: 'Limón', quality: 'FIRST', unit: 'KILOGRAM', price: 30 },
    );
    fixture = TestBed.createComponent(CartPage);
    page = fixture.nativeElement;
    TestBed.tick();
    request('/payment-account').flush({ clabe: '032180000118359719', bank: 'Banco', holder: 'Titular' });
    request('/markets/1').flush({ id: 1, zoneId: 3, name: 'Centro', address: 'x' });
    request('/zones?page=0').flush([{ id: 3, name: 'Z', deliveryFee: 25 }]);
    request('/rewards/balances?page=0').flush([{ stallId: 2, balance: 100 }]);
    request('/stalls/2/reward-program').flush({
      stallId: 2,
      pesosPerPoint: 10,
      active: true,
      rewards: [{ id: 8, stallId: 2, name: 'Descuento', pointsCost: 50, discount: 100, active: true }],
    });
    await fixture.whenStable();
  });

  async function send() {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    TestBed.tick();
  }

  function write(address: string) {
    const area = page.querySelector('textarea')!;
    area.value = address;
    area.dispatchEvent(new Event('input'));
  }

  it('limits the reward to what is bought and retries with the same identifier', async () => {
    const select = page.querySelector('select')!;
    select.value = '8';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(page.textContent).toContain('−$30.00');
    expect(page.textContent).toContain('$25.00');

    await send();
    server.expectNone((call) => call.method === 'POST');
    write('Calle 1');
    await send();
    const first = request('/orders');
    expect(first.request.body).toMatchObject({ marketId: 1, rewardId: 8, items: [{ stallProductId: 5, expectedPrice: 30 }] });
    first.flush(null, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await send();
    const second = request('/orders');
    expect(second.request.body.requestId).toBe(first.request.body.requestId);
    second.flush({ id: 42 });
    expect(navigate).toHaveBeenCalledWith(['/pedidos', 42]);
    expect(TestBed.inject(Cart).lines()).toHaveLength(0);
  });

  it('pays in cash unless the client chooses a transfer', async () => {
    write('Calle 1');
    await send();
    const cash = request('/orders');
    expect(cash.request.body.paymentMethod).toBe('CASH');
    cash.flush(null, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();

    page.querySelectorAll<HTMLInputElement>('input[type=radio]')[1].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(page.textContent).toContain('30 minutos');
    await send();
    const transfer = request('/orders');
    expect(transfer.request.body.paymentMethod).toBe('TRANSFER');
    transfer.flush(null, { status: 503, statusText: 'Unavailable' });
  });

  it('sends the delivery point only when the client marks one', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (found: (position: unknown) => void) =>
          found({ coords: { latitude: 19.4, longitude: -99.1 } }),
      },
    });
    const button = [...page.querySelectorAll('button')].find((b) => b.textContent?.includes('Usar mi ubicación'))!;
    button.click();
    vi.unstubAllGlobals();
    write('Calle 1');
    await send();
    const call = request('/orders');
    expect(call.request.body).toMatchObject({ latitude: 19.4, longitude: -99.1 });
    call.flush(null, { status: 503, statusText: 'Unavailable' });
  });

  it('updates the prices when the server says they changed', async () => {
    write('Calle 1');
    await send();
    request('/orders').flush({ detail: 'El precio cambió.' }, { status: 409, statusText: 'Conflict' });
    request('/markets/1/products?page=0').flush([{ id: 5, price: 33, available: true }]);
    TestBed.tick();
    expect(TestBed.inject(Cart).lines()[0].price).toBe(33);
  });
});
