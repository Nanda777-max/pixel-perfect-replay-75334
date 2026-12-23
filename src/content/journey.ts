// The map in "My journey". The study and work themselves come from education.ts and experience.ts;
// this file only says where each place is on the map and which numbers to show large.
export interface JourneyPlace {
  name: string; lon: number; lat: number;
  /** Other towns that belong to this place, as they are written in education.ts and experience.ts. */
  includes?: string[];
  /** Which side of the dot the name sits on. */
  label?: 'left' | 'right';
}

export const journeyPlaces: JourneyPlace[] = [
  { name: 'Melbourne', lon: 144.96, lat: -37.81, label: 'left' },
  { name: 'Kolkata', lon: 88.36, lat: 22.57, label: 'right' },
  { name: 'Kerala', lon: 76.61, lat: 8.89, includes: ['Kollam', 'Kochi'], label: 'left' },
];

// "#" stands for the number, which is read from the text itself. If the number changes there it
// changes on the map, and if the words are not there nothing is shown.
export const journeyFigures: { find: string; label: string }[] = [
  { find: '#-person', label: 'person team' },
  { find: '# qualified leads', label: 'qualified leads' },
  { find: '# outreach messages', label: 'outreach messages' },
  { find: '# High Distinctions', label: 'High Distinctions' },
];
