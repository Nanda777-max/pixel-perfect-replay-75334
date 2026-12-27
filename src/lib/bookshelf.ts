// How the books in src/content/books.ts are bound, and where each one stands in the bookcase. Sizes are in metres
// of the 3D case, which is drawn about twice life size.
export interface Book {
  status?: string; title: string; author: string; category?: string;
  whyIChoseIt?: string; favouriteIdea?: string; reflection?: string; cover?: string | null;
  /** Optional look of the designed cover and spine. Left out, the shelf picks one. */
  colour?: string; coverStyle?: string;
}
export const filled = (v?: string | null): v is string => Boolean(v && v.trim() && !v.includes('[PLACEHOLDER]'));
export const isReal = (b: Book) => filled(b.title);
export const STILL_CHOOSING = 'A book I love goes here. Still choosing.';

const GOLD = '#f7dc97', DARK = '#3b2408';
/** Cloth colours, drawn from the room's palette, each with a foil that stays readable on it. */
export const CLOTHS = {
  green: { bg: '#3f5a46', foil: GOLD }, tan: { bg: '#8a5d3b', foil: '#fff0c9' }, sage: { bg: '#8f9d7b', foil: '#1f2a16' },
  forest: { bg: '#2d3a33', foil: GOLD }, terracotta: { bg: '#a8583f', foil: '#fff0c9' }, blue: { bg: '#3e5566', foil: GOLD },
  cream: { bg: '#e9dcc0', foil: '#6b3d14' }, gold: { bg: '#c9a54f', foil: DARK }, burgundy: { bg: '#6d2c26', foil: GOLD },
} as const;
export type Cloth = keyof typeof CLOTHS;
export const COVER_STYLES = ['frame', 'moon', 'bars', 'arches', 'rise', 'dots', 'waves'] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];

export interface Look { cloth: string; foil: string; /** Lines on the title page. */ rule: string; cover: CoverStyle }
export function lookOf(book: Book, i: number): Look {
  const names = Object.keys(CLOTHS) as Cloth[]; const name = book.colour && Object.hasOwn(CLOTHS, book.colour) ? (book.colour as Cloth) : names[i % names.length]!;
  const { bg, foil } = CLOTHS[name];
  return { cloth: bg, foil, rule: name === 'cream' ? '#7a4a1c' : bg, cover: COVER_STYLES.find(s => s === book.coverStyle) ?? COVER_STYLES[i % COVER_STYLES.length]! };
}

export interface Note { heading: string; text: string; quote?: boolean }
export function notesOf(book: Book): Note[] {
  return [
    ...(filled(book.favouriteIdea) ? [{ heading: 'Favourite idea', text: `“${book.favouriteIdea}”`, quote: true }] : []),
    ...(filled(book.whyIChoseIt) ? [{ heading: 'Why it’s on the shelf', text: book.whyIChoseIt }] : []),
    ...(filled(book.reflection) ? [{ heading: 'What stayed with me', text: book.reflection }] : []),
  ];
}

/** A long title in the two most even lines. */
export function splitTitle(title: string): string[] {
  const words = title.split(' '); if (words.length < 2) return [title];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (c: string[]) => Math.max(...c.map(l => l.length));
  return cuts.reduce((best, c) => (longest(c) < longest(best) ? c : best));
}

/** How deep every book is, which is also the width of its cover. */
export const DEPTH = 0.66;
/** How far the front cover swings on its hinge. Negative turns it towards the reader and over to the left, never into the pages. */
export const OPEN_ANGLE = -2.9;
const HEIGHTS = [0.98, 0.94, 1.03, 0.99, 0.95, 1.05, 1, 0.93, 1.02, 0.95, 0.99, 0.96];
const WIDTHS = [0.235, 0.21, 0.24, 0.22, 0.25, 0.23, 0.215, 0.245];
/** Space kept clear on both sides of a cover that faces out. */
const CLEAR = 0.13, GAP = 0.006;

export interface Stood { index: number; width: number; height: number; /** Middle of the book, from the left of the shelf. */ x: number; facing: boolean }
export interface Shelf { category: string | null; books: Stood[]; /** Where the empty part of the shelf begins, and how wide it is. */ end: number; free: number }

/** One category to a shelf, carrying on to the next when it is full. The last book shows its cover where there is room. */
export function arrange(books: Book[], room: number, { margin = 0.16, thicker = 1 } = {}): Shelf[] {
  const shelves: Shelf[] = []; const inside = room - margin * 2;
  const sized = books.map((b, index) => { const n = isReal(b) ? b.title.length : 0; return { index, height: HEIGHTS[index % 12]!, width: Math.max(WIDTHS[index % 8]!, n > 20 ? 0.25 : n > 14 ? 0.23 : 0) * thicker }; });
  for (const category of new Set(books.map(b => (filled(b.category) ? b.category : null)))) {
    let waiting = sized.filter(({ index }) => (filled(books[index]!.category) ? books[index]!.category : null) === category);
    while (waiting.length) {
      let used = 0, n = 0; while (n < waiting.length && (n === 0 || used + waiting[n]!.width <= inside)) used += waiting[n++]!.width + GAP;
      const row = waiting.slice(0, n); waiting = waiting.slice(n);
      const spines = row.slice(0, -1).reduce((sum, b) => sum + b.width + GAP, 0), before = row.length > 1 ? CLEAR : 0;
      const show = spines + before + DEPTH <= inside; let x = margin;
      const stood = row.map((b, i): Stood => {
        const facing = show && i === row.length - 1, wide = facing ? DEPTH : b.width; if (facing) x += before;
        const place = { ...b, x: x + wide / 2, facing }; x += wide + GAP; return place;
      });
      shelves.push({ category, books: stood, end: x + (show ? CLEAR / 2 : 0), free: room - margin - x - (show ? CLEAR / 2 : 0) });
    }
  }
  return shelves;
}
