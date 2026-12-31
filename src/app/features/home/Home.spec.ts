import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Home } from './Home';

describe('Home', () => {
  it('lists the markets of each zone and hides empty zones', async () => {
    TestBed.configureTestingModule({ imports: [Home], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(Home);
    const server = TestBed.inject(HttpTestingController);
    TestBed.tick();
    server
      .expectOne((request) => request.url.endsWith('/zones'))
      .flush([
        { id: 1, name: 'Centro', deliveryFee: 25, feePerKm: 7 },
        { id: 3, name: 'Sur', deliveryFee: 20, feePerKm: 0 },
        { id: 2, name: 'Vacía', deliveryFee: 30 },
      ]);
    server
      .expectOne((request) => request.url.endsWith('/markets'))
      .flush([
        { id: 7, zoneId: 1, name: 'San Juan', address: 'Calle 1', photos: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'] },
        { id: 8, zoneId: 3, name: 'Del Valle', address: 'Calle 2', photos: [] },
      ]);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('San Juan');
    expect(page.textContent).not.toContain('Vacía');
    // Solo se dice «desde» donde el envío sube con la distancia.
    expect(page.textContent).toContain('Envío: desde $25.00');
    expect(page.textContent).toContain('Envío: $20.00');
    expect(page.querySelector('a[href="/mercados/7"]')).not.toBeNull();
    const spans = [...page.querySelectorAll('li img')].map((image) => /col-span-\d/.exec(image.className)?.[0]);
    expect(spans).toEqual(['col-span-3', 'col-span-3', 'col-span-2', 'col-span-2', 'col-span-2']);
  });
});
