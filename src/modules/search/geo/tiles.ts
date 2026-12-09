/**
 * Global grid of map tiles (Web Mercator, as in web maps). A tile is named by
 * its quadkey: each character picks a quarter of the parent, 0 NW, 1 NE, 2 SW,
 * 3 SE. Because the grid is global, a cell swept for one user's area is reused
 * by every other area that covers it.
 */

import type { Rect } from '../../places/api/places.types.js';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Circle {
  center: LatLng;
  radiusM: number;
}

const EARTH_RADIUS_M = 6_371_008.8;
const MAX_LAT = 85.05112878;

function tileXY(point: LatLng, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, point.lat));
  const latRad = (lat * Math.PI) / 180;
  const x = Math.floor(((point.lng + 180) / 360) * n);
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return {
    x: Math.min(n - 1, Math.max(0, x)),
    y: Math.min(n - 1, Math.max(0, y)),
  };
}

function tileLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** zoom;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

function tileLng(x: number, zoom: number): number {
  return (x / 2 ** zoom) * 360 - 180;
}

export function quadkeyOf(x: number, y: number, zoom: number): string {
  let key = '';
  for (let z = zoom; z > 0; z--) {
    const mask = 1 << (z - 1);
    let digit = 0;
    if (x & mask) digit += 1;
    if (y & mask) digit += 2;
    key += String(digit);
  }
  return key;
}

export function parseQuadkey(quadkey: string): {
  x: number;
  y: number;
  zoom: number;
} {
  let x = 0;
  let y = 0;
  const zoom = quadkey.length;
  for (let i = 0; i < zoom; i++) {
    const mask = 1 << (zoom - i - 1);
    const digit = quadkey.charCodeAt(i) - 48;
    if (digit < 0 || digit > 3)
      throw new RangeError(`Invalid quadkey "${quadkey}"`);
    if (digit & 1) x |= mask;
    if (digit & 2) y |= mask;
  }
  return { x, y, zoom };
}

export function tileRect(quadkey: string): Rect {
  const { x, y, zoom } = parseQuadkey(quadkey);
  return [
    tileLat(y + 1, zoom),
    tileLng(x, zoom),
    tileLat(y, zoom),
    tileLng(x + 1, zoom),
  ];
}

export function childQuadkeys(
  quadkey: string,
): [string, string, string, string] {
  return [`${quadkey}0`, `${quadkey}1`, `${quadkey}2`, `${quadkey}3`];
}

/** Ground size of a rectangle in meters (width measured at its middle latitude). */
export function rectSizeM([lowLat, lowLng, highLat, highLng]: Rect): {
  w: number;
  h: number;
  max: number;
  min: number;
} {
  const midLat = ((lowLat + highLat) / 2) * (Math.PI / 180);
  const mPerDeg = (Math.PI / 180) * EARTH_RADIUS_M;
  const h = (highLat - lowLat) * mPerDeg;
  const w = (highLng - lowLng) * mPerDeg * Math.cos(midLat);
  return { w, h, max: Math.max(w, h), min: Math.min(w, h) };
}

export function distanceM(a: LatLng, b: LatLng): number {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLng = (b.lng - a.lng) * toRad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function inCircle(point: LatLng, circle: Circle): boolean {
  return distanceM(point, circle.center) <= circle.radiusM;
}

/** True if the rectangle and the circle overlap (nearest point of the rect is inside the circle). */
export function rectIntersectsCircle(rect: Rect, circle: Circle): boolean {
  const [lowLat, lowLng, highLat, highLng] = rect;
  const nearest = {
    lat: Math.min(highLat, Math.max(lowLat, circle.center.lat)),
    lng: Math.min(highLng, Math.max(lowLng, circle.center.lng)),
  };
  return inCircle(nearest, circle);
}

/** Tiles of one zoom level that overlap the circle. */
export function tilesCoveringCircle(circle: Circle, zoom: number): string[] {
  const dLat = (circle.radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng =
    dLat / Math.max(0.01, Math.cos((circle.center.lat * Math.PI) / 180));
  const nw = tileXY(
    { lat: circle.center.lat + dLat, lng: circle.center.lng - dLng },
    zoom,
  );
  const se = tileXY(
    { lat: circle.center.lat - dLat, lng: circle.center.lng + dLng },
    zoom,
  );
  const keys: string[] = [];
  for (let x = nw.x; x <= se.x; x++) {
    for (let y = nw.y; y <= se.y; y++) {
      const key = quadkeyOf(x, y, zoom);
      if (rectIntersectsCircle(tileRect(key), circle)) keys.push(key);
    }
  }
  return keys;
}
