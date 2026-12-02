#!/usr/bin/env node
// Dev helper: sweeps an area with Places API (New) Text Search using an adaptive quadtree
// and requests IDs only (free SKU), to measure how many places an area holds and how many
// requests a full sweep takes. See docs/ROADMAP.md, stage 2 "Решения".
//
//   npm run places:grid -- --type dentist --city toronto
//   npm run places:grid -- --query "roof repair" --rect 43.47,-79.81,43.74,-79.53
//   npm run places:grid -- --type roofing_contractor --city mississauga --out tmp/roofers.json
//
// How it works: a cell is searched (up to 3 pages of 20). Text Search returns at most 60
// places, so a cell that returns 60 is "saturated": it is split into 4 and each quarter is
// searched. A cell that returns fewer than 60 is a leaf, but only once it is small enough
// (--max-cell): bigger cells are split regardless, see docs/research/places-grid-experiment.md.
// A saturated cell already at --min-size is marked "dense" and not split further.
//
// Options:
//   --type <placeType>        includedType + strictTypeFiltering (Table A type)
//   --query <text>            textQuery (default: the type with spaces)
//   --city <name>             built-in bounds: toronto, mississauga, brampton, ottawa
//   --rect lowLat,lowLng,highLat,highLng   area instead of --city
//   --min-size <meters>       do not split cells smaller than this (default: 200)
//   --split-at <n>            split a cell that returned at least n places (default: 60)
//   --max-cell <meters>       always split cells whose longer side exceeds this (default: 5000).
//                             On big areas Google returns fewer than 60 places even when there are more,
//                             so "fewer than 60" proves nothing until cells are this small.
//                             Cells that returned nothing are not split.
//   --max-requests <n>        stop when this many requests are spent (default: 800, daily cap is 1000)
//   --concurrency <n>         parallel requests (default: 4)
//   --out <file.json>         write cells and IDs (default: tmp/places-grid/<type|query>-<city>.json)
//   --polygon                 with --city: skip cells outside the city's OpenStreetMap boundary
//                             (fetched once from Nominatim and cached in tmp/places-grid/polygons/)
//
// Uses GOOGLE_PLACES_API_KEY from .env.
import 'dotenv/config';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Administrative bounding boxes from OpenStreetMap Nominatim (checked 2026-12-02).
const CITIES = {
  toronto: [43.5796, -79.6393, 43.8554, -79.1132],
  mississauga: [43.479, -79.8103, 43.7371, -79.5386],
  brampton: [43.6018, -79.8888, 43.8481, -79.6303],
  ottawa: [44.9618, -76.3556, 45.5377, -75.2466],
};

// List prices per 1000 events, first paid tier, before the monthly free usage.
const PRICE = {
  textSearchEnterprise: 35, // per request (up to 20 places)
  placeDetailsEnterprise: 20, // per place
};

const PAGE_SIZE = 20;
const MAX_PAGES = 3;
const CAP = PAGE_SIZE * MAX_PAGES; // Text Search never returns more than 60 places

function parseArgs(argv) {
  const opts = { type: null, query: null, rect: null, city: null, minSize: 200, splitAt: CAP, maxCell: 5000, maxRequests: 800, concurrency: 4, out: null, polygon: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--type') opts.type = next();
    else if (a === '--query') opts.query = next();
    else if (a === '--city') opts.city = next().toLowerCase();
    else if (a === '--rect') opts.rect = next().split(',').map(Number);
    else if (a === '--min-size') opts.minSize = Number(next());
    else if (a === '--split-at') opts.splitAt = Number(next());
    else if (a === '--max-cell') opts.maxCell = Number(next());
    else if (a === '--max-requests') opts.maxRequests = Number(next());
    else if (a === '--concurrency') opts.concurrency = Number(next());
    else if (a === '--out') opts.out = next();
    else if (a === '--polygon') opts.polygon = true;
    else fail(`Unknown argument "${a}"`);
  }
  return opts;
}

function fail(message) {
  console.error(message);
  console.error('Usage: npm run places:grid -- (--type <placeType> | --query <text>) (--city <name> | --rect lowLat,lowLng,highLat,highLng) [--min-size m] [--max-requests n] [--out file]');
  process.exit(1);
}

const opts = parseArgs(process.argv.slice(2));
const apiKey = process.env.GOOGLE_PLACES_API_KEY;
if (!apiKey) fail('GOOGLE_PLACES_API_KEY is not set in .env');
if (!opts.type && !opts.query) fail('Give --type or --query');
if (opts.city && !CITIES[opts.city]) fail(`Unknown --city "${opts.city}". Known: ${Object.keys(CITIES).join(', ')}`);
const root = opts.rect ?? CITIES[opts.city];
if (!root) fail('Give --city or --rect');
if (root.length !== 4 || root.some(Number.isNaN)) fail('--rect must be lowLat,lowLng,highLat,highLng');

