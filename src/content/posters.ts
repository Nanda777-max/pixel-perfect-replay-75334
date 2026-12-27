// The poster wall. Each entry becomes a paper poster on the left wall of the room.
// To add one: put the image in public/images/posters/ and add an entry, for example
//   { id: 'dune', title: 'Dune', type: 'movie', image: '/images/posters/dune.jpg',
//     description: 'Optional one-liner.', whyItMatters: 'Optional: why it stays with you.' },
// The posters pack themselves into one block, however many there are.
// "shape" cuts the picture for the wall only: 'landscape' (3:2) or 'square'. Leave it out for a normal tall
// poster. "focus" picks which part a cut keeps, from 0 (top) to 1 (bottom). Opened, a poster is always whole.
// An entry with an empty title stays a placeholder. A missing image shows the placeholder art.
// Where each picture came from, and who owns it, is listed in CREDITS.md.
export type PosterShape = 'portrait' | 'landscape' | 'square';
export interface Poster {
  id: string;
  title: string;
  type: 'movie' | 'series' | 'book' | 'character' | 'other';
  image?: string;
  shape?: PosterShape;
  focus?: number;
  description?: string;
  whyItMatters?: string;
}

// Neutral descriptions for now. `whyItMatters` is left out until the owner writes it.
export const posters: Poster[] = [
  { id: 'back-to-the-future', title: 'Back to the Future', type: 'movie', image: '/images/posters/back-to-the-future.jpg',
    description: 'A time-travel adventure about a teenager sent from 1985 to 1955, who has to bring his parents together before he can get home.' },
  { id: 'interstellar', title: 'Interstellar', type: 'movie', image: '/images/posters/interstellar.jpg',
    description: 'A science-fiction film exploring space, time and human connection.' },
  { id: 'infinity-war', title: 'Avengers: Infinity War', type: 'movie', image: '/images/posters/infinity-war.jpg', shape: 'landscape', focus: 0.3,
    description: 'The Avengers and their allies try to stop Thanos from collecting all six Infinity Stones.' },
  { id: 'the-departed', title: 'The Departed', type: 'movie', image: '/images/posters/the-departed.jpg',
    description: 'A Boston crime thriller in which an undercover officer and a mole inside the police race to unmask each other.' },
  { id: 'spider-man', title: 'Spider-Man', type: 'character', image: '/images/posters/spider-man.jpg',
    description: 'A superhero whose story balances responsibility, identity and everyday life. This is the cover of Amazing Fantasy #15 (1962), his first appearance.' },
  { id: 'percy-jackson', title: 'Percy Jackson', type: 'character', image: '/images/posters/percy-jackson.jpg', shape: 'square', focus: 0.08,
    description: 'A son of Poseidon finding his place between the modern world and the gods and monsters of Greek myth. Portrait by Viktoria Ridzel.' },
];

/** The block the posters fill, in metres (width along the wall × height). */
export const posterWall = { width: 2.62, height: 2.18 };
export const POSTER_ASPECT: Record<PosterShape, number> = { portrait: 2 / 3, landscape: 3 / 2, square: 1 };
/** Bare wall between two posters. */
export const POSTER_GAP = 0.026;

export interface PosterSlot { x: number; y: number; width: number; height: number }
/** `shape` is the width for a height of 1 that leaves every poster in it uncropped. */
type Tree = { shape: number; index: number } | { shape: number; across: boolean; parts: Tree[] };

/**
 * Packs the posters edge to edge into one complete block, in different sizes, like a bedroom wall.
 * It cuts the block into rows and columns in many different ways, and keeps the way that leaves every
 * poster closest to its own shape. Works for any number of posters, and always gives the same wall.
 */
export function posterLayout(shapes: PosterShape[], wall = posterWall): PosterSlot[] {
  const n = shapes.length; if (!n) return [];
  const aspect = (i: number) => POSTER_ASPECT[shapes[i]!];
  let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grow = (items: number[], across: boolean): Tree => {
    if (items.length === 1) return { shape: aspect(items[0]!), index: items[0]! };
    const groups = Math.min(items.length, random() < 0.72 ? 2 : 3); const parts: Tree[] = []; let rest = items;
    for (let g = groups; g > 0; g--) { const take = g === 1 ? rest.length : 1 + Math.floor(random() * (rest.length - g + 1)); parts.push(grow(rest.slice(0, take), !across)); rest = rest.slice(take); }
    return { shape: across ? parts.reduce((a, p) => a + p.shape, 0) : 1 / parts.reduce((a, p) => a + 1 / p.shape, 0), across, parts };
  };
  const place = (t: Tree, x: number, y: number, w: number, h: number, out: PosterSlot[]) => {
    if ('index' in t) { out[t.index] = { x, y, width: w, height: h }; return; }
    const sizes = t.parts.map(p => (t.across ? p.shape : 1 / p.shape)); const total = sizes.reduce((a, b) => a + b, 0); let at = 0;
    t.parts.forEach((p, i) => { const share = sizes[i]! / total; if (t.across) place(p, x + at * w, y, w * share, h, out); else place(p, x, y + at * h, w, h * share, out); at += share; });
  };
  const full = { width: wall.width + POSTER_GAP, height: wall.height + POSTER_GAP };
  let best: PosterSlot[] = [], score = Infinity;
  for (let round = 0; round < 1500 + n * 150; round++) {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
    const tree = grow(order, random() < 0.5); const cut = Math.abs(Math.log(tree.shape / (full.width / full.height)));
    if (cut > score) continue;
    const slots: PosterSlot[] = []; place(tree, 0, 0, full.width, full.height, slots);
    const areas = slots.map(s => s.width * s.height), spread = Math.max(...areas) / Math.min(...areas);
    const s = cut + Math.max(0, 2 - spread) * (n > 2 ? 0.2 : 0) + Math.max(0, spread - 4.5) * 0.12; // some big, some small, none tiny
    if (s < score) { score = s; best = slots; }
  }
  return best.map(s => ({ x: s.x + (s.width - full.width) / 2, y: (full.height - s.height) / 2 - s.y, width: s.width - POSTER_GAP, height: s.height - POSTER_GAP }));
}
