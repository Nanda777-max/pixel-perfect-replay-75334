import { describe, it, expect } from 'vitest';
import { books } from '@/content/books';
import { music, spotifyEmbed } from '@/content/music';
import { existingImage } from '@/content/media';
import { arrange, bind, CLOTHS, COVER_STYLES, facingWidth, GAP, spineLabel, type Book } from '@/lib/bookshelf';

const shelf = books as Book[];
const book = (over: Partial<Book> = {}): Book => ({ title: 'A Title', author: 'Someone', category: 'One', ...over });

describe('the bookshelf', () => {
  it('has a title, an author and a line for every book', () => {
    for (const b of shelf) { expect(b.title && b.author && b.category && b.whyIChoseIt, b.title).toBeTruthy(); expect(b.colour! in CLOTHS, b.title).toBe(true); expect(COVER_STYLES, b.title).toContain(b.coverStyle); }
  });
  it('gives each category its own shelf and leaves no book out, on phones and desktops', () => {
    for (const room of [280, 337, 420, 680]) {
      const shelves = arrange(shelf, room, 44);
      expect(shelves.flatMap(s => s.books.map(b => b.index)).sort((a, b) => a - b)).toEqual(shelf.map((_, i) => i));
      expect([...new Set(shelves.map(s => s.category))]).toEqual([...new Set(shelf.map(b => b.category))]);
      for (const s of shelves) {
        const used = s.books.reduce((sum, b) => sum + (b.facing ? facingWidth(b.binding) + 16 : b.binding.width) + GAP, 0);
        expect(used).toBeLessThanOrEqual(room + GAP); expect(s.spare).toBeCloseTo(room - used, 5);
      }
    }
  });
  it('carries a long category on to the next shelf', () => {
    const shelves = arrange(Array.from({ length: 40 }, () => book()), 680);
    expect(shelves.length).toBeGreaterThan(1); expect(shelves.every(s => s.category === 'One')).toBe(true);
    expect(shelves.flatMap(s => s.books)).toHaveLength(40);
  });
  it('keeps every title readable on its spine', () => {
    [...shelf, book({ title: 'The Hundred-Year-Old Man Who Climbed Out of the Window' })].forEach((b, i) => {
      const { lines, size } = spineLabel(b.title, bind(b, i, 44));
      expect(lines.join(' ')).toBe(b.title); expect(lines.length).toBeLessThanOrEqual(2); expect(size).toBeGreaterThanOrEqual(12);
    });
  });
  it('accepts books without a category, a colour or a title', () => {
    expect(arrange([book({ title: '', category: '' }), book({ colour: 'nonsense' })], 337, 44).flatMap(s => s.books)).toHaveLength(2);
    expect(arrange([], 337)).toEqual([]);
  });
});

describe('the record player', () => {
  it('has artwork and a working Spotify link for every song', () => {
    for (const t of music.filter(m => m.title)) { expect(existingImage(t.albumArt), t.id).toBeTruthy(); expect(spotifyEmbed(t.spotifyUrl), t.id).toBeTruthy(); }
  });
});