const textQuery = opts.query ?? opts.type.replaceAll('_', ' ');
const label = `${(opts.type ?? opts.query).replace(/\W+/g, '_')}-${opts.city ?? 'rect'}`;
const outFile = opts.out ?? `tmp/places-grid/${label}.json`;
if (opts.polygon && !opts.city) fail('--polygon needs --city');

// City boundary as outer rings of [lng, lat] points (OpenStreetMap data, ODbL).
async function loadCityRings(city) {
  const file = `tmp/places-grid/polygons/${city}.json`;
  if (!existsSync(file)) {
    const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
      q: `${city}, Canada`, format: 'json', limit: '1', polygon_geojson: '1', polygon_threshold: '0.0005',
    });
    const res = await fetch(url, { headers: { 'User-Agent': 'places-grid-dev/0.1' } });
    const [hit] = await res.json();
    if (!hit?.geojson) fail(`No OpenStreetMap boundary for "${city}"`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(hit.geojson));
  }
  const geo = JSON.parse(readFileSync(file, 'utf8'));
  const polygons = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
  return polygons.map((rings) => rings[0]); // holes are ignored
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Approximate: a cell touches the city if a boundary vertex lies in it or a 5×5 sample of its points lies in the city.
function touchesCity([lowLat, lowLng, highLat, highLng], rings) {
  for (const ring of rings) {
    if (ring.some(([lng, lat]) => lat >= lowLat && lat <= highLat && lng >= lowLng && lng <= highLng)) return true;
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const lat = lowLat + ((highLat - lowLat) * i) / 4;
        const lng = lowLng + ((highLng - lowLng) * j) / 4;
        if (pointInRing(lng, lat, ring)) return true;
      }
  }
  return false;
}

const cityRings = opts.polygon ? await loadCityRings(opts.city) : null;

// Cell size in meters (the shorter side decides whether we may split further).
function cellSize([lowLat, lowLng, highLat, highLng]) {
  const midLat = ((lowLat + highLat) / 2) * (Math.PI / 180);
  const h = (highLat - lowLat) * 111_320;
  const w = (highLng - lowLng) * 111_320 * Math.cos(midLat);
  return { w, h, min: Math.min(w, h) };
}

// Children are numbered like map-tile quadkeys: 0 NW, 1 NE, 2 SW, 3 SE.
function split([lowLat, lowLng, highLat, highLng]) {
  const midLat = (lowLat + highLat) / 2;
  const midLng = (lowLng + highLng) / 2;
  return [
    [midLat, lowLng, highLat, midLng],
    [midLat, midLng, highLat, highLng],
    [lowLat, lowLng, midLat, midLng],
    [lowLat, midLng, midLat, highLng],
  ];
}

let requests = 0;
let stoppedByBudget = false;

async function searchPage(rect, pageToken) {
  const [lowLat, lowLng, highLat, highLng] = rect;
  const body = {
    textQuery,
    pageSize: PAGE_SIZE,
    regionCode: 'CA',
    languageCode: 'en',
    locationRestriction: {
      rectangle: { low: { latitude: lowLat, longitude: lowLng }, high: { latitude: highLat, longitude: highLng } },
    },
    ...(opts.type && { includedType: opts.type, strictTypeFiltering: true }),
    ...(pageToken && { pageToken }),
  };
  for (let attempt = 1; ; attempt++) {
    requests++;
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.id,nextPageToken',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) return data;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 8) throw new Error(`Places API ${res.status}: ${data.error?.message ?? JSON.stringify(data)}`);
    // 429 means the per-minute quota (600/min): back off long enough for the window to roll.
    await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** attempt, 30_000)));
  }
}

// All pages of one cell. Returns null when the request budget ran out.
async function searchCell(rect) {
  const ids = [];
  let pageToken;
  let pages = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    if (requests >= opts.maxRequests) {
      stoppedByBudget = true;
      return null;
    }
    const data = await searchPage(rect, pageToken);
    pages++;
    ids.push(...(data.places ?? []).map((p) => p.id));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return { ids, pages };
}

const cells = [];
const queue = [{ key: '', rect: root }];
const started = Date.now();

