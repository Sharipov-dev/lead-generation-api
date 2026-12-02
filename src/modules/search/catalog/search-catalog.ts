import type { Circle } from '../geo/tiles.js';
import type { CityEntry, IndustryEntry } from './catalog.types.js';
import { CITIES } from './cities.generated.js';
import { INDUSTRIES } from './industries.generated.js';

/**
 * A query key names one sweep of the coverage tree: either a Places type
 * (`type:dentist`, searched with includedType + strictTypeFiltering) or a text
 * query (`text:house cleaning service`). A niche can have several.
 */
export type QueryKey = `type:${string}` | `text:${string}`;

export interface PlacesQuery {
  textQuery: string;
  includedType?: string;
}

export function queryFor(key: QueryKey): PlacesQuery {
  const [kind, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'type') return { textQuery: value.replaceAll('_', ' '), includedType: value };
  return { textQuery: value };
}

const byLabel = new Map(INDUSTRIES.map((i) => [i.label.toLowerCase(), i]));

/** Follows `merged` entries; null for unknown or dropped niches. */
export function findIndustry(label: string): IndustryEntry | null {
  let entry = byLabel.get(label.trim().toLowerCase());
  for (let hops = 0; entry?.status === 'merged' && entry.mergedInto && hops < 3; hops++) {
    entry = byLabel.get(entry.mergedInto.toLowerCase());
  }
  return entry && entry.status === 'active' ? entry : null;
}

export function queryKeysFor(entry: IndustryEntry): QueryKey[] {
  return [
    ...entry.placeTypes.map((t): QueryKey => `type:${t}`),
    ...entry.textQueries.map((q): QueryKey => `text:${q.trim().toLowerCase()}`),
  ];
}

export interface ResolvedNiches {
  /** query key → niche labels that asked for it */
  queryKeys: Map<QueryKey, string[]>;
  /** labels we can't search (unknown or dropped) */
  unsupported: string[];
}

export function resolveNiches(labels: readonly string[]): ResolvedNiches {
  const queryKeys = new Map<QueryKey, string[]>();
  const unsupported: string[] = [];
  for (const label of labels) {
    const entry = findIndustry(label);
    if (!entry) {
      unsupported.push(label);
      continue;
    }
    for (const key of queryKeysFor(entry)) {
      queryKeys.set(key, [...(queryKeys.get(key) ?? []), entry.label]);
    }
  }
  return { queryKeys, unsupported };
}

/** Places types of the niches the user wants to avoid (text-only niches can't be matched by type). */
export function avoidedTypes(labels: readonly string[]): Set<string> {
  const types = new Set<string>();
  for (const label of labels) for (const t of findIndustry(label)?.placeTypes ?? []) types.add(t);
  return types;
}

export interface SearchAreaInput {
  city: string;
  region: string;
  radiusKm: number;
}

export interface ResolvedArea extends Circle {
  city: string;
  region: string;
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

export function findCity(city: string, region: string): CityEntry | null {
  return (
    CITIES.find((c) => normalize(c.city) === normalize(city) && normalize(c.region) === normalize(region)) ?? null
  );
}

export function resolveAreas(areas: readonly SearchAreaInput[]): {
  areas: ResolvedArea[];
  unknown: SearchAreaInput[];
} {
  const resolved: ResolvedArea[] = [];
  const unknown: SearchAreaInput[] = [];
  for (const area of areas) {
    const city = findCity(area.city, area.region);
    if (!city) unknown.push(area);
    else
      resolved.push({
        city: city.city,
        region: city.region,
        center: { lat: city.lat, lng: city.lng },
        radiusM: area.radiusKm * 1000,
      });
  }
  return { areas: resolved, unknown };
}
