// How the books in src/content/books.ts are bound, labelled and arranged on the shelves.
export interface Book {
  status?: string; title: string; author: string; category?: string;
  whyIChoseIt?: string; favouriteIdea?: string; reflection?: string; cover?: string | null;
  /** Optional look of the designed cover and spine. Left out, the shelf picks one. */
  colour?: string; coverStyle?: string;
}
export const filled = (v?: string | null): v is string => Boolean(v && v.trim() && !v.includes('[PLACEHOLDER]'));
export const isReal = (b: Book) => filled(b.title);

/** Cloth colours, drawn from the room's palette. */
export const CLOTHS = {
  green: { bg: '#3f5a46', ink: '#f3ecd9' }, tan: { bg: '#8a5d3b', ink: '#f6ead2' }, sage: { bg: '#7f8d6c', ink: '#1f2418' },
  forest: { bg: '#2d3a33', ink: '#e8d9b0' }, terracotta: { bg: '#a8644b', ink: '#fff6e8' }, blue: { bg: '#3e5566', ink: '#ece5d2' },
  cream: { bg: '#e9dcc0', ink: '#3a3328' }, gold: { bg: '#c9a54f', ink: '#2c2a22' }, burgundy: { bg: '#6d2c26', ink: '#f1dcb6' },
} as const;
export type Cloth = keyof typeof CLOTHS;
export const COVER_STYLES = ['frame', 'moon', 'bars', 'arches', 'rise', 'dots', 'waves'] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];

const HEIGHTS = [172, 160, 180, 155, 168, 176, 150, 165, 182, 158, 170, 152];
const WIDTHS = [40, 36, 46, 34, 38, 42, 44, 36, 40, 36, 34, 42];
/** Space the gold bands take from the title, for each of the four spine patterns. */
const TRIM = [54, 82, 70, 48];

export interface Binding { cloth: Cloth; cover: CoverStyle; pattern: number; width: number; height: number }
export function bind(book: Book, i: number, minWidth = 0): Binding {
  const cloths = Object.keys(CLOTHS) as Cloth[];
  const letters = filled(book.title) ? book.title.length : 0; // longer titles get a thicker book
  return {
    cloth: book.colour && book.colour in CLOTHS ? (book.colour as Cloth) : cloths[i % cloths.length]!,
    cover: COVER_STYLES.find(s => s === book.coverStyle) ?? COVER_STYLES[i % COVER_STYLES.length]!,
    pattern: i % 4, height: HEIGHTS[(i * 5) % 12]!, width: Math.max(WIDTHS[(i * 7) % 12]!, minWidth, letters > 20 ? 46 : letters > 12 ? 42 : 0),
  };
}

/** The title as it fits on a spine: one line where it can, two for long titles, never smaller than 12px. */
export function spineLabel(title: string, b: Binding): { lines: string[]; size: number } {
  const room = b.height - TRIM[b.pattern]!; const em = 0.44; // average letter width of the spine typeface
  const one = Math.min(19, b.width * 0.5, room / (title.length * em));
  const words = title.split(' ');
  if (one >= 14 || words.length < 2) return { lines: [title], size: Math.max(12, one) };
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const lines = cuts.reduce((best, c) => (Math.max(...c.map(l => l.length)) < Math.max(...best.map(l => l.length)) ? c : best));
  return { lines, size: Math.max(12, Math.min(17, b.width * 0.37, room / (Math.max(...lines.map(l => l.length)) * em))) };
}

export interface Stood { index: number; binding: Binding; facing: boolean }
export interface Shelf { category: string | null; books: Stood[]; spare: number }
export const GAP = 2;
/** Width of a book standing with its cover facing out. */
export const facingWidth = (b: Binding) => Math.round(b.height * 0.66);

/** One category to a shelf, carrying on to the next when it is full. Shelves with room show one cover. */
export function arrange(books: Book[], room: number, minWidth = 0): Shelf[] {
  if (room <= 0) return [];
  const shelves: Shelf[] = [];
  const categories = [...new Set(books.map(b => (filled(b.category) ? b.category : null)))];
  for (const category of categories) {
    let shelf: Shelf | undefined;
    books.forEach((book, index) => {
      if ((filled(book.category) ? book.category : null) !== category) return;
      const binding = bind(book, index, minWidth);
      if (!shelf || shelf.spare < binding.width) shelves.push((shelf = { category, books: [], spare: room }));
      shelf.books.push({ index, binding, facing: false }); shelf.spare -= binding.width + GAP;
    });
  }
  shelves.forEach((s, i) => {
    const show = i % 2 ? s.books[0] : s.books[s.books.length - 1];
    const extra = show ? facingWidth(show.binding) - show.binding.width + 16 : 0;
    if (show && s.books.length > 1 && isReal(books[show.index]!) && s.spare > extra + 20) { show.facing = true; s.spare -= extra; }
  });
  return shelves;
}
