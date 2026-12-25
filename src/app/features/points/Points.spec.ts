import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Points } from './Points';

describe('Points', () => {
  it('shows the points and rewards of each stall', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const server = TestBed.inject(HttpTestingController);
    const request = (path: string) => server.expectOne((call) => call.urlWithParams.endsWith(path));
    const fixture = TestBed.createComponent(Points);
    TestBed.tick();
    request('/rewards/balances?page=0').flush([{ stallId: 2, balance: 40 }]);
    request('/stalls/2').flush({ id: 2, marketId: 1, name: 'Don Beto' });
    request('/stalls/2/reward-program').flush({
      active: true,
      rewards: [{ id: 1, name: 'Descuento', pointsCost: 50, discount: 10, active: true }],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('40 puntos');
    expect(fixture.nativeElement.textContent).toContain('Don Beto');
  });
});
