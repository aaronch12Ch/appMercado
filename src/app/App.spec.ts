import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './App';
import { Session } from './core/Session';

describe('App session warning', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  });

  afterEach(() => vi.useRealTimers());

  it('warns before the session ends, renews it and closes it when time runs out', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const session = TestBed.inject(Session);
    session.start({ token: 't', expiresInSeconds: 90, renewalsLeft: 1, roles: ['ADMIN'] });
    const fixture = TestBed.createComponent(App);
    const page: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();

    vi.advanceTimersByTime(40_000);
    await fixture.whenStable();
    expect(page.textContent).toContain('Tu sesión termina en 50 segundos');

    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    TestBed.inject(HttpTestingController)
      .expectOne('http://localhost:8080/api/v1/auth/session/renew')
      .flush({ token: 'u', expiresInSeconds: 90, renewalsLeft: 0, roles: ['ADMIN'] });
    await fixture.whenStable();
    expect(page.querySelector('[role="alert"]')).toBeNull();

    vi.advanceTimersByTime(91_000);
    expect(session.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'sesion' } });
  });
});
