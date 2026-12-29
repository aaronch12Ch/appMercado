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
        { id: 1, name: 'Centro', deliveryFee: 25 },
        { id: 2, name: 'Vacía', deliveryFee: 30 },
      ]);
    server
      .expectOne((request) => request.url.endsWith('/markets'))
      .flush([{ id: 7, zoneId: 1, name: 'San Juan', address: 'Calle 1' }]);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('San Juan');
    expect(page.textContent).not.toContain('Vacía');
    expect(page.querySelector('a[href="/mercados/7"]')).not.toBeNull();
  });
});
