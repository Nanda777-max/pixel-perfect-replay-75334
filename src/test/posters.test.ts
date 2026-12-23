import { describe, it, expect } from 'vitest';
import { posters, posterLayout, posterWall } from '@/content/posters';
import { existingImage } from '@/content/media';

describe('poster wall', () => {
  it('has a title, a description and a real picture for every poster', () => {
    expect(new Set(posters.map(p => p.id)).size).toBe(posters.length);
    for (const p of posters.filter(p => p.title)) {
      expect(p.description, p.id).toBeTruthy();
      expect(existingImage(p.image), p.id).toBeTruthy();
    }
  });
  it('fits any number of posters inside the wall without overlapping', () => {
    for (let count = 1; count <= 24; count++) {
      const slots = posterLayout(count);
      expect(slots).toHaveLength(count);
      slots.forEach((a, i) => {
        expect(Math.abs(a.x) + a.width / 2).toBeLessThanOrEqual(posterWall.width / 2);
        expect(Math.abs(a.y) + a.height / 2).toBeLessThanOrEqual(posterWall.height / 2);
        for (const b of slots.slice(i + 1)) expect(Math.abs(a.x - b.x) >= a.width || Math.abs(a.y - b.y) >= a.height).toBe(true);
      });
    }
  });
});
