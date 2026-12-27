import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Group, Vector3 } from 'three';
import Library from '@/components/mindscape/Library';
import { books } from '@/content/books';
import { music } from '@/content/music';
import { spotifyUri } from '@/lib/spotify-remote';
import { existingImage } from '@/content/media';
import { arrange, CLOTHS, COVER_STYLES, DEPTH, lookOf, notesOf, OPEN_ANGLE, splitTitle, type Book } from '@/lib/bookshelf';

const shelf = books as Book[];
const book = (over: Partial<Book> = {}): Book => ({ title: 'A Title', author: 'Someone', category: 'One', ...over });
const brightness = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };

describe('the bookshelf', () => {
  it('has a title, an author and a line for every book', () => {
    for (const b of shelf) { expect(b.title && b.author && b.category && b.whyIChoseIt, b.title).toBeTruthy(); expect(b.colour! in CLOTHS, b.title).toBe(true); expect(COVER_STYLES, b.title).toContain(b.coverStyle); }
  });
  it('gives each category its own shelf, leaves no book out and never overlaps two', () => {
    const many = Array.from({ length: 40 }, () => book());
    for (const [list, room, options] of [[shelf, 2.92, {}], [shelf, 2.2, { margin: 0.08, thicker: 1.1 }], [many, 2.92, {}], [many, 2.2, { margin: 0.08, thicker: 1.1 }]] as const) {
      const shelves = arrange([...list], room, options);
      expect(shelves.flatMap(s => s.books.map(b => b.index)).sort((a, b) => a - b)).toEqual(list.map((_, i) => i));
      expect([...new Set(shelves.map(s => s.category))]).toEqual([...new Set(list.map(b => b.category))]);
      for (const { books: row, end, free } of shelves) {
        const wide = (i: number) => (row[i]!.facing ? DEPTH : row[i]!.width);
        row.forEach((b, i) => { expect(b.x - wide(i) / 2).toBeGreaterThan(i ? row[i - 1]!.x + wide(i - 1) / 2 : 0); expect(b.x + wide(i) / 2).toBeLessThan(room); });
        expect(end + free).toBeLessThan(room); expect(end).toBeGreaterThanOrEqual(row.at(-1)!.x + wide(row.length - 1) / 2);
      }
    }
    expect(arrange(shelf, 2.92).every(s => s.books.at(-1)!.facing)).toBe(true); // each shelf shows one cover
  });
  it('accepts books without a category, a colour or a title', () => {
    expect(arrange([book({ title: '', category: '' }), book({ colour: 'nonsense' })], 2.92).flatMap(s => s.books)).toHaveLength(2);
    expect(arrange([], 2.92)).toEqual([]); expect(lookOf(book({ colour: 'toString', coverStyle: 'no' }), 3).cloth).toBe(Object.values(CLOTHS)[3]!.bg);
  });
  it('splits a long title evenly and keeps the lettering readable on every cloth', () => {
    expect(splitTitle('Charlie and the Chocolate Factory')).toEqual(['Charlie and the', 'Chocolate Factory']); expect(splitTitle('Matilda')).toEqual(['Matilda']);
    for (const [name, { bg, foil }] of Object.entries(CLOTHS)) { const [a, b] = [brightness(bg), brightness(foil)].sort((x, y) => y - x); expect((a! + 0.05) / (b! + 0.05), name).toBeGreaterThan(4.4); }
  });
  it('opens the front cover towards the reader and to the left, away from the pages', () => {
    const turned = new Group(); turned.rotation.y = -Math.PI / 2; const hinge = new Group(); hinge.position.set(0.1, 0, DEPTH / 2); turned.add(hinge); // a book facing the reader, who is at +z
    let last = -Infinity;
    for (let open = 0; open <= 1.0001; open += 0.05) {
      hinge.rotation.y = open * OPEN_ANGLE; turned.updateMatrixWorld(true);
      const edge = hinge.localToWorld(new Vector3(0, 0, -DEPTH)).sub(hinge.getWorldPosition(new Vector3()));
      expect(edge.z, `at ${open}`).toBeGreaterThanOrEqual(-1e-9); // never behind the page
      expect(-edge.x).toBeGreaterThan(last); last = -edge.x;       // always moving left
    }
    expect(last).toBeGreaterThan(DEPTH * 0.9);
  });
  it('is a plain list with every note on a device that cannot draw 3D', () => {
    const close = vi.fn(); render(<Library onClose={close} />);
    for (const b of shelf) { expect(screen.getByRole('heading', { name: b.title })).toBeTruthy(); for (const n of notesOf(b)) expect(screen.getByText(n.text)).toBeTruthy(); }
    fireEvent.click(screen.getByRole('button', { name: 'Close the bookcase' })); return vi.waitFor(() => expect(close).toHaveBeenCalled());
  });
});

describe('the record player', () => {
  it('has the official cover, a spare picture and a working Spotify link for every song', () => {
    for (const t of music.filter(m => m.title)) { expect(t.albumArt, t.id).toMatch(/^https:\/\/i\.scdn\.co\/image\/ab67616d0000b273[0-9a-f]{24}$/); expect(existingImage(t.spareArt), t.id).toBeTruthy(); expect(spotifyUri(t.spotifyUrl), t.id).toBeTruthy(); }
  });
});
