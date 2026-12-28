import { quote } from './DeliveryFee';

const zone = { id: 1, name: 'Centro', deliveryFee: 25, includedKm: 2, feePerKm: 7 };
const market = { id: 1, zoneId: 1, name: 'San Juan', address: 'Calle 1', latitude: 19.4, longitude: -99.1 };

describe('quote', () => {
  it('adds every started kilometer past the included ones', () => {
    expect(quote(market, zone, { latitude: 19.41, longitude: -99.1 }).fee).toBe(25);
    expect(quote(market, zone, { latitude: 19.436, longitude: -99.1 })).toEqual({ fee: 39, distance: 4 });
  });

  it('waits for the point, except when the market has no location', () => {
    expect(quote(market, zone, null).fee).toBeNull();
    expect(quote({ ...market, latitude: null, longitude: null }, zone, null).fee).toBe(25);
  });
});