async function processCell(cell) {
  if (cityRings && !touchesCity(cell.rect, cityRings)) {
    cells.push({ ...cell, status: 'outside' });
    return;
  }
  const result = await searchCell(cell.rect);
  if (!result) {
    cells.push({ ...cell, status: 'unsearched' });
    return;
  }
  const size = cellSize(cell.rect);
  // A big cell that returned nothing is not split: on the experiment that cost 924 requests for 16 places.
  const tooBig = Math.max(size.w, size.h) > opts.maxCell && result.ids.length > 0;
  const saturated = result.ids.length >= opts.splitAt || tooBig;
  let status = 'leaf';
  if (saturated && size.min / 2 >= opts.minSize) {
    status = 'split';
    split(cell.rect).forEach((rect, i) => queue.push({ key: cell.key + i, rect }));
  } else if (saturated) {
    status = 'dense';
  }
  cells.push({ ...cell, status, count: result.ids.length, pages: result.pages, sizeM: Math.round(size.min), ids: result.ids });
  process.stdout.write(`\r${requests} requests · ${cells.length} cells · ${queue.length} queued   `);
}

// Keeps up to --concurrency cells in flight; a split pushes its children onto the queue.
async function run() {
  const inFlight = new Set();
  while (queue.length || inFlight.size) {
    while (queue.length && inFlight.size < opts.concurrency) {
      const p = processCell(queue.shift()).finally(() => inFlight.delete(p));
      inFlight.add(p);
    }
    await Promise.race(inFlight);
  }
}

await run();
process.stdout.write('\n');

const searched = cells.filter((c) => c.status !== 'unsearched' && c.status !== 'outside');
const leaves = searched.filter((c) => c.status === 'leaf' || c.status === 'dense');
const unique = new Set(searched.flatMap((c) => c.ids));
const leafUnique = new Set(leaves.flatMap((c) => c.ids));
const leafHits = leaves.reduce((n, c) => n + c.count, 0);
const leafPages = leaves.reduce((n, c) => n + Math.ceil(c.count / PAGE_SIZE), 0); // empty leaves need no re-request
const depth = Math.max(0, ...searched.map((c) => c.key.length));
const usd = (n) => `$${n.toFixed(2)}`;

const stats = {
  query: { textQuery, type: opts.type, city: opts.city, rect: root, minSizeM: opts.minSize, splitAt: opts.splitAt, maxCellM: opts.maxCell },
  complete: !stoppedByBudget,
  uniquePlaces: unique.size,
  uniqueInLeaves: leafUnique.size,
  requests,
  cells: searched.length,
  leaves: searched.filter((c) => c.status === 'leaf').length,
  split: searched.filter((c) => c.status === 'split').length,
  dense: searched.filter((c) => c.status === 'dense').length,
  unsearched: cells.filter((c) => c.status === 'unsearched').length,
  outsideCity: cells.filter((c) => c.status === 'outside').length,
  emptyLeaves: leaves.filter((c) => c.count === 0).length,
  maxDepth: depth,
  duplicateHitsInLeaves: leafHits - leafUnique.size,
  // Places a split cell returned that none of its leaves returned. Leaves are not exhaustive:
  // Text Search in a small rectangle can skip places it returns for a bigger one.
  onlyInSplitCells: unique.size - leafUnique.size,
  seconds: Math.round((Date.now() - started) / 1000),
  enterpriseCost: {
    // Re-request every leaf page with the Enterprise field mask.
    viaTextSearch: { requests: leafPages, usd: (leafPages * PRICE.textSearchEnterprise) / 1000 },
    // One Place Details call per unique place.
    viaPlaceDetails: { calls: leafUnique.size, usd: (leafUnique.size * PRICE.placeDetailsEnterprise) / 1000 },
  },
};

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify({ stats, cells, ids: [...unique] }, null, 2));

console.log('');
console.log(`Query:            "${textQuery}"${opts.type ? ` (type ${opts.type})` : ''} in ${opts.city ?? root.join(',')}`);
console.log(`Unique places:    ${stats.uniquePlaces}${stats.complete ? '' : '  ← incomplete: request budget ran out'}`);
console.log(`Requests:         ${stats.requests} (free, IDs only)`);
console.log(`Cells:            ${stats.cells} searched · ${stats.leaves} leaves · ${stats.split} split (hit 60) · ${stats.dense} dense · ${stats.emptyLeaves} empty leaves${cityRings ? ` · ${stats.outsideCity} outside the city (skipped)` : ''}`);
console.log(`Max depth:        ${stats.maxDepth}`);
console.log(`Duplicate hits:   ${stats.duplicateHitsInLeaves} (same place in several leaves)`);
console.log(`Only in parents:  ${stats.onlyInSplitCells} (returned by a split cell, missing from all its leaves)`);
console.log(`Time:             ${stats.seconds}s`);
console.log(`Enterprise data:  Text Search ${stats.enterpriseCost.viaTextSearch.requests} req ≈ ${usd(stats.enterpriseCost.viaTextSearch.usd)} · Place Details ${stats.enterpriseCost.viaPlaceDetails.calls} calls ≈ ${usd(stats.enterpriseCost.viaPlaceDetails.usd)}`);
console.log('(list prices before the monthly free usage)');
console.log(`Saved:            ${outFile}`);
