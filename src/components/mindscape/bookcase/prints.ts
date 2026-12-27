// Everything printed on the books: cloth and gold foil on the outside, a title page and my notes inside.
import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { filled, isReal, notesOf, splitTitle, STILL_CHOOSING, type Book, type CoverStyle, type Look } from '@/lib/bookshelf';

export const SERIF = '"Cormorant Garamond",Georgia,serif', SANS = '"DM Sans",system-ui,sans-serif';
type G = CanvasRenderingContext2D;
let seed = 5;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function paint(w: number, h: number, draw: (g: G, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d'); if (g) draw(g, c.width, c.height); return c;
}
export function texture(c: HTMLCanvasElement, colour = true) { const t = new CanvasTexture(c); if (colour) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }
function wrap(g: G, text: string, room: number) {
  const lines: string[] = []; let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > room) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line); return lines;
}
const widest = (g: G, lines: string[]) => Math.max(0, ...lines.map(l => g.measureText(l).width));

/** Cover drawings on a 300 × 450 board, one colour, for the foil. */
const ART: Record<CoverStyle, (g: G) => void> = {
  frame: g => { g.strokeRect(116, 86, 68, 68); g.save(); g.translate(150, 120); g.rotate(Math.PI / 4); g.strokeRect(-24, -24, 48, 48); g.fillRect(-9, -9, 18, 18); g.restore(); },
  moon: g => { g.beginPath(); g.arc(150, 128, 62, 0, 7); g.fill(); for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(40 + random() * 220, 46 + random() * 190, 1.5 + random() * 2.5, 0, 7); g.fill(); } },
  bars: g => { for (let i = 0; i < 6; i++) g.fillRect(44, 60 + i * 30, 212 - i * 32, 12); },
  arches: g => { for (const r of [88, 68, 48, 28]) { g.beginPath(); g.moveTo(150 - r, 222); g.lineTo(150 - r, 138); g.arc(150, 138, r, Math.PI, 0); g.lineTo(150 + r, 222); g.stroke(); } },
  rise: g => { g.beginPath(); g.moveTo(44, 226); g.quadraticCurveTo(170, 200, 236, 72); g.stroke(); g.beginPath(); g.arc(240, 64, 11, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(60 + i * 30, 232); g.lineTo(60 + i * 30, 222 - i * i * 4); g.stroke(); } },
  dots: g => { for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) { g.beginPath(); g.arc(54 + x * 32, 56 + y * 32, 2 + ((x * 3 + y * 5) % 5) * 2.1, 0, 7); g.fill(); } },
  waves: g => { for (let i = 0; i < 7; i++) { g.beginPath(); for (let x = 36; x <= 264; x += 6) g.lineTo(x, 70 + i * 24 + Math.sin(x * 0.055 + i * 0.5) * 10); g.stroke(); } },
};

/** Cloth with foil pressed into it. The foil is drawn once, then used for the colour and again for the metal, so it catches the light. */
function pressed(w: number, h: number, { cloth, foil }: Look, draw: (g: G, w: number, h: number) => void) {
  const stamp = paint(w, h, (g, W, H) => { g.fillStyle = g.strokeStyle = '#fff'; draw(g, W, H); });
  const inked = (ink: string) => paint(w, h, (g, W, H) => { g.drawImage(stamp, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = ink; g.fillRect(0, 0, W, H); });
  const colour = paint(w, h, (g, W, H) => {
    g.fillStyle = cloth; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { g.fillStyle = y % 2 ? '#0000000f' : '#ffffff0b'; g.fillRect(0, y, W, 1.5); }
    for (let x = 0; x < W; x += 3) { g.fillStyle = x % 2 ? '#0000000d' : '#ffffff08'; g.fillRect(x, 0, 1.5, H); }
    g.drawImage(inked(foil), 0, 0);
  });
  const metal = texture(paint(w, h, (g, W, H) => { g.fillStyle = '#00d800'; g.fillRect(0, 0, W, H); g.drawImage(inked('#005c88'), 0, 0); }), false);
  return new MeshStandardMaterial({ map: texture(colour), metalnessMap: metal, roughnessMap: metal, metalness: 1, roughness: 1 });
}

export const printCover = (book: Book, look: Look) => pressed(480, 720, look, g => {
  g.scale(1.6, 1.6); g.lineWidth = 3.4; g.strokeRect(17, 17, 266, 416); g.lineWidth = 1.3; g.strokeRect(24, 24, 252, 402); g.lineWidth = 3.4; g.lineCap = 'round'; g.textAlign = 'center';
  if (!isReal(book)) { g.font = `italic 500 34px ${SERIF}`; g.fillText('Still choosing', 150, 232); return; }
  ART[look.cover](g);
  let size = 44, lines: string[]; do { g.font = `600 ${size}px ${SERIF}`; lines = wrap(g, book.title, 226); size--; } while ((lines.length > 3 || widest(g, lines) > 228) && size > 19); size++;
  const top = 338 - (lines.length - 1) * size * 0.5; lines.forEach((l, i) => g.fillText(l, 150, top + i * size * 0.98));
  g.font = `500 15px ${SANS}`; if (filled(book.author)) wrap(g, book.author, 220).slice(0, 2).forEach((l, i) => g.fillText(l, 150, top + (lines.length - 1) * size * 0.98 + 30 + i * 19));
});

/** `wide` is the book's thickness for its height. */
export const printSpine = (book: Book, look: Look, wide: number, bands: number) => pressed(720 * wide * 1.25, 720, look, (g, w, h) => {
  for (const y of [32, 40, h - 43, h - 35]) g.fillRect(0, y, w, 3);
  if (bands !== 1) for (const y of [69, h - 101]) g.fillRect(0, y, w, bands ? 11 : 5);
  g.save(); g.translate(w / 2, h * 0.47); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
  const room = h - 238, title = isReal(book) ? book.title : '·  ·  ·'; let lines = [title], size = w * 0.62; g.font = `600 ${size}px ${SERIF}`;
  if (g.measureText(title).width > room) { lines = splitTitle(title); size = w * (lines.length > 1 ? 0.38 : 0.5); g.font = `600 ${size}px ${SERIF}`; while (widest(g, lines) > room && size > 18) { size--; g.font = `600 ${size}px ${SERIF}`; } }
  lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 0.94)); g.restore();
  if (!filled(book.author)) return;
  const name = book.author.split(' ').pop()!; let small = w * 0.21; g.textAlign = 'center'; g.font = `600 ${small}px ${SANS}`; while (g.measureText(name).width > w * 0.78 && small > 10) { small--; g.font = `600 ${small}px ${SANS}`; }
  g.fillText(name, w / 2, h - 59);
});

