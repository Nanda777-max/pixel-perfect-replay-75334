import { describe, it, expect } from 'vitest';
import { buildJourney, fitMap, landPath } from '@/lib/journey';
import { journeyPlaces } from '@/content/journey';
import { parseEducation, parseExperience, type TimelineEntry } from '@/content/parse';

const entry = (over: Partial<TimelineEntry>): TimelineEntry => ({ title: 'T', organisation: 'O', location: 'Melbourne, Australia', dates: 'Jan 2030 – Feb 2030', startYear: 2030, endYear: 2030, details: [], tools: [], coursework: [], ...over });

describe('the journey map', () => {
  it('groups study and work by place, newest place first', () => {
    const chapters = buildJourney();
    expect(chapters.map(c => [c.name, c.years])).toEqual([['Melbourne', '2025 to now'], ['Kolkata', '2023 to 2025'], ['Kerala', '2019 to 2023']]);
    expect(chapters.map(c => c.entries.map(e => e.organisation))).toEqual([['Monash University', 'KitaHQ'], ['Tata Consultancy Services'], ['TKM College of Engineering', 'Evoura Technologies']]);
  });
  it('leaves nothing out', () => {
    expect(buildJourney().flatMap(c => c.entries)).toHaveLength(parseEducation().length + parseExperience().length);
  });
  it('reads every large number from the text, never from a copy of it', () => {
    const [melbourne] = buildJourney();
    const [study, work] = melbourne!.entries;
    expect(work!.figures.map(f => f.value)).toEqual(['7', '5,000+', '1,700+']);
    for (const e of [study!, work!]) for (const f of e.figures) expect(e.details.join(' ')).toContain(f.value);
    expect(study!.figures).toHaveLength(1);
    expect(buildJourney([], [entry({ details: ['Led an 11-person team.'] })])[0]!.entries[0]!.figures).toEqual([{ value: '11', label: 'person team' }]);
    expect(buildJourney([], [entry({ details: ['No numbers here.'] })])[0]!.entries[0]!.figures).toEqual([]);
  });
  it('writes dates in plain words', () => {
    expect(buildJourney().flatMap(c => c.entries.map(e => e.when))).toEqual(['graduating June 2027', 'Jun to Jul 2026', 'Aug 2023 to Jun 2025', 'Jun 2019 to Jul 2023', 'Dec 2020 to Jan 2021']);
    expect(buildJourney([], [entry({ dates: 'Mar 2030 – Present' })])[0]).toMatchObject({ years: '2030 to now', entries: [{ when: 'since Mar 2030' }] });
  });
  it('still shows a town that is not on the map list, and remote work with no home', () => {
    expect(buildJourney([], [entry({ location: 'Sydney, Australia' })])[0]).toMatchObject({ name: 'Sydney', place: undefined });
    expect(buildJourney([], [entry({ location: 'remote' })])[0]).toMatchObject({ name: 'Remote' });
  });
  it('keeps every place inside the frame at phone and desktop sizes', () => {
    for (const [w, h] of [[375, 268], [320, 200], [640, 740], [400, 390]] as const) {
      const project = fitMap(journeyPlaces, w, h);
      for (const p of journeyPlaces) { const [x, y] = project(p.lon, p.lat); expect(x).toBeGreaterThan(w * 0.15); expect(x).toBeLessThan(w * 0.95); expect(y).toBeGreaterThan(h * 0.1); expect(y).toBeLessThan(h * 0.9); }
    }
  });
  it('draws only the land inside the frame', () => {
    const square = (x: number, y: number) => ({ type: 'Feature' as const, properties: { name: '', code: '' }, geometry: { type: 'Polygon' as const, coordinates: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y]]] } });
    const project = fitMap(journeyPlaces, 640, 676);
    expect(landPath([square(100, 0)], project, 640, 676)).toMatch(/^M.*Z$/);
    expect(landPath([square(-100, 40)], project, 640, 676)).toBe('');
  });
});
