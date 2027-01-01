import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Session } from '../../core/Session';
import { Account } from './Account';

describe('Account', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  });

  it('removes the phone in use and leaves', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const session = TestBed.inject(Session);
    session.start({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
    const fixture = TestBed.createComponent(Account);
    const server = TestBed.inject(HttpTestingController);
    server
      .expectOne('http://localhost:8080/api/v1/auth/devices')
      .flush([{ id: 4, name: 'Teléfono Android', lastUsedAt: '2026-12-30T10:00:00Z', current: true }]);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const press = async (text: string) => {
      [...page.querySelectorAll('button')].find((button) => button.textContent?.trim() === text)!.click();
      await fixture.whenStable();
    };

    await press('Quitar…');
    await press('Quitar');
    server.expectOne('http://localhost:8080/api/v1/auth/devices/4').flush(null);
    expect(session.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: {} });
  });

  it('signs out without waiting for the server', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const session = TestBed.inject(Session);
    session.start({ token: 't', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
    const fixture = TestBed.createComponent(Account);
    await fixture.whenStable();

    const page: HTMLElement = fixture.nativeElement;
    [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Cerrar sesión'))!.click();

    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/api/v1/auth/logout');
    expect(session.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: {} });
  });
});
