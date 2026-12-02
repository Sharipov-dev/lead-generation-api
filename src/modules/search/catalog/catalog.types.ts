export interface IndustryEntry {
  /** label used in onboarding (`search_profiles.industries`) */
  label: string;
  /** drop: not searchable on Google Maps; merged: use `mergedInto` instead */
  status: 'active' | 'drop' | 'merged';
  mergedInto?: string;
  /** Places Table A types, searched with includedType + strictTypeFiltering */
  placeTypes: string[];
  /** free-text queries, searched without a type filter */
  textQueries: string[];
}

export interface CityEntry {
  city: string;
  /** province code, as in onboarding */
  region: string;
  lat: number;
  lng: number;
}
