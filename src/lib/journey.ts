// Groups study and work by the place I was living in, and draws the map behind it.
import { journeyFigures, journeyPlaces, type JourneyPlace } from '@/content/journey';
import { parseEducation, parseExperience, type TimelineEntry } from '@/content/parse';
import type { CountryFeature } from './countries';

export interface JourneyEntry extends TimelineEntry {
  kind: 'study' | 'work'; remote: boolean; ongoing: boolean; when: string;
  /** Months since year 0, so entries can be compared. */
  start: number; end: number;
  figures: { value: string; label: string }[];
}
export interface JourneyChapter { name: string; place?: JourneyPlace | undefined; years: string; start: number; entries: JourneyEntry[] }

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function toEntry(e: TimelineEntry, kind: JourneyEntry['kind']): JourneyEntry {
  const marks = [...e.dates.matchAll(/([A-Z][a-z]{2}) (\d{4})/g)].map(m => ({ month: Math.max(0, MONTHS.indexOf(m[1]!)), year: Number(m[2]) }));
  const [a, b] = marks;
  const present = /Present/.test(e.dates);
  const ongoing = present || /in progress/i.test(e.status ?? '');
  const start = a ? a.year * 12 + a.month : 0;
  const end = present ? Infinity : b ? b.year * 12 + b.month : start;
  const when = !a ? e.dates
    : present ? `since ${MONTHS[a.month]} ${a.year}`
    : !b ? `${MONTHS[a.month]} ${a.year}`
    : kind === 'study' && ongoing ? `graduating ${FULL_MONTHS[b.month]} ${b.year}`
    : a.year === b.year ? `${MONTHS[a.month]} to ${MONTHS[b.month]} ${b.year}`
    : `${MONTHS[a.month]} ${a.year} to ${MONTHS[b.month]} ${b.year}`;
  const text = e.details.join(' ');
  const figures = journeyFigures.flatMap(({ find, label }) => {
    const words = find.split('#').map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const value = text.match(new RegExp(words.join('(\\d[\\d,.]*\\+?)')))?.[1];
    return value ? [{ value, label }] : [];
  });
  return { ...e, kind, remote: /^remote/i.test(e.location), ongoing, when, start, end, figures };
}

/** One chapter per place, the newest first. Remote work belongs to wherever I was living when it started. */
export function buildJourney(education = parseEducation(), experience = parseExperience(), places = journeyPlaces): JourneyChapter[] {
  const all = [...education.map(e => toEntry(e, 'study')), ...experience.map(e => toEntry(e, 'work'))];
  const chapters: JourneyChapter[] = [];
  for (const e of all.filter(x => !x.remote)) {
    const place = places.find(p => [p.name, ...(p.includes ?? [])].some(n => e.location.includes(n)));
    // A town that is not on the list yet still gets its chapter; it only has no dot on the map.
    const name = place?.name ?? e.location.split(',')[0] ?? '';
    const chapter = chapters.find(c => c.name === name);
    if (chapter) chapter.entries.push(e); else chapters.push({ name, place, years: '', start: 0, entries: [e] });
  }
  const settled = chapters.map(c => ({ c, spans: c.entries.map(e => [e.start, e.end] as const) }));
  for (const e of all.filter(x => x.remote)) {
    const home = settled.find(({ spans }) => spans.some(([s, t]) => s <= e.start && e.start <= t))
      ?? [...settled].sort((a, b) => Math.min(...b.spans.map(s => s[0])) - Math.min(...a.spans.map(s => s[0]))).find(({ spans }) => spans.some(([s]) => s <= e.start))
      ?? settled[0];
    if (home) home.c.entries.push(e); else chapters.push({ name: 'Remote', years: '', start: 0, entries: [e] });
  }
  for (const c of chapters) {
    c.entries.sort((a, b) => a.start - b.start);
    c.start = c.entries[0]?.start ?? 0;
    const from = Math.min(...c.entries.map(e => e.startYear)); const to = Math.max(...c.entries.map(e => e.endYear));
    c.years = c.entries.some(e => e.ongoing) ? `${from} to now` : from === to ? `${from}` : `${from} to ${to}`;
  }
  return chapters.sort((a, b) => b.start - a.start);
}

// ── The map (Web Mercator) ──────────────────────────────────────────────────
export type XY = [number, number];
const mercator = (lon: number, lat: number): XY => [lon * Math.PI / 180, -Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * Math.PI / 360))];

/** A projection that keeps every place inside a w × h frame, with room for the names and the title. */
export function fitMap(places: { lon: number; lat: number }[], w: number, h: number) {
  const pts = places.map(p => mercator(p.lon, p.lat));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = { left: 0.2, right: 0.1, top: 0.24, bottom: 0.14 };
  const roomW = w * (1 - pad.left - pad.right), roomH = h * (1 - pad.top - pad.bottom);
  // Never closer than a region about 25 degrees across, so one place alone still shows a coastline.
  const scale = Math.min(roomW / Math.max(x1 - x0, 0.45), roomH / Math.max(y1 - y0, 0.45));
  const dx = w * pad.left + roomW / 2 - scale * (x0 + x1) / 2, dy = h * pad.top + roomH / 2 - scale * (y0 + y1) / 2;
  return (lon: number, lat: number): XY => { const [x, y] = mercator(lon, lat); return [x * scale + dx, y * scale + dy]; };
}

/** The land that falls inside the frame, as one SVG path. */
export function landPath(features: CountryFeature[], project: (lon: number, lat: number) => XY, w: number, h: number) {
  let d = '';
  for (const f of features) {
    if (/Antarctic/.test(f.properties.name)) continue; // specks and ice that only clutter the bottom edge
    const polygons = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    for (const rings of polygons) for (const ring of rings) {
      const pts = ring.map(([lon = 0, lat = 0]) => project(lon, lat));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      if (Math.max(...xs) < 0 || Math.min(...xs) > w || Math.max(...ys) < 0 || Math.min(...ys) > h) continue;
      d += `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
    }
  }
  return d;
}

/** A gentle arc from one place to the next, always bowing to the right. */
export function arc(a: XY, b: XY) {
  const dx = b[0] - a[0], dy = b[1] - a[1], side = dy < 0 ? -1 : 1;
  return `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2 + dy * 0.27 * side} ${(a[1] + b[1]) / 2 - dx * 0.27 * side} ${b[0]} ${b[1]}`;
}
