/** [lowLat, lowLng, highLat, highLng] */
export type Rect = [number, number, number, number];

/** A Text Search query: free text, optionally limited to one Places type. */
export interface PlacesQuery {
  textQuery: string;
  includedType?: string;
}

/** Place fields we buy (Enterprise SKU), flattened. */
export interface PlaceData {
  id: string;
  name: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  types: string[];
  primaryType: string | null;
  businessStatus: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  userRatingCount: number | null;
  mapsUri: string | null;
}

export interface IdsPage {
  ids: string[];
  nextPageToken?: string;
}

export interface PlacesPage {
  places: PlaceData[];
  nextPageToken?: string;
}

/** Fields we request from Places API (New), as in the field mask. */
export const ENTERPRISE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'types',
  'primaryType',
  'businessStatus',
  'nationalPhoneNumber',
  'websiteUri',
  'rating',
  'userRatingCount',
  'googleMapsUri',
] as const;

/** List prices, USD per request, first paid tier (Google gives a monthly free usage on top). */
export const PLACES_PRICE_USD = {
  /** Text Search with places.id only (SKU "IDs Only"): free and unlimited */
  textSearchIds: 0,
  /** Text Search Enterprise, up to 20 places per request */
  textSearchEnterprise: 0.035,
  /** Place Details Enterprise, one place */
  placeDetailsEnterprise: 0.02,
} as const;

export const PAGE_SIZE = 20;
/** Text Search never returns more than 3 pages of 20 */
export const MAX_PAGES = 3;
