// The desk chair on its castors: pulled along by the pointer, swivelling as it goes, coasting to a
// stop when let go, and sliding around the furniture. No rendering here; see furniture/DeskChair.tsx.
import { Vector3 } from 'three';
import { FIXTURES, floorAt, nudge, placeChair, ROOM, separation, turned } from './ball-physics';
import { CHAIR } from './furniture-shapes';

export interface ChairState {
  /** Middle of the base on the floor. */
  p: Vector3; v: Vector3;
  /** Which way the seat and the star base face, and how fast the seat is spinning. */
  seat: number; base: number; spin: number;
  /** Each castor's direction (measured from the base) and how far its wheels have rolled, in radians. */
  castors: { heading: number; roll: number }[];
}
export const newChair = (): ChairState => ({
  p: new Vector3(CHAIR.x, 0, CHAIR.z), v: new Vector3(), seat: CHAIR.yaw, base: Math.PI / 5, spin: 0,
  castors: Array.from({ length: CHAIR.castors.count }, (_, i) => ({ heading: 0.6 + i * 2.1, roll: i })),
});

const MAX_SPEED = 5, limit = (v: number, m: number) => Math.min(m, Math.max(-m, v));
const point = new Vector3(), out = new Vector3(), hit = new Vector3();

/** Pushes the chair out of walls and furniture, and says if it had to. The direction it was pushed in is left in `hit`. */
function keepClear(c: ChairState) {
  let touched = false;
  for (const part of CHAIR.parts) {
    const o = turned(part.dx, part.dz, c.seat);
    const x = Math.min(ROOM.maxX - part.r - o.x, Math.max(ROOM.minX + part.r - o.x, c.p.x)), z = Math.min(ROOM.maxZ - part.r - o.z, Math.max(ROOM.minZ + part.r - o.z, c.p.z));
    if (Math.abs(x - c.p.x) + Math.abs(z - c.p.z) > 1e-4) { touched = true; hit.x += Math.sign(x - c.p.x); hit.z += Math.sign(z - c.p.z); } c.p.x = x; c.p.z = z;
    for (const s of FIXTURES) {
      if (part.bottom >= s.max.y || part.top <= s.min.y) continue; // this part passes over or under it
      const gap = separation(s, point.set(c.p.x + o.x, part.bottom, c.p.z + o.z), out, true);
      if (gap < part.r - 1e-4) { touched = true; c.p.x += out.x * (part.r - gap); c.p.z += out.z * (part.r - gap); hit.add(out); }
    }
  }
  return touched;
}

const shortest = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Rolls the chair across the floor in short hops, so it can't jump through anything. */
function roll(c: ChairState, dx: number, dz: number) {
  const x0 = c.p.x, z0 = c.p.z; const hops = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05)); hit.set(0, 0, 0);
  for (let i = 0; i < hops; i++) { c.p.x += dx / hops; c.p.z += dz / hops; for (let n = 0; n < 12 && keepClear(c); n++); } // in a corner, one push can undo another
  const mx = c.p.x - x0, mz = c.p.z - z0, moved = Math.hypot(mx, mz);
  if (moved > 1e-5) { // castors swing round to trail behind the way the chair is going
    const way = Math.atan2(mx, mz) - c.base, k = 1 - Math.exp(-moved * 13);
    for (const w of c.castors) { const off = shortest(way - w.heading); w.heading += off * k; w.roll += (moved * Math.cos(off)) / CHAIR.castors.wheel; }
    nudge.ball = true;
  }
}
const place = (c: ChairState) => placeChair(c.p.x, c.p.z, c.seat, c.v.x, c.v.z);

/** Pulls the point where the chair was grabbed (`grab`, in the seat's own directions) towards `target`. */
export function pullChair(c: ChairState, grab: { x: number; z: number }, target: { x: number; z: number }, dt: number) {
  const a = 1 - Math.exp(-15 * dt); let o = turned(grab.x, grab.z, c.seat);
  const wx = (target.x - c.p.x - o.x) * a, wz = (target.z - c.p.z - o.z) * a;
  const swivel = limit(((o.z * wx - o.x * wz) / (o.x * o.x + o.z * o.z + 0.09)) * 0.75, 0.3); // off-centre pulls turn the seat
  c.seat += swivel; c.base += swivel * 0.12; o = turned(grab.x, grab.z, c.seat);
  const x0 = c.p.x, z0 = c.p.z, most = MAX_SPEED * 2 * dt; const dx = (target.x - c.p.x - o.x) * a, dz = (target.z - c.p.z - o.z) * a, far = Math.hypot(dx, dz), k = far > most ? most / far : 1;
  roll(c, dx * k, dz * k);
  if (dt > 0) { // remembered for when it is let go
    const s = 1 - Math.exp(-12 * dt); c.v.x += ((c.p.x - x0) / dt - c.v.x) * s; c.v.z += ((c.p.z - z0) / dt - c.v.z) * s; c.v.clampLength(0, MAX_SPEED); c.spin += (limit(swivel / dt, 7) - c.spin) * s;
  }
  place(c);
}

/** Lets the chair coast for `dt` seconds under `gravity` (sideways only while the room is tipped). Returns false once it is still. */
export function coastChair(c: ChairState, dt: number, gravity: Vector3): boolean {
  const slope = Math.hypot(gravity.x, gravity.z);
  if (c.v.length() < 0.02 && Math.abs(c.spin) < 0.03 && slope < 0.45) { if (c.v.lengthSq() || c.spin) { c.v.set(0, 0, 0); c.spin = 0; place(c); } return false; }
  c.v.x += gravity.x * 0.55 * dt; c.v.z += gravity.z * 0.55 * dt;
  const speed = c.v.length(); if (speed > 0) c.v.multiplyScalar(Math.max(0, speed - (0.25 + speed * 1.5) * dt) / speed);
  c.spin *= Math.exp(-2.4 * dt); c.seat += c.spin * dt; c.base += c.spin * dt * 0.12;
  roll(c, c.v.x * dt, c.v.z * dt);
  if (hit.lengthSq() > 0) { hit.normalize(); const into = c.v.dot(hit); if (into < 0) c.v.addScaledVector(hit, -1.3 * into); }
  place(c);
  return true;
}

/** The floor height under the chair: it climbs onto the rug with its highest castor. */
export function chairFloor(c: ChairState) {
  let y = 0;
  for (let i = 0; i < CHAIR.castors.count; i++) { const o = turned(0, CHAIR.castors.reach, c.base + (i / CHAIR.castors.count) * Math.PI * 2); y = Math.max(y, floorAt(c.p.x + o.x, c.p.z + o.z)); }
  return y;
}
