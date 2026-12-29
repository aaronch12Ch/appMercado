import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor } from './AuthInterceptor';
import { Session } from './Session';

describe('authInterceptor', () => {
  let http: HttpClient;
  let server: HttpTestingController;
  let session: Session;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
    session = TestBed.inject(Session);
    session.start({ token: 'secret', expiresInSeconds: 60, renewalsLeft: 0, roles: ['CLIENT'] });
  });

  it('sends the token only to the own API', () => {
    http.get('http://localhost:8080/api/v1/orders').subscribe();
    http.get('http://localhost:8080.evil.test/x').subscribe();
    http.get('https://example.test/x').subscribe();
    const [own, lookalike, other] = server.match(() => true);
    expect(own.request.headers.get('Authorization')).toBe('Bearer secret');
    expect(lookalike.request.headers.has('Authorization')).toBe(false);
    expect(other.request.headers.has('Authorization')).toBe(false);
  });

  it('closes the session on 401', () => {
    Object.defineProperty(TestBed.inject(Router), 'url', { get: () => '/pedidos' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.get('http://localhost:8080/api/v1/orders').subscribe({ error: () => undefined });
    server.expectOne(() => true).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(session.signedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'sesion' } });
  });

  it('stays on a public page and reads again as a visitor', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    let answer: unknown;
    http.get('http://localhost:8080/api/v1/markets').subscribe((body) => (answer = body));
    server.expectOne(() => true).flush(null, { status: 401, statusText: 'Unauthorized' });
    const again = server.expectOne(() => true);
    expect(again.request.headers.has('Authorization')).toBe(false);
    again.flush([]);
    expect(answer).toEqual([]);
    expect(session.signedIn()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
