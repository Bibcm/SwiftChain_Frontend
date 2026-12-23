import type { PlaceSuggestion } from '@/services/places';

/** Response shape of GET /api/places/autocomplete, as returned by fetchPlaceSuggestions. */
export const mockLagosSuggestions: PlaceSuggestion[] = [
  {
    id: 'place-lagos-1',
    place_name: '12 Admiralty Way, Lekki, Lagos',
    latitude: 6.4474,
    longitude: 3.4723,
    city: 'Lagos',
    postcode: '106104',
  },
  {
    id: 'place-lagos-2',
    place_name: '5 Adeola Odeku Street, Victoria Island, Lagos',
    latitude: 6.4302,
    longitude: 3.4216,
    city: 'Lagos',
    postcode: '101241',
  },
];

export const mockAbujaSuggestions: PlaceSuggestion[] = [
  {
    id: 'place-abuja-1',
    place_name: '1 Aminu Kano Crescent, Wuse 2, Abuja',
    latitude: 9.0765,
    longitude: 7.4808,
    city: 'Abuja',
    postcode: '904101',
  },
];
