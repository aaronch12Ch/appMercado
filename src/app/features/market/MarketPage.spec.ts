import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../core/Session';
import { MarketPage } from './MarketPage';

describe('MarketPage', () => {
  let server: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
  });

  function open() {
    const fixture = TestBed.createComponent(MarketPage);
    fixture.componentRef.setInput('id', '1');
    TestBed.tick();
    return fixture;
  }

  const answer = (path: string, body: unknown) =>
    server.expectOne((request) => request.urlWithParams.endsWith(path)).flush(body as object);

  it('loads every page and lets the visitor filter by stall', async () => {
    const fixture = open();
    const stall = (id: number) => ({ id, marketId: 1, name: `Local ${id}`, number: `${id}`, imageUrl: null, open: true });
    const offer = (id: number) => ({
      id,
      stallId: id % 2 === 0 ? 2 : 1,
      productId: id,
      productName: `Producto ${id}`,
      categoryId: 1,
      unit: 'PIECE',
      imageUrl: null,
      quality: 'FIRST',
      price: 10,
      available: true,
    });
    answer('/markets/1', { id: 1, zoneId: 1, name: 'Mercado Centro', address: 'Calle 1' });
    answer('/stalls?marketId=1&page=0', [stall(1), stall(2)]);
    answer('/categories', [{ id: 1, name: 'Frutas' }]);
    answer('/markets/1/products?page=0', Array.from({ length: 50 }, (_, index) => offer(index + 1)));
    answer('/markets/1/products?page=1', [offer(51)]);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelectorAll('h3')).toHaveLength(51);
    page.querySelector<HTMLButtonElement>('.chip')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('h3')).toHaveLength(26);
  });

  it('lets only a signed in client add to the cart', async () => {
    const fixture = open();
    answer('/markets/1', { id: 1, zoneId: 1, name: 'Mercado Centro', address: 'Calle 1' });
    answer('/stalls?marketId=1&page=0', [
      { id: 1, marketId: 1, name: 'Local 1', number: '1', imageUrl: null, open: true },
    ]);
    answer('/categories', []);
    answer('/markets/1/products?page=0', [
      { id: 1, stallId: 1, productId: 1, productName: 'Jitomate', categoryId: 1, unit: 'PIECE', imageUrl: null,
        quality: 'FIRST', price: 10, available: true },
    ]);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('.step')).toBeNull();
    expect(page.textContent).toContain('Para comprar, inicia sesión.');

    TestBed.inject(Session).start({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
    await fixture.whenStable();
    expect(page.querySelector('.step')).not.toBeNull();
    expect(page.textContent).not.toContain('Para comprar, inicia sesión.');
  });

  it('says when the market does not exist', async () => {
    const fixture = open();
    server
      .expectOne((request) => request.url.endsWith('/markets/1'))
      .flush({ detail: 'No existe.' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Ese mercado no existe.');
  });
});
