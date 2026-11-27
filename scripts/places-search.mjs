#!/usr/bin/env node
// Dev helper: calls Google Places API (New) Text Search and prints what came back,
// how many requests it took and what it would cost.
//
//   npm run places -- "dentist in Toronto"                       free: IDs only
//   npm run places -- "dentist in Toronto" --tier enterprise     phone, site, rating (paid)
//   npm run places -- "roofing" --rect 43.55,-79.75,43.65,-79.60 only inside a rectangle
//   npm run places -- "dentist" --type dentist --pages 1 --json  strict type, 1 page, raw JSON
//
// Options:
//   --tier ids|pro|enterprise   field set = price tier (default: ids, free)
//   --pages 1..3                pages of 20 to fetch (default: 3, max 60 results)
//   --rect lowLat,lowLng,highLat,highLng   locationRestriction rectangle (SW and NE corners)
//   --type <placeType>          includedType + strictTypeFiltering (e.g. dentist, roofing_contractor)
//   --json                      print raw places instead of a table
//
// Uses GOOGLE_PLACES_API_KEY from .env. Daily request caps are set in Google Cloud.
import 'dotenv/config';

const TIERS = {
  // Text Search Essentials (IDs Only) — free, unlimited
  ids: { pricePer1000: 0, fields: ['places.id'] },
  // Text Search Pro
  pro: {
    pricePer1000: 32,
    fields: [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.types',
      'places.primaryType',
      'places.businessStatus',
      'places.googleMapsUri',
    ],
  },
  // Text Search Enterprise
  enterprise: {
    pricePer1000: 35,
    fields: [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.primaryType',
      'places.businessStatus',
      'places.nationalPhoneNumber',
      'places.websiteUri',
      'places.rating',
      'places.userRatingCount',
    ],
  },
};

function parseArgs(argv) {
  const opts = { tier: 'ids', pages: 3, rect: null, type: null, json: false, query: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tier') opts.tier = argv[++i];
    else if (a === '--pages') opts.pages = Number(argv[++i]);
    else if (a === '--rect') opts.rect = argv[++i].split(',').map(Number);
    else if (a === '--type') opts.type = argv[++i];
    else if (a === '--json') opts.json = true;
    else opts.query.push(a);
  }
  opts.query = opts.query.join(' ');
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const apiKey = process.env.GOOGLE_PLACES_API_KEY;
const tier = TIERS[opts.tier];

if (!opts.query) {
  console.error('Usage: npm run places -- "<text query>" [--tier ids|pro|enterprise] [--pages 1..3] [--rect lowLat,lowLng,highLat,highLng] [--type <placeType>] [--json]');
  process.exit(1);
}
if (!apiKey) {
  console.error('GOOGLE_PLACES_API_KEY is not set in .env');
  process.exit(1);
}
if (!tier) {
  console.error(`Unknown --tier "${opts.tier}". Use: ${Object.keys(TIERS).join(', ')}`);
  process.exit(1);
}
if (!(opts.pages >= 1 && opts.pages <= 3)) {
  console.error('--pages must be 1, 2 or 3 (Text Search returns at most 60 results)');
  process.exit(1);
}
if (opts.rect && (opts.rect.length !== 4 || opts.rect.some(Number.isNaN))) {
  console.error('--rect must be lowLat,lowLng,highLat,highLng');
  process.exit(1);
}

const body = { textQuery: opts.query, pageSize: 20, regionCode: 'CA', languageCode: 'en' };
if (opts.rect) {
  const [lowLat, lowLng, highLat, highLng] = opts.rect;
  body.locationRestriction = {
    rectangle: {
      low: { latitude: lowLat, longitude: lowLng },
      high: { latitude: highLat, longitude: highLng },
    },
  };
}
if (opts.type) {
  body.includedType = opts.type;
  body.strictTypeFiltering = true;
}

const places = [];
let requests = 0;
let pageToken;

for (let page = 1; page <= opts.pages; page++) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': [...tier.fields, 'nextPageToken'].join(','),
    },
    body: JSON.stringify(pageToken ? { ...body, pageToken } : body),
  });
  requests++;
  const data = await res.json();
  if (!res.ok) {
    console.error(`Places API error (${res.status}):`, data.error?.message ?? data);
    process.exit(1);
  }
  places.push(...(data.places ?? []));
  pageToken = data.nextPageToken;
  if (!pageToken) break;
}

if (opts.json) {
  console.log(JSON.stringify(places, null, 2));
} else if (opts.tier === 'ids') {
  places.forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${p.id}`));
} else {
  console.table(
    places.map((p) => ({
      name: p.displayName?.text,
      type: p.primaryType,
      status: p.businessStatus,
      ...(opts.tier === 'enterprise' && {
        phone: p.nationalPhoneNumber ?? '',
        site: p.websiteUri ? new URL(p.websiteUri).hostname : '',
        rating: p.rating ?? '',
        reviews: p.userRatingCount ?? 0,
      }),
      address: p.formattedAddress,
    })),
  );
}

const cost = (n, per1000) => `$${((n * per1000) / 1000).toFixed(3)}`;
console.log('');
console.log(`Places found:   ${places.length}${places.length === 60 ? '  ← hit the 60 cap: area too big, split it' : ''}`);
console.log(`Requests:       ${requests}  (one request per page of 20)`);
console.log(`More pages:     ${pageToken ? 'yes' : 'no'}`);
console.log(`Tier:           ${opts.tier} → ${cost(requests, tier.pricePer1000)} at list price`);
console.log(`Same requests:  pro ${cost(requests, TIERS.pro.pricePer1000)} · enterprise ${cost(requests, TIERS.enterprise.pricePer1000)}`);
console.log('(list price, before the monthly free usage: Pro 5000, Enterprise 1000 requests)');
