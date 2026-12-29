import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminPage } from './AdminPage';

describe('AdminPage', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<AdminPage>;
  let page: HTMLElement;

  const request = (path: string, method = 'GET') =>
    server.expectOne((call) => call.method === method && call.urlWithParams.endsWith(path));
  const buttons = (text: string) => [...page.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text);
  const button = (text: string) => buttons(text)[0];
  const settle = () => fixture.whenStable();
  const submit = (form: Element) => form.dispatchEvent(new Event('submit'));
  const choose = (select: HTMLSelectElement, value: string) => {
    select.value = value;
    select.dispatchEvent(new Event('change'));
  };
  const zone = { id: 1, name: 'Centro', deliveryFee: 25 };
  const market = { id: 2, zoneId: 1, name: 'San Juan', address: 'x' };
  const stall = { id: 3, marketId: 2, name: 'Beto', number: '6', imageUrl: null, open: true, version: 4 };
  const worker = { id: 9, name: 'Ana', email: 'ana@example.test', roles: ['WORKER'], main: false, invitationPending: true };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminPage);
    page = fixture.nativeElement;
    TestBed.tick();
    request('/zones?page=0').flush([zone]);
    request('/markets?page=0').flush([market]);
    await settle();
  });

  async function open(tab: string) {
    button(tab).click();
    TestBed.tick();
  }

  function reloadPlaces() {
    request('/zones?page=0').flush([zone]);
    request('/markets?page=0').flush([market]);
  }

  it('adds, edits and deletes places, keeping the stall version', async () => {
    const zoneForm = () => page.querySelector('form')!;
    expect(page.querySelector('form')).toBeNull();
    button('Agregar').click();
    await settle();
    submit(zoneForm());
    server.expectNone((call) => call.method === 'POST');
    zoneForm().querySelector<HTMLInputElement>('[name=name]')!.value = 'Sur';
    zoneForm().querySelector<HTMLInputElement>('[name=deliveryFee]')!.value = '30';
    submit(zoneForm());
    const created = request('/zones', 'POST');
    expect(created.request.body).toEqual({ name: 'Sur', deliveryFee: 30, includedKm: null, feePerKm: null });
    created.flush({ id: 5 });
    reloadPlaces();
    await settle();
    // Al guardar, la ventana se cierra y la siguiente empieza en blanco.
    expect(page.querySelector('dialog')).toBeNull();
    button('Agregar').click();
    await settle();
    expect(zoneForm().querySelector<HTMLInputElement>('[name=name]')!.value).toBe('');
    button('Cancelar').click();
    await settle();

    button('Eliminar').click();
    await settle();
    server.expectNone((call) => call.method === 'DELETE');
    button('Sí, eliminar').click();
    request('/zones/1', 'DELETE').flush({ detail: 'Tiene mercados.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(page.textContent).toContain('Tiene mercados.');

    choose(page.querySelector<HTMLSelectElement>('app-admin-places > label select')!, '2');
    TestBed.tick();
    request('/stalls?marketId=2&page=0').flush([stall]);
    request('/users?page=0').flush([worker]);
    await settle();
    const stalls = page.querySelectorAll('app-record-list')[2];
    stalls.querySelector<HTMLButtonElement>('li button')!.click();
    await settle();
    submit(stalls.querySelector('form')!);
    const changed = request('/stalls/3', 'PUT');
    expect(changed.request.body).toEqual({ name: 'Beto', number: '6', imageUrl: null, imageUrl2: null, marketId: 2, version: 4 });
    changed.flush(stall);
    request('/stalls?marketId=2&page=0').flush([stall]);
    await settle();

    choose(page.querySelector<HTMLSelectElement>('app-stall-members select')!, '3');
    request('/stalls/3/members').flush([]);
    await settle();
    button('Agregar trabajador').click();
    await settle();
    page.querySelectorAll<HTMLSelectElement>('app-stall-members select')[1].value = '9';
    page.querySelector<HTMLButtonElement>('app-stall-members dialog button.button')!.click();
    request('/stalls/3/members', 'POST').flush(null);
    request('/stalls/3/members').flush([9]);
    await settle();
    button('Quitar').click();
    request('/stalls/3/members/9', 'DELETE').flush(null);
    request('/stalls/3/members').flush([]);
  });

  it('adds and removes the cover photos of a market', async () => {
    page.querySelectorAll('app-record-list')[1].querySelector<HTMLButtonElement>('li button')!.click();
    await settle();
    const form = page.querySelector('form')!;
    for (const name of ['a', 'b']) {
      const file = form.querySelector<HTMLInputElement>('input[type=file]')!;
      Object.defineProperty(file, 'files', { configurable: true, value: [new File(['x'], 'a.png', { type: 'image/png' })] });
      file.dispatchEvent(new Event('change'));
      request('/media/images', 'POST').flush({ url: `https://images.example.test/${name}.png` });
      await settle();
    }
    button('Quitar 1').click();
    await settle();
    expect(form.textContent).toContain('1 de 5 fotos');
    submit(form);
    expect(request('/markets/2', 'PUT').request.body.photos).toEqual(['https://images.example.test/b.png']);
  });

  it('uploads a photo before saving a product', async () => {
    await open('Catálogo');
    request('/categories').flush([{ id: 1, name: 'Frutas' }]);
    request('/products?page=0').flush([]);
    await settle();
    page.querySelectorAll('app-record-list')[1].querySelector<HTMLButtonElement>('button.button')!.click();
    await settle();
    const form = page.querySelector('form')!;
    const file = form.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(file, 'files', { value: [new File(['x'], 'a.png', { type: 'image/png' })] });
    file.dispatchEvent(new Event('change'));
    request('/media/images', 'POST').flush({ url: 'https://images.example.test/a.png' });
    await settle();
    form.querySelector<HTMLSelectElement>('[name=categoryId]')!.value = '1';
    form.querySelector<HTMLInputElement>('[name=name]')!.value = 'Mango';
    form.querySelector<HTMLSelectElement>('[name=unit]')!.value = 'PIECE';
    submit(form);
    const saved = request('/products', 'POST');
    expect(saved.request.body).toEqual({
      categoryId: 1,
      name: 'Mango',
      unit: 'PIECE',
      imageUrl: 'https://images.example.test/a.png',
    });
  });

  it('invites and manages users', async () => {
    await open('Usuarios');
    request('/users?page=0').flush([worker]);
    await settle();
    button('Invitar persona').click();
    await settle();
    const inputs = page.querySelectorAll('input');
    inputs[0].value = 'Luis';
    inputs[1].value = 'luis@example.test';
    submit(page.querySelector('form')!);
    const invited = request('/users', 'POST');
    expect(invited.request.body).toEqual({ name: 'Luis', email: 'luis@example.test', role: 'WORKER' });
    invited.flush(worker);
    request('/users?page=0').flush([worker]);
    await settle();

    button('Cambiar rol').click();
    await settle();
    for (const [text, path, method] of [
      ['Guardar rol', '/users/9/role', 'PUT'],
      ['Desbloquear', '/users/9/unlock', 'PUT'],
      ['Reenviar invitación', '/users/9/invitation', 'POST'],
    ]) {
      button(text).click();
      request(path, method).flush(null);
      request('/users?page=0').flush([worker]);
      await settle();
    }
    button('Eliminar').click();
    await settle();
    button('Sí, eliminar').click();
    request('/users/9', 'DELETE').flush(null);
  });

  it('cancels an order only with a reason and filters the history', async () => {
    await open('Pedidos');
    request('/orders?page=0').flush([{ id: 4, status: 'PLACED', total: 10, createdAt: '2026-01-01T00:00:00Z' }]);
    await settle();
    button('Cancelar…').click();
    await settle();
    button('Cancelar pedido').click();
    server.expectNone((call) => call.method === 'POST');
    page.querySelector('input')!.value = 'Sin repartidor';
    button('Cancelar pedido').click();
    const cancelled = request('/orders/4/cancel', 'POST');
    expect(cancelled.request.body).toEqual({ reason: 'Sin repartidor' });
    cancelled.flush({});
    request('/orders?page=0').flush([]);

    await open('Historial');
    request('/audit?page=0').flush([]);
    await settle();
    page.querySelector('select')!.value = 'PRICE';
    page.querySelectorAll('input')[0].value = '2026-01-01';
    page.querySelectorAll('input')[1].value = '2026-01-31';
    submit(page.querySelector('form')!);
    const search = server.expectOne((call) => call.url.endsWith('/audit'));
    expect(search.request.params.get('entity')).toBe('PRICE');
    expect(search.request.params.get('from')).toContain('T');
    search.flush([
      { id: 1, entity: 'PRICE', action: 'UPDATED', entityId: 5, oldValue: null, newValue: { price: 2 }, occurredAt: '2026-01-02T00:00:00Z' },
    ]);
    await settle();
    expect(page.textContent).toContain('Precio 5 · Cambiado');
  });
});
