// Drift Desk, the parts that need no 3D: each project's sign, and where the projects float.
export type Point = [number, number];
type Line = Point[];

// Line drawings in a -1..1 box. The stars of a cluster gather into these.
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 28): Line =>
  Array.from({ length: steps + 1 }, (_, i) => { const a = (from + (to - from) * i / steps) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const rounded = (x: number, y: number, w: number, h: number, r: number): Line =>
  [...arc(x + w - r, y + h - r, r, r, 0, 90, 6), ...arc(x + r, y + h - r, r, r, 90, 180, 6), ...arc(x + r, y + r, r, r, 180, 270, 6), ...arc(x + w - r, y + r, r, r, 270, 360, 6), [x + w, y + h - r]];
const polar = (degrees: number, r: number): Point => [Math.cos(degrees * Math.PI / 180) * r, Math.sin(degrees * Math.PI / 180) * r];

const football: Line[] = [arc(0, 0, 1, 1, 0, 360, 64), Array.from({ length: 6 }, (_, i) => polar(90 + i * 72, 0.36))];
for (let i = 0; i < 5; i++) { const a = 90 + i * 72; football.push([polar(a, 0.36), polar(a, 0.7)], [polar(a - 18, 0.98), polar(a, 0.7), polar(a + 18, 0.98)]); }

/** The signs a project can have: the `Icon:` line in projects.ts. */
export const SIGNS = {
  football,
  microphone: [[...arc(0, 0.45, 0.38, 0.42, 0, 180), ...arc(0, 0.05, 0.38, 0.38, 180, 360)], [[-0.38, 0.45], [0.38, 0.45]], [[-0.38, 0.25], [0.38, 0.25]], [[-0.38, 0.05], [0.38, 0.05]], arc(0, 0.05, 0.68, 0.62, 180, 360), [[0, -0.57], [0, -0.95]], [[-0.42, -0.95], [0.42, -0.95]]],
  parking: [rounded(-0.9, -0.9, 1.8, 1.8, 0.3), [[-0.3, -0.6], [-0.3, 0.6], ...arc(0.05, 0.26, 0.36, 0.34, 90, -90), [-0.3, -0.08]]],
  card: [rounded(-1, -0.64, 2, 1.28, 0.16), [[-1, 0.32], [1, 0.32]], [[-1, 0.12], [1, 0.12]], rounded(-0.76, -0.4, 0.38, 0.28, 0.06), [[0.2, -0.28], [0.74, -0.28]]],
  ship: [[[-1, -0.12], [1, -0.12], [0.68, -0.62], [-0.7, -0.62], [-1, -0.12]], [[-0.68, -0.12], [-0.68, 0.2], [0.62, 0.2], [0.74, -0.12]], [[-0.46, 0.2], [-0.46, 0.48], [0.34, 0.48], [0.42, 0.2]], [[-0.2, 0.48], [-0.28, 0.86], [0.04, 0.86], [0.08, 0.48]], [[-0.4, 0.04], [-0.24, 0.04]], [[-0.04, 0.04], [0.12, 0.04]], [[0.3, 0.04], [0.46, 0.04]], Array.from({ length: 33 }, (_, i): Point => [-1 + i / 16, -0.84 + Math.sin(i * 0.78) * 0.07])],
  chat: [[...arc(0.6, 0.45, 0.35, 0.35, 0, 90, 8), ...arc(-0.6, 0.45, 0.35, 0.35, 90, 180, 8), ...arc(-0.6, -0.15, 0.35, 0.35, 180, 270, 8), [-0.42, -0.5], [-0.55, -0.92], [-0.02, -0.5], ...arc(0.6, -0.15, 0.35, 0.35, 270, 360, 8), [0.95, 0.45]], arc(-0.42, 0.15, 0.09, 0.09, 0, 360, 14), arc(0, 0.15, 0.09, 0.09, 0, 360, 14), arc(0.42, 0.15, 0.09, 0.09, 0, 360, 14)],
  heart: [Array.from({ length: 61 }, (_, i): Point => { const t = i / 60 * Math.PI * 2; return [Math.sin(t) ** 3 * 0.98, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.08]; }), [[-0.76, 0.08], [-0.34, 0.08], [-0.18, 0.42], [0.06, -0.36], [0.22, 0.08], [0.76, 0.08]]],
  chart: [[[-0.9, 0.9], [-0.9, -0.8], [0.95, -0.8]], rounded(-0.62, -0.8, 0.32, 0.7, 0.05), rounded(-0.1, -0.8, 0.32, 1.1, 0.05), rounded(0.42, -0.8, 0.32, 1.5, 0.05)],
  star: [Array.from({ length: 11 }, (_, i) => polar(90 + i * 36, i % 2 ? 0.44 : 1))],
} satisfies Record<string, Line[]>;
export type Sign = keyof typeof SIGNS;
export const signOf = (name?: string): Sign => (name && Object.hasOwn(SIGNS, name.toLowerCase()) ? (name.toLowerCase() as Sign) : 'star');

/** Where a project floats when the desk opens: across (-1..1), up (-1..1), and how far away it is. */
export type Place = [number, number, number];
const WIDE: Place[] = [[-0.36, 0.45, 10], [0.13, 0.36, 22], [0.66, -0.06, 12.5], [-0.56, -0.33, 6.6], [0.43, 0.6, 34], [-0.06, -0.04, 28], [0.2, -0.52, 16.5]];
const TALL: Place[] = [[-0.32, 0.44, 9.8], [0.54, 0.3, 20], [-0.5, -0.1, 13.5], [0.4, -0.36, 7.4], [0.46, 0.6, 33], [0.12, 0.07, 27], [-0.44, -0.52, 18]];

/** Places for any number of projects. The first seven are set by hand; later ones take the emptiest spot left, further back. */
export function places(count: number, tall: boolean): Place[] {
  const out = (tall ? TALL : WIDE).slice(0, count);
  for (let i = out.length; i < count; i++) {
    let best: Place = [0, 0, 30], room = -1;
    for (let y = -0.56; y <= 0.62; y += 0.118) for (let x = -0.78; x <= 0.78; x += 0.12) {
      const near = Math.min(...out.map(p => Math.hypot(p[0] - x, p[1] - y) - 1.1 / p[2])); // near projects look bigger
      if (near > room) { room = near; best = [x, y, 19 + (i * 7) % 16]; }
    }
    out.push(best);
  }
  return out;
}
