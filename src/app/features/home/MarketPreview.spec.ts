import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MarketPreview } from './MarketPreview';

describe('MarketPreview', () => {
  it('shows what is sold and the stalls with photos first', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(MarketPreview);
    fixture.componentRef.setInput('marketId', 7);
    const server = TestBed.inject(HttpTestingController);
    TestBed.tick();
    server
      .expectOne((request) => request.url.endsWith('/stalls'))
      .flush([
        { id: 1, name: 'Sin foto', number: '1', imageUrl: null },
        { id: 2, name: 'Lupita', number: '2', imageUrl: '/a.webp', imageUrl2: '/b.webp' },
      ]);
    server
      .expectOne((request) => request.url.endsWith('/markets/7/products'))
      .flush([
        { id: 1, stallId: 1, productName: 'Jitomate', available: true },
        { id: 2, stallId: 2, productName: 'Jitomate', available: true },
        { id: 3, stallId: 2, productName: 'Mango', available: false },
      ]);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Se vende: Jitomate');
    expect(page.textContent).not.toContain('Mango');
    expect(page.querySelector('li')!.textContent).toContain('Lupita');
    expect(page.querySelectorAll('img')).toHaveLength(2);
  });
});
