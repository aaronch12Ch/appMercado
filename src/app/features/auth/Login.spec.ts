import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Session } from '../../core/Session';
import { Login } from './Login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let server: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(Login);
    server = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function type(id: string, value: string) {
    const input = page.querySelector<HTMLInputElement>('#' + id)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function send() {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('asks for the code and then starts the session', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await send();
    server.expectNone(() => true);

    await type('email', 'ana@example.test');
    await type('password', 'long-enough-password');
    await send();
    server.expectOne('http://localhost:8080/api/v1/auth/login').flush({ challengeId: 'c1' });
    await fixture.whenStable();

    await type('code', '123456');
    await send();
    const verify = server.expectOne('http://localhost:8080/api/v1/auth/login/verify');
    expect(verify.request.body).toEqual({ challengeId: 'c1', code: '123456', deviceId: localStorage.getItem('aparato') });
    verify.flush({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });

    expect(TestBed.inject(Session).signedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/cuenta');
  });

  it('enters without a code on a known phone', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    localStorage.setItem('telefonos', JSON.stringify({ 'ana@example.test': 'llave' }));
    await type('email', 'Ana@example.test');
    await type('password', 'long-enough-password');
    await send();
    const login = server.expectOne('http://localhost:8080/api/v1/auth/login');
    expect(login.request.body.deviceToken).toBe('llave');
    login.flush({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
    expect(navigate).toHaveBeenCalledWith('/cuenta');
  });

  it('makes a third phone replace one of the two', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await type('email', 'ana@example.test');
    await type('password', 'long-enough-password');
    await send();
    server.expectOne(() => true).flush({ challengeId: 'c1' });
    await fixture.whenStable();
    await type('code', '123456');
    await send();
    server.expectOne(() => true).flush({
      devices: [
        { id: 4, name: 'Teléfono Android', lastUsedAt: '2026-12-30T10:00:00Z', current: false },
        { id: 5, name: 'Computadora Windows', lastUsedAt: '2026-12-29T10:00:00Z', current: false },
      ],
    });
    await fixture.whenStable();
    expect(page.textContent).toContain('Ya tienes 2 teléfonos');

    [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Quitar este'))!.click();
    const verify = server.expectOne('http://localhost:8080/api/v1/auth/login/verify');
    expect(verify.request.body.replaceDeviceId).toBe(4);
    verify.flush({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'], deviceToken: 'nueva' });
    expect(localStorage.getItem('telefonos')).toContain('nueva');
    expect(TestBed.inject(Session).signedIn()).toBe(true);
  });

  it('shows the message from the server', async () => {
    await type('email', 'ana@example.test');
    await type('password', 'wrong-password-123');
    await send();
    server
      .expectOne(() => true)
      .flush({ detail: 'Correo o contraseña incorrectos.' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    expect(page.textContent).toContain('Correo o contraseña incorrectos.');
  });

  it('can ask for another code and starts over when it expires', async () => {
    await type('email', 'ana@example.test');
    await type('password', 'long-enough-password');
    await send();
    server.expectOne(() => true).flush({ challengeId: 'c1' });
    await fixture.whenStable();

    const resend = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('otro código'))!;
    resend.click();
    server.expectOne('http://localhost:8080/api/v1/auth/login/resend').flush(null);
    await fixture.whenStable();
    expect(page.textContent).toContain('Te enviamos otro código.');

    await type('code', '123456');
    await send();
    server.expectOne(() => true).flush({ detail: 'El código venció.' }, { status: 410, statusText: 'Gone' });
    await fixture.whenStable();
    expect(page.querySelector('#email')).not.toBeNull();
    expect(page.querySelector<HTMLInputElement>('#password')!.value).toBe('');
  });
});
