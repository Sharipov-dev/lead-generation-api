import {
  childQuadkeys,
  distanceM,
  parseQuadkey,
  quadkeyOf,
  rectIntersectsCircle,
  rectSizeM,
  tileRect,
  tilesCoveringCircle,
} from '../tiles.js';

const toronto = { lat: 43.65348, lng: -79.38393 };

describe('tiles', () => {
  it('round-trips quadkeys', () => {
    expect(quadkeyOf(3, 5, 3)).toBe('213');
    expect(parseQuadkey('213')).toEqual({ x: 3, y: 5, zoom: 3 });
    expect(() => parseQuadkey('14')).toThrow(RangeError);
  });

  it('children split the parent into NW, NE, SW, SE quarters', () => {
    const [lowLat, lowLng, highLat, highLng] = tileRect('0313');
    const [nw, ne, sw, se] = childQuadkeys('0313').map(tileRect);
    expect(nw[2]).toBeCloseTo(highLat);
    expect(nw[1]).toBeCloseTo(lowLng);
    expect(ne[3]).toBeCloseTo(highLng);
    expect(sw[0]).toBeCloseTo(lowLat);
    expect(se[0]).toBeCloseTo(lowLat);
    expect(se[3]).toBeCloseTo(highLng);
    expect(nw[0]).toBeCloseTo(sw[2]); // shared edge
  });

  it('a zoom-13 tile in Toronto is about 3.5 km wide', () => {
    const [key] = tilesCoveringCircle({ center: toronto, radiusM: 1 }, 13);
    const size = rectSizeM(tileRect(key));
    expect(size.w).toBeGreaterThan(3300);
    expect(size.w).toBeLessThan(3700);
  });

  it('covers a circle with tiles that all intersect it', () => {
    const circle = { center: toronto, radiusM: 25_000 };
    const keys = tilesCoveringCircle(circle, 11);
    expect(keys.length).toBeGreaterThan(4);
    for (const key of keys)
      expect(rectIntersectsCircle(tileRect(key), circle)).toBe(true);
    // the centre is inside one of them
    const hasCentre = keys.some((k) => {
      const [a, b, c, d] = tileRect(k);
      return (
        toronto.lat >= a &&
        toronto.lat <= c &&
        toronto.lng >= b &&
        toronto.lng <= d
      );
    });
    expect(hasCentre).toBe(true);
  });

  it('rejects a rectangle far from the circle', () => {
    const circle = { center: toronto, radiusM: 5_000 };
    expect(rectIntersectsCircle([45, -76, 45.1, -75.9], circle)).toBe(false);
  });

  it('measures distance', () => {
    const ottawa = { lat: 45.4215, lng: -75.6972 };
    expect(distanceM(toronto, ottawa) / 1000).toBeCloseTo(352, -1);
  });
});
