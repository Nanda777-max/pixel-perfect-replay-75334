// The poster wall. Each entry becomes a framed poster on the left wall of the room.
// To add one: put the image in public/images/posters/ and add an entry, for example
//   { id: 'dune', title: 'Dune', type: 'movie', image: '/images/posters/dune.jpg',
//     description: 'Optional one-liner.', whyItMatters: 'Optional: why it stays with you.' },
// The wall arranges itself for however many entries there are, in this order.
// An entry with an empty title stays a placeholder frame. A missing image shows the placeholder art.
// Where each picture came from, and who owns it, is listed in CREDITS.md.
export interface Poster {
  id: string;
  title: string;
  type: 'movie' | 'series' | 'book' | 'character' | 'other';
  image?: string;
  description?: string;
  whyItMatters?: string;
}

// Neutral descriptions for now. `whyItMatters` is left out until the owner writes it.
export const posters: Poster[] = [
  { id: 'back-to-the-future', title: 'Back to the Future', type: 'movie', image: '/images/posters/back-to-the-future.jpg',
    description: 'A time-travel adventure about a teenager sent from 1985 to 1955, who has to bring his parents together before he can get home.' },
  { id: 'interstellar', title: 'Interstellar', type: 'movie', image: '/images/posters/interstellar.jpg',
    description: 'A science-fiction film exploring space, time and human connection.' },
  { id: 'infinity-war', title: 'Avengers: Infinity War', type: 'movie', image: '/images/posters/infinity-war.jpg',
    description: 'The Avengers and their allies try to stop Thanos from collecting all six Infinity Stones.' },
  { id: 'the-departed', title: 'The Departed', type: 'movie', image: '/images/posters/the-departed.jpg',
    description: 'A Boston crime thriller in which an undercover officer and a mole inside the police race to unmask each other.' },
  { id: 'spider-man', title: 'Spider-Man', type: 'character', image: '/images/posters/spider-man.jpg',
    description: 'A superhero whose story balances responsibility, identity and everyday life. This is the cover of Amazing Fantasy #15 (1962), his first appearance.' },
  { id: 'percy-jackson', title: 'Percy Jackson', type: 'character', image: '/images/posters/percy-jackson.jpg',
    description: 'A son of Poseidon finding his place between the modern world and the gods and monsters of Greek myth. Portrait by Viktoria Ridzel.' },
];

/** Wall area the posters share, in metres (width along the wall × height). */
export const posterWall = { width: 2.7, height: 1.75 };

/** Grid slots that fit `count` posters in the wall area without overlapping. */
export function posterLayout(count: number, wall = posterWall) {
  const columns = Math.max(2, Math.ceil(Math.sqrt(count * 1.4)));
  const rows = Math.max(1, Math.ceil(count / columns));
  const gap = 0.12;
  const width = wall.width / columns - gap;
  const height = wall.height / rows - gap;
  return Array.from({ length: count }, (_, i) => ({
    x: (i % columns - (columns - 1) / 2) * (wall.width / columns),
    y: ((rows - 1) / 2 - Math.floor(i / columns)) * (wall.height / rows),
    width,
    height,
  }));
}
