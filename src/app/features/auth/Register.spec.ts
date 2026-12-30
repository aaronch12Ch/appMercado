import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { termsVersion } from '../../core/Legal';
import { Register } from './Register';

describe('Register', () => {
  it('only sends the registration after accepting the terms, and says which version', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(Register);
    const server = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const fill = (id: string, value: string) => {
      const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    fill('name', 'Ana');
    fill('email', 'ana@example.test');
    fill('phone', '5512345678');
    fill('password', 'una clave de prueba');
    const send = () => page.querySelector('form')!.dispatchEvent(new Event('submit'));

    send();
    await fixture.whenStable();
    server.expectNone(() => true);
    expect(page.textContent).toContain('necesitas aceptarlos');

    page.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    send();
    const request = server.expectOne((call) => call.url.endsWith('/auth/register'));
    expect(request.request.body.acceptedTerms).toBe(termsVersion);
    expect(request.request.body.accepted).toBeUndefined();
  });
});
