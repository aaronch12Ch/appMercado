import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiUrl } from '../../core/ApiUrl';
import { Order, refundDue } from '../../core/OrderApi';
import { AdminPayments } from './AdminPayments';
import { StallPapers } from './StallPapers';

const base = 'http://api.test/api/v1';

describe('cobros y cartas del administrador', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: apiUrl, useValue: 'http://api.test' }],
    });
    http = TestBed.inject(HttpTestingController);
  });

  const text = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const press = async (fixture: ComponentFixture<unknown>, label: string) => {
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    buttons.find((button) => button.textContent?.includes(label))!.click();
    await fixture.whenStable();
  };

  it('muestra lo que se debe y lo marca como depositado', async () => {
    const fixture = TestBed.createComponent(AdminPayments);
    http.expectOne(`${base}/payment-account`).flush('', { status: 404, statusText: 'Not Found' });
    http.expectOne(`${base}/settlements`).flush([{ stallId: 4, owed: 90, monthlyFee: 200, feePaid: false }]);
    http.expectOne(`${base}/settlements/couriers`).flush([{ courierId: 7, owed: 25 }]);
    http.expectOne(`${base}/markets?page=0`).flush([{ id: 1 }]);
    http.expectOne((request) => request.url.startsWith(`${base}/stalls`)).flush([{ id: 4, name: 'Frutas', number: '1' }]);
    http.expectOne((request) => request.url.startsWith(`${base}/users`)).flush([{ id: 7, name: 'Luis' }]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Frutas · local 1');
    expect(text(fixture)).toContain('Envíos de Luis');

    await press(fixture, 'Marcar como depositado');
    await press(fixture, 'Sí, ya lo deposité');
    const paid = http.expectOne(`${base}/settlements/4/deposit`);
    expect(paid.request.body).toEqual({ amount: 90 });
  });

  it('marca el local sin carta, registra la cuota y lo dice', async () => {
    const fixture = TestBed.createComponent(StallPapers);
    fixture.componentRef.setInput('market', { id: 1, name: 'Central' });
    fixture.componentRef.setInput('stalls', [{ id: 4, name: 'Frutas', number: '1', authorized: false }]);
    await fixture.whenStable();
    http.expectOne(`${base}/media/letters`).flush([
      { id: 2, ownerType: 'MARKET', ownerId: 1, signer: 'Rosa', signedOn: '2026-01-15', uploadedAt: '2026-01-16T10:00:00Z' },
    ]);
    http.expectOne(`${base}/settlements`).flush([]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('firmó Rosa');
    expect(text(fixture)).toContain('Falta carta · oculto a los clientes');
    expect(text(fixture)).toContain('pendiente');

    await press(fixture, 'Marcar pagada');
    http.expectOne(`${base}/settlements/4/fee-payment`).flush(null);
    http.expectOne(`${base}/media/letters`).flush([]);
    http.expectOne(`${base}/settlements`).flush([{ stallId: 4, owed: 0, monthlyFee: 250, feePaid: true }]);
    await fixture.whenStable();
    expect(text(fixture)).toContain('Cuota marcada como pagada.');
  });

  it('calcula lo que se le debe devolver al cliente', () => {
    const order = { paid: true, paidAmount: 100, total: 60.5, status: 'PREPARING' } as Order;
    expect(refundDue(order)).toBe(39.5);
    expect(refundDue({ ...order, status: 'CANCELLED' })).toBe(100);
    expect(refundDue({ ...order, paid: false })).toBe(0);
  });
});
