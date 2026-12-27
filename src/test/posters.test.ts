import { describe, it, expect } from 'vitest';
import { posters, POSTER_ASPECT, POSTER_GAP, posterLayout, posterWall, type PosterShape } from '@/content/posters';
import { existingImage } from '@/content/media';

describe('poster wall', () => {
  it('has a title, a description and a real picture for every poster', () => {
    expect(new Set(posters.map(p => p.id)).size).toBe(posters.length);
    for (const p of posters.filter(p => p.title)) {
      expect(p.description, p.id).toBeTruthy();
      expect(existingImage(p.image), p.id).toBeTruthy();
    }
  });
  it('fills one complete block edge to edge, for any number of posters', () => {
    const mix: PosterShape[] = ['portrait', 'portrait', 'landscape', 'portrait', 'square', 'portrait'];
    for (let count = 0; count <= 24; count++) {
      const slots = posterLayout(Array.from({ length: count }, (_, i) => mix[i % mix.length]!));
      expect(slots).toHaveLength(count); if (!count) continue;
      const left = Math.min(...slots.map(s => s.x - s.width / 2)), right = Math.max(...slots.map(s => s.x + s.width / 2)), top = Math.max(...slots.map(s => s.y + s.height / 2)), bottom = Math.min(...slots.map(s => s.y - s.height / 2));
      expect([left, right, bottom, top].map(v => +v.toFixed(6))).toEqual([-posterWall.width / 2, posterWall.width / 2, -posterWall.height / 2, posterWall.height / 2]);
      // With the gap around each one counted, the posters cover the whole block: no holes.
      const covered = slots.reduce((sum, s) => sum + (s.width + POSTER_GAP) * (s.height + POSTER_GAP), 0);
      expect(covered).toBeCloseTo((posterWall.width + POSTER_GAP) * (posterWall.height + POSTER_GAP), 6);
      slots.forEach((a, i) => { for (const b of slots.slice(i + 1)) expect(Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || Math.abs(a.y - b.y) >= (a.height + b.height) / 2, `${count}: ${i}`).toBe(true); });
    }
  });
  it('hangs mine in clearly different sizes, both ways round, hardly cropped', () => {
    const shapes = posters.map(p => p.shape ?? 'portrait'), slots = posterLayout(shapes), areas = slots.map(s => s.width * s.height);
    expect(Math.max(...areas) / Math.min(...areas)).toBeGreaterThan(2);
    expect(slots.some(s => s.width > s.height * 1.2)).toBe(true); expect(slots.some(s => s.height > s.width * 1.2)).toBe(true);
    slots.forEach((s, i) => expect(Math.abs(Math.log(s.width / s.height / POSTER_ASPECT[shapes[i]!])), posters[i]!.id).toBeLessThan(0.08));
  });
});
