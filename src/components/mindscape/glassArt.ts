// What is printed on the three glass sheets on the wall: my degree, my journey and my paper.
// Everything is read from the content files; the opened windows hold the detail.
import { parseResearch } from '@/content/parse';
import { educationResults } from '@/lib/education';
import { arc, buildJourney, fitMap, landPath } from '@/lib/journey';
import { loadCountries } from '@/lib/countries';

const SERIF = "'Cormorant Garamond', Georgia, serif", SANS = "'DM Sans', system-ui, sans-serif";
const WHITE = '#ffffff', GOLD = '#ffd69a';
/** Pixels to a metre of glass. */
const DETAIL = 900;
export interface Sheet { width: number; height: number; tint: string; draw: (g: CanvasRenderingContext2D, w: number, h: number) => void | Promise<void> }

function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, room: number, size: number, font: (s: number) => string) {
  let s = size; g.font = font(s); while (g.measureText(text).width > room && s > 10) { s -= 1; g.font = font(s); }
  g.fillText(text, x, y); return s;
}
/** Breaks a text into lines no wider than `room`. */
export function wrap(g: CanvasRenderingContext2D, text: string, room: number) {
  const lines: string[] = []; let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > room) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line); return lines;
}

const degree: Sheet['draw'] = (g, w, h) => {
  const d = educationResults(new Date())[0]; if (!d) return;
  const years = [d.from, d.to].map(v => v.match(/\d{4}/)?.[0]).filter(Boolean) as string[];
  g.textAlign = 'center'; g.fillStyle = GOLD; fit(g, `${d.organisation}, ${d.location.split(',')[0]}`, w / 2, h * 0.28, w * 0.74, h * 0.075, s => `600 ${s}px ${SANS}`);
  g.fillStyle = WHITE; fit(g, d.title, w / 2, h * 0.5, w * 0.84, h * 0.19, s => `600 ${s}px ${SERIF}`);
  if (d.ongoing) {
    const bar = (part: number) => { g.beginPath(); g.roundRect(w * 0.2, h * 0.64, w * 0.6 * part, h * 0.04, h * 0.02); g.fill(); };
    g.fillStyle = '#ffffff45'; bar(1); g.fillStyle = GOLD; bar(Math.max(0.04, d.progress));
  }
  g.fillStyle = WHITE; g.font = `600 ${h * 0.075}px ${SANS}`; g.fillText(years.join(d.ongoing ? ', in progress, ' : ' to '), w / 2, h * 0.82);
};

const journey: Sheet['draw'] = async (g, w, h) => {
  const stops = buildJourney().flatMap(c => (c.place ? [{ name: c.name, place: c.place, year: Math.min(...c.entries.filter(e => !e.remote).map(e => e.startYear)) }] : [])).reverse();
  if (stops.length) {
    const project = fitMap(stops.map(s => s.place), w, h);
    const land = await loadCountries().then(f => landPath(f, project, w, h)).catch(() => ''); // the route shows without it
    if (land) { const p = new Path2D(land); g.fillStyle = '#ffffff30'; g.fill(p, 'evenodd'); g.strokeStyle = '#ffffff8c'; g.lineWidth = 2; g.stroke(p); }
    const pins = stops.map(s => project(s.place.lon, s.place.lat));
    g.strokeStyle = GOLD; g.lineWidth = w * 0.0065; g.lineCap = 'round'; g.setLineDash([1, w * 0.014]);
    pins.slice(1).forEach((p, i) => g.stroke(new Path2D(arc(pins[i]!, p)))); g.setLineDash([]);
    pins.forEach(([x, y], i) => {
      const { name, place, year } = stops[i]!, left = place.label === 'left';
      g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, w * 0.0125, 0, Math.PI * 2); g.fill();
      g.textAlign = left ? 'right' : 'left'; const tx = x + (left ? -1 : 1) * w * 0.028;
      g.shadowColor = '#0b2a25'; g.shadowBlur = 12; g.fillStyle = WHITE; g.font = `700 ${h * 0.075}px ${SANS}`; g.fillText(name, tx, y + h * 0.01);
      g.fillStyle = GOLD; g.font = `600 ${h * 0.062}px ${SANS}`; g.fillText(String(year), tx, y + h * 0.083); g.shadowBlur = 0;
    });
  }
  g.textAlign = 'left'; g.fillStyle = WHITE; g.font = `600 ${h * 0.125}px ${SERIF}`; g.fillText('My journey', w * 0.09, h * 0.89);
};

const paper: Sheet['draw'] = (g, w, h) => {
  const r = parseResearch(), left = w * 0.12, room = w * 0.76;
  g.fillStyle = GOLD; g.font = `700 ${w * 0.056}px ${SANS}`; g.fillText('Research paper', left, h * 0.115);
  g.fillStyle = WHITE; let size = w * 0.092, lines: string[] = [];
  do { g.font = `600 ${size}px ${SERIF}`; lines = wrap(g, r.title ?? 'A paper I co-authored', room); size -= 1; } while (lines.length * size > h * 0.3 && size > 12);
  lines.forEach((l, i) => g.fillText(l, left, h * 0.19 + i * size * 1.03));
  // The two signals the paper keeps apart, if its summary names them.
  const bands = [...(r.summary ?? '').matchAll(/([\d.]+) ?GHz/g)].map(m => m[1]!).slice(0, 2), top = h * 0.53, deep = h * 0.25;
  g.strokeStyle = '#ffffff8c'; g.lineWidth = 3; g.strokeRect(left, top, room, deep);
  const peaks = bands.length === 2 ? [0.32, 0.68] : [0.5];
  peaks.forEach((at, i) => {
    g.strokeStyle = i ? WHITE : GOLD; g.lineWidth = 5; g.beginPath();
    for (let x = 0.03; x <= 0.97; x += 0.01) { const y = top + deep * (0.92 - 0.6 * Math.exp(-(((x - at) / 0.085) ** 2))); if (x > 0.035) g.lineTo(left + room * x, y); else g.moveTo(left + room * x, y); }
    g.stroke(); g.fillStyle = i ? WHITE : GOLD; g.textAlign = 'center'; g.font = `600 ${w * 0.05}px ${SANS}`; if (bands[i]) g.fillText(`${bands[i]} GHz`, left + room * at, top + deep * 0.22);
  });
  g.textAlign = 'left'; g.fillStyle = '#ffffff5c'; for (let i = 0; i < 4; i++) g.fillRect(left, h * (0.825 + i * 0.028), room * (i === 3 ? 0.55 : 1), h * 0.009);
};

/** Size in metres, colour of the glass and what is on it. */
export const SHEETS = {
  education: { width: 1.16, height: 0.8, tint: '#23456f', draw: degree },
  experience: { width: 1.42, height: 0.92, tint: '#1f4a42', draw: journey },
  research: { width: 0.78, height: 1.04, tint: '#5b2a24', draw: paper },
} satisfies Record<string, Sheet>;

export async function drawSheet({ width, height, draw }: Sheet) {
  const c = document.createElement('canvas'); c.width = Math.round(width * DETAIL); c.height = Math.round(height * DETAIL);
  const g = c.getContext('2d'); if (g) await draw(g, c.width, c.height);
  return c;
}
