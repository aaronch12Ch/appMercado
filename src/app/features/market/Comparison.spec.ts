import { Offer, Stall } from '../../core/ShopApi';
import { Filters, compare } from './Comparison';

const stall = (id: number, open = true): Stall => ({ id, marketId: 1, name: `S${id}`, number: `${id}`, imageUrl: null, open });
const offer = (id: number, stallId: number, price: number, change: Partial<Offer> = {}): Offer => ({
  id,
  stallId,
  price,
  productId: 1,
  productName: 'Limón',
  categoryId: 1,
  unit: 'KILOGRAM',
  imageUrl: null,
  quality: 'FIRST',
  available: true,
  ...change,
});
const none: Filters = { text: '', categoryId: null, quality: null, stallId: null };

describe('compare', () => {
  const stalls = [stall(1), stall(2), stall(3, false)];
  const offers = [
    offer(1, 1, 30),
    offer(2, 2, 25),
    offer(3, 3, 5),
    offer(4, 1, 18, { quality: 'SECOND' }),
    offer(5, 2, 40, { productId: 2, productName: 'Aguacate', categoryId: 2, available: false }),
    offer(6, 99, 1),
  ];

  it('groups by product and ignores closed stalls for the lowest price', () => {
    const [avocado, lime] = compare(offers, stalls, none);
    expect(avocado.lowestPrice).toBeNull();
    expect(lime.lowestPrice).toBe(18);
    expect(lime.offers.map((option) => option.offer.id)).toEqual([2, 1, 4, 3]);
  });

  it('filters by text without accents, category, quality and stall', () => {
    expect(compare(offers, stalls, { ...none, text: 'limon' })).toHaveLength(1);
    expect(compare(offers, stalls, { ...none, categoryId: 2 })[0].name).toBe('Aguacate');
    expect(compare(offers, stalls, { ...none, quality: 'SECOND' })[0].offers).toHaveLength(1);
    expect(compare(offers, stalls, { ...none, stallId: 2 }).map((group) => group.offers.length)).toEqual([1, 1]);
  });
});
