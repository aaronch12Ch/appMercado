import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Activate } from './Activate';

describe('Activate', () => {
  it('takes the token out of the address and asks for a password only when needed', async () => {
    window.location.hash = '#link-token';
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(Activate);
    const server = TestBed.inject(HttpTestingController);
    const page: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    expect(window.location.hash).toBe('');

    page.querySelector('button')!.click();
    const first = server.expectOne('http://localhost:8080/api/v1/auth/activate');
    expect(first.request.body).toEqual({ token: 'link-token', password: null });
    first.flush({ detail: 'Escribe una contraseña.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();

    expect(page.querySelector('#password')).not.toBeNull();
  });
});
