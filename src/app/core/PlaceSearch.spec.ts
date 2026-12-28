import { coordinatesIn } from './PlaceSearch';

describe('coordinatesIn', () => {
  it('reads pasted coordinates and ignores addresses', () => {
    expect(coordinatesIn(' 19.39, -99.10 ')).toEqual({ latitude: 19.39, longitude: -99.1 });
    expect(coordinatesIn('Sur 16, Oriente 253')).toBeNull();
    expect(coordinatesIn('200, 10')).toBeNull();
  });
});
