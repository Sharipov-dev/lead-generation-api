import type { BusinessListing } from '../../business-grouping.js';

/** Test helper: a raw Places API (New) place, as in the sample fixture, as a listing. */
export interface PlacesApiPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  userRatingCount?: number;
}

export function toBusinessListing(place: PlacesApiPlace): BusinessListing {
  return {
    id: place.id,
    name: place.displayName?.text ?? '',
    phone: place.nationalPhoneNumber ?? place.internationalPhoneNumber,
    website: place.websiteUri,
    address: place.formattedAddress,
    reviewCount: place.userRatingCount,
  };
}
