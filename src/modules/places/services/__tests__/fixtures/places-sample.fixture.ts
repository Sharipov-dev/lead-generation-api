import type { PlacesApiPlace } from '../../place-to-listing.js';

/**
 * Real Google Places listings (Toronto dentists / Mississauga roofers sample,
 * 2026-12), trimmed to the fields the grouping reads.
 */
export const PLACES_SAMPLE: PlacesApiPlace[] = [
  // Clinic + practitioner: same phone, same domain (different path), same address
  {
    id: 'ChIJRyclHdooK4gRYT5YOIKnfXA',
    displayName: { text: 'Maple Family Dentistry' },
    formattedAddress: '2963 Major Mackenzie Dr W, Maple, ON L6A 3N9',
    nationalPhoneNumber: '(905) 832-8304',
    websiteUri: 'https://maplefamilydentistry.com/',
    userRatingCount: 469,
  },
  {
    id: 'ChIJG34ElskoK4gRySxZyO_JgvA',
    displayName: { text: 'Dr. Howard Libstug' },
    formattedAddress: '2963 Major Mackenzie Dr W, Maple, ON L6A 3N9',
    nationalPhoneNumber: '(905) 832-8304',
    websiteUri: 'https://maplefamilydentistry.com/meet-dr-libstug/',
    userRatingCount: 9,
  },
  // Clinic + practitioner where the practitioner has MORE reviews
  {
    id: 'ChIJe5DwaEMrK4gRpCu0iyCH8nE',
    displayName: { text: 'York Dental Specialists' },
    formattedAddress: '350 Hwy 7 #308, Richmond Hill, ON L4B 3N2',
    nationalPhoneNumber: '(905) 763-8833',
    websiteUri: 'http://www.yorkdentalspecialists.ca/',
    userRatingCount: 73,
  },
  {
    id: 'ChIJ6esNOHzSKogRvJz-kUWJoVU',
    displayName: { text: 'Dr David Leung' },
    formattedAddress: '350 Hwy 7 #308, Richmond Hill, ON L4B 3N2',
    nationalPhoneNumber: '(905) 763-8833',
    websiteUri: 'http://www.yorkdentalspecialists.ca/',
    userRatingCount: 80,
  },
  // Two practitioner-only listings, no website, same phone
  {
    id: 'ChIJm_5vkzIwK4gRLL10LACEJYQ',
    displayName: { text: 'Wolff M Dr; Salazar J Dr' },
    formattedAddress: '1965 Finch Ave W, North York, ON M3N 2K2',
    nationalPhoneNumber: '(416) 635-7175',
    userRatingCount: 42,
  },
  {
    id: 'ChIJq6qqqjMwK4gRwOuK-Ahu_qc',
    displayName: { text: 'Miroslav Riha DDS' },
    formattedAddress: '1965 Finch Ave W, North York, ON M3N 2V3',
    nationalPhoneNumber: '(416) 635-7175',
    userRatingCount: 1,
  },
  // Same domain at two different addresses (different phones): not merged
  {
    id: 'ChIJSaQah8HW1IkRVdZeTd6leUE',
    displayName: { text: 'St Joseph Dental Clinic' },
    formattedAddress: '8 Shadlock St #9, Markham, ON L3S 3K9',
    nationalPhoneNumber: '(289) 554-3368',
    websiteUri: 'http://stjosephdentalclinic.com/',
    userRatingCount: 113,
  },
  {
    id: 'ChIJz9zDek3T1IkRdPTEYXy5wko',
    displayName: { text: 'St Joseph Dental Clinic' },
    formattedAddress: '2550 Victoria Park Ave Unit 101, North York, ON M2J 5A9',
    nationalPhoneNumber: '(416) 494-0008',
    websiteUri: 'http://stjosephdentalclinic.com/',
    userRatingCount: 30,
  },
  // Instagram as "website": never a shared domain
  {
    id: 'ChIJgVKQg62iZgERkaXVdbYkqDk',
    displayName: { text: 'Frank merci' },
    formattedAddress: '51 Moffatt Ave, Brampton, ON L6Y 2M6',
    nationalPhoneNumber: '(647) 608-6799',
    websiteUri:
      'https://instagram.com/frankmerciroofing?igshid=OGQ5ZDc2ODk2ZA==',
    userRatingCount: 30,
  },
  {
    id: 'ChIJtY2sDav4HCQRHhL1ADuuWz0',
    displayName: { text: 'Urban RenoPros' },
    formattedAddress: '46 Nathaniel Cres, Brampton, ON L6Y 5M5',
    nationalPhoneNumber: '(431) 277-6923',
    websiteUri:
      'https://www.instagram.com/urban_renopros?igsh=djZuODhza2dpZmtv&utm_source=qr',
  },
];
