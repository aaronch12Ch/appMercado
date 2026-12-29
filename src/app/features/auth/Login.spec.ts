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
    expect(verify.request.body).toEqual({ challengeId: 'c1', code: '123456' });
    verify.flush({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });

    expect(TestBed.inject(Session).signedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/cuenta');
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