const PAGE = { w: 900, h: 1350 };
const sheet = (tone: string, draw: (g: G) => void) => texture(paint(PAGE.w, PAGE.h, (g, w, h) => {
  g.fillStyle = tone; g.fillRect(0, 0, w, h); for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(120,90,40,${random() * 0.05})`; g.fillRect(random() * w, random() * h, 2, 2); } draw(g);
}));

/** Inside the front cover: the title page. */
export const printTitlePage = (book: Book, look: Look) => sheet('#efe2c4', g => {
  const { w, h } = PAGE; g.strokeStyle = look.rule; g.lineWidth = 7; g.strokeRect(90, 90, w - 180, h - 180); g.lineWidth = 2.5; g.strokeRect(110, 110, w - 220, h - 220);
  g.fillStyle = '#2c2418'; g.textAlign = 'center'; const title = isReal(book) ? book.title : 'Still choosing';
  let size = 96, lines: string[]; do { g.font = `600 ${size}px ${SERIF}`; lines = wrap(g, title, w - 320); size--; } while ((lines.length > 4 || widest(g, lines) > w - 310) && size > 40); size++;
  const top = h * 0.42 - (lines.length - 1) * size * 0.5; lines.forEach((l, i) => g.fillText(l, w / 2, top + i * size * 1.02));
  g.fillStyle = '#5f5030'; g.font = `500 36px ${SANS}`; if (filled(book.author)) wrap(g, book.author, w - 330).forEach((l, i) => g.fillText(l, w / 2, top + (lines.length - 1) * size * 1.02 + 90 + i * 46));
  g.font = `italic 500 44px ${SERIF}`; if (filled(book.category)) g.fillText(book.category, w / 2, h - 190);
});

type Placed = { text: string; y: number; heading: boolean; font: string };
/** Sets the notes on as many pages as they need. One short note is set large. `titled` puts the title above them, for phones, where the title page is out of sight. */
function setNotes(g: G, book: Book, titled: boolean): Placed[][] {
  const notes = isReal(book) ? notesOf(book) : [{ heading: '', text: STILL_CHOOSING }];
  const top = 190, bottom = PAGE.h - 130, room = PAGE.w - 240, length = notes.reduce((n, x) => n + x.text.length, 0);
  const size = length < 230 ? 62 : length < 420 ? 54 : 48, step = size * 1.28;
  const pages: Placed[][] = [[]]; let y = top;
  if (titled && isReal(book)) {
    const font = `600 76px ${SERIF}`, small = `500 38px ${SANS}`; g.font = font; for (const line of wrap(g, book.title, room)) { pages[0]!.push({ text: line, y, heading: false, font }); y += 78; }
    if (filled(book.author)) { g.font = small; for (const line of wrap(g, book.author, room)) { pages[0]!.push({ text: line, y, heading: false, font: small }); y += 50; } }
    y += 70;
  }
  const first = y;
  for (const { heading, text, quote } of notes) {
    const font = `${quote ? 'italic ' : ''}500 ${size}px ${SERIF}`; g.font = font; const lines = wrap(g, text, room);
    if (y > top && y !== first) { y += 40; if (y + 100 + step * 2 > bottom) { pages.push([]); y = top; } } // never a heading alone at the foot of a page
    if (heading) { pages.at(-1)!.push({ text: heading, y, heading: true, font: `italic 500 44px ${SERIF}` }); y += 96; }
    for (const line of lines) { if (y > bottom) { pages.push([]); y = top; } pages.at(-1)!.push({ text: line, y, heading: false, font }); y += step; }
  }
  return pages;
}
export const printNotes = (book: Book, titled: boolean) => {
  const measure = document.createElement('canvas').getContext('2d')!;
  return setNotes(measure, book, titled).map((page, i, all) => () => sheet('#fbf4e2', g => {
    const shade = g.createLinearGradient(0, 0, PAGE.w * 0.16, 0); shade.addColorStop(0, '#5c401c66'); shade.addColorStop(1, '#5c401c00'); g.fillStyle = shade; g.fillRect(0, 0, PAGE.w, PAGE.h);
    for (const { text, y, heading, font } of page) { g.font = font; g.fillStyle = heading ? '#8d3b22' : '#2c2418'; g.fillText(text, 130, y); }
    if (all.length > 1) { g.font = `500 36px ${SANS}`; g.fillStyle = '#5f5030'; g.textAlign = 'right'; g.fillText(`${i + 1} of ${all.length}`, PAGE.w - 110, PAGE.h - 70); }
  }));
};
