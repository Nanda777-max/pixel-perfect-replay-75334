import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ProjectsWorkspace from '@/components/mindscape/ProjectsWorkspace';
import { parseProjects } from '@/content/parse';
import { places, SIGNS, signOf } from '@/lib/drift-desk';

describe('Drift Desk', () => {
  it('gives every project its own sign, all drawn inside the box', () => {
    const signs = parseProjects().projects.map(p => { expect(p.icon && p.icon in SIGNS, p.title).toBe(true); return p.icon; });
    expect(new Set(signs).size).toBe(signs.length);
    for (const line of Object.values(SIGNS).flat()) for (const [x, y] of line as number[][]) { expect(Math.abs(x!)).toBeLessThanOrEqual(1.01); expect(Math.abs(y!)).toBeLessThanOrEqual(1.01); }
    expect(signOf('nonsense')).toBe('star'); expect(signOf('toString')).toBe('star'); expect(signOf()).toBe('star');
  });
  it('finds a clear, visible place for any number of projects, some near and some far', () => {
    for (const tall of [false, true]) for (let n = 0; n <= 16; n++) {
      const spots = places(n, tall); expect(spots).toHaveLength(n);
      spots.forEach(([x, y, far], i) => {
        expect(Math.abs(x)).toBeLessThan(0.8); expect(Math.abs(y)).toBeLessThan(0.7); expect(far).toBeGreaterThan(5);
        for (const [a, b] of spots.slice(i + 1)) expect(Math.hypot(a - x, b - y), `${n} ${i}`).toBeGreaterThan(0.19);
      });
      if (n >= 7) { const far = spots.map(s => s[2]); expect(Math.max(...far) / Math.min(...far)).toBeGreaterThan(4); }
    }
  });
  it('shows the plain list on a device that cannot draw 3D, and opens projects from it', () => {
    const close = vi.fn(); render(<ProjectsWorkspace onClose={close} />);
    expect(screen.queryByRole('button', { name: 'Drift Desk' })).toBeNull();
    const all = parseProjects().projects;
    fireEvent.click(screen.getByRole('button', { name: all[1]!.slug })); expect(screen.getByRole('heading', { level: 1, name: all[1]!.title })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'All repositories' })); expect(screen.getAllByRole('button', { name: /Open repository/ })).toHaveLength(all.length);
    fireEvent.keyDown(document, { key: 'Escape' }); expect(close).toHaveBeenCalled();
  });
});
