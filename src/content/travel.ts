export interface VisitedCountry {
  id: string;
  country: string;
  countryCode: string; // ISO 3166-1 alpha-2, e.g. TH, IN, AU
  visited: boolean; // Set true only after confirming an actual visit.
  photos: string[]; // Filenames within /images/travel/<id>/ or absolute public paths.
  description?: string;
}
export const visitedCountries: VisitedCountry[] = [
  { id: 'india', country: 'India', countryCode: 'IN', visited: true, photos: [], description: '' },
  { id: 'australia', country: 'Australia', countryCode: 'AU', visited: true, photos: [], description: '' },
  { id: 'uae', country: 'United Arab Emirates', countryCode: 'AE', visited: true, photos: [], description: '' },
  // An example configuration, NOT a claim of travel.
  { id: 'thailand', country: 'Thailand', countryCode: 'TH', visited: false, photos: [], description: '' },
];
export function visitedCountry(code: string, countries = visitedCountries) {
  return countries.find(country => country.visited && country.countryCode.toUpperCase() === code.toUpperCase());
}
