import { TestBed } from '@angular/core/testing';
import { Cart, CartLine, lineCents } from './Cart';
import { returnPath } from './ReturnPath';

const market = { id: 1, name: 'Centro' };
const line: Omit<CartLine, 'quantity'> = {
  stallProductId: 1,
  stallId: 1,
  stallName: 'Lupita',
  productName: 'Limón',
  quality: 'FIRST',
  unit: 'KILOGRAM',
  price: 1.15,
};

describe('Cart', () => {
  beforeEach(() => localStorage.clear());

  it('adds, rounds like the server and keeps the cart across reloads', () => {
    const cart = TestBed.inject(Cart);
    cart.add(market, line);
    cart.setQuantity(1, 0.3);
    expect(lineCents(cart.lines()[0])).toBe(35);
    cart.add(market, line);
    expect(cart.lines()[0].quantity).toBe(0.55);
    cart.setQuantity(1, -5);
    expect(cart.lines()[0].quantity).toBe(0.25);
    cart.setQuantity(1, Number.NaN);
    expect(cart.lines()[0].quantity).toBe(0.25);
    TestBed.resetTestingModule();
    expect(TestBed.inject(Cart).lines()).toHaveLength(1);
  });

  it('holds one market at a time and drops what is gone', () => {
    const cart = TestBed.inject(Cart);
    cart.add(market, line);
    expect(cart.add({ id: 2, name: 'Sur' }, { ...line, stallProductId: 9 })).toBe(false);
    cart.add(market, { ...line, stallProductId: 2, unit: 'PIECE' });
    cart.setQuantity(2, 2.6);
    expect(cart.lines()[1].quantity).toBe(3);
    cart.refresh([{ ...line, id: 2, productId: 1, categoryId: 1, imageUrl: null, price: 2, available: true }]);
    expect(cart.lines().map((item) => item.price)).toEqual([2]);
    cart.remove(2);
    expect(cart.market()).toBeNull();
  });

  it('only returns to known pages', () => {
    expect(returnPath('/pedidos/4')).toBe('/pedidos/4');
    expect(returnPath('//evil.test')).toBe('/cuenta');
    expect(returnPath('https://evil.test')).toBe('/cuenta');
    expect(returnPath(null)).toBe('/cuenta');
    expect(returnPath(null, ['WORKER'])).toBe('/local');
    expect(returnPath('/x', ['COURIER'])).toBe('/reparto');
  });
});
