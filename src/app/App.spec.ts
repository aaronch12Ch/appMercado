import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './App';
import { Role, Session } from './core/Session';

const api = 'http://localhost:8080/api/v1';

describe('App session rules', () => {
  let session: Session;
  let http: HttpTestingController;
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;
  let navigate: ReturnType<typeof vi.fn>;
  let url: string;

  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.inject(Router).navigate = navigate as unknown as Router['navigate'];
    url = '/pedidos';
    Object.defineProperty(TestBed.inject(Router), 'url', { get: () => url });
    session = TestBed.inject(Session);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.useRealTimers());

  async function open(role: Role, seconds: number, renewalsLeft: number) {
    session.start({ token: 't', expiresInSeconds: seconds, renewalsLeft, roles: [role] });
    fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function pass(seconds: number) {
    vi.advanceTimersByTime(seconds * 1000);
    await fixture.whenStable();
  }

  /** Deja pasar el tiempo tocando la pantalla cada minuto. */
  async function use(seconds: number) {
    for (let left = seconds; left > 0; left -= 60) {
      await pass(Math.min(60, left));
      document.dispatchEvent(new Event('pointerdown'));
    }
  }

  const alert = () => page.querySelector('[role="alert"]');
  const press = () => page.querySelector<HTMLButtonElement>('[role="alert"] button.button')!.click();
  const renewed = (renewalsLeft: number) =>
    http.expectOne(`${api}/auth/session/renew`).flush({ token: 'u', expiresInSeconds: 630, renewalsLeft, roles: ['CLIENT'] });

  it('asks at minute nine, twice with a way to continue and the third time closes', async () => {
    await open('CLIENT', 630, 2);
    for (const next of [1, 0]) {
      await use(540);
      expect(alert()?.textContent).toContain('¿Quieres continuar? Tu sesión termina en 90 segundos');
      press();
      renewed(next);
      await fixture.whenStable();
      expect(alert()).toBeNull();
    }
    await use(540);
    expect(alert()?.textContent).toContain('Guarda tus cambios');
    expect(alert()?.textContent).not.toContain('Continuar');
    press();
    await fixture.whenStable();
    expect(alert()).toBeNull();
    await use(90);
    expect(session.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'sesion' } });
  });

  it('stays signed out when a renewal answers after logging out', async () => {
    await open('CLIENT', 630, 2);
    await use(540);
    press();
    const renewal = http.expectOne(`${api}/auth/session/renew`);
    [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Cerrar sesión'))!.click();
    http.expectOne(`${api}/auth/logout`).flush(null);
    renewal.flush({ token: 'u', expiresInSeconds: 630, renewalsLeft: 1, roles: ['CLIENT'] });
    await fixture.whenStable();
    expect(session.signedIn()).toBe(false);
  });

  it('closes without a message or leaving while only looking at markets', async () => {
    url = '/mercados/1';
    await open('CLIENT', 630, 2);
    await pass(300);
    expect(session.signedIn()).toBe(false);
    http.expectOne(`${api}/auth/logout`).flush(null);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not offer the cart to visitors', async () => {
    fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#cart-link')).toBeNull();
  });

  it('asks after four idle minutes and goes on only when told to', async () => {
    await open('ADMIN', 630, 2);
    await pass(240);
    expect(alert()?.textContent).toContain('sin actividad');
    document.dispatchEvent(new Event('pointerdown'));
    await pass(1);
    expect(alert()?.textContent).toContain('sin actividad');
    press();
    await fixture.whenStable();
    expect(alert()).toBeNull();
    await pass(300);
    expect(session.signedIn()).toBe(false);
    http.expectOne(`${api}/auth/logout`).flush(null);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'inactividad' } });
  });

  it('counts the courier periods here and leaves a delivery alone', async () => {
    await open('COURIER', 28_800, 0);
    await use(540);
    press();
    expect(session.current()?.continuesLeft).toBe(1);

    session.hold(true);
    await pass(631);
    expect(alert()).toBeNull();
    http.expectOne(`${api}/deliveries/current`).flush({});
    expect(session.signedIn()).toBe(true);
    await pass(631);
    http.expectOne(`${api}/deliveries/current`).flush(null, { status: 404, statusText: 'Not Found' });
    expect(session.current()?.held).toBe(false);
    expect(session.current()?.continuesLeft).toBe(2);
  });
});
