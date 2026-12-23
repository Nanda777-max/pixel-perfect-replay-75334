// A small, dependency-free physics step for one ball in the room: gravity (which can be tilted),
// bouncing with energy loss, wall and furniture collisions, rolling friction and rolling spin.
import { Euler, Quaternion, Vector3 } from 'three';
import { DESK, deskLegHalf } from './furniture-shapes';

export const BALL_RADIUS = 0.17;
export const GRAVITY = 9.81;
const RESTITUTION_FLOOR = 0.55, RESTITUTION_WALL = 0.62, RESTITUTION_OBJECT = 0.45;
const ROLLING_FRICTION = 0.85; // per second, while touching the floor

export interface Box { min: Vector3; max: Vector3 }
const box = (cx: number, cz: number, hx: number, hz: number, top: number, bottom = 0): Box => ({ min: new Vector3(cx - hx, bottom, cz - hz), max: new Vector3(cx + hx, top, cz + hz) });

/** The desk's legs, the bars between them, its top and rails, the drawer's housing and the bag. */
function deskColliders(): Box[] {
  const { x, z, width, depth, height, rail, legX, legZ, stretcher, housing, bag } = DESK;
  const half = deskLegHalf(BALL_RADIUS); // the legs taper: use their thickness where a rolling ball touches them
  const bar = (cx: number, cz: number, hx: number, hz: number) => box(cx, cz, hx, hz, stretcher.y + stretcher.height / 2, stretcher.y - stretcher.height / 2);
  return [
    ...[-legX, legX].flatMap(lx => [-legZ, legZ].map(lz => box(x + lx, z + lz, half, half, height))),
    ...[-legX, legX].map(lx => bar(x + lx, z, stretcher.half, legZ)), bar(x, z, legX, stretcher.half),
    box(x, z, width / 2, depth / 2, height, rail),
    box(x + (housing.minX + housing.maxX) / 2, z + (housing.minZ + housing.maxZ) / 2, (housing.maxX - housing.minX) / 2, (housing.maxZ - housing.minZ) / 2, rail, housing.bottom),
    box(x + bag.x, z + bag.z, bag.halfX, bag.halfZ, bag.top, bag.bottom),
  ];
}

/** Solid things the ball bounces off: approximate boxes around the furniture (room units). */
export const COLLIDERS: Box[] = [
  ...deskColliders(),
  box(-1.55, -0.9, 0.45, 0.45, 1.4),       // desk chair
  box(3.2, -2.5, 0.6, 0.38, 2.6),          // bookshelf
  box(1.7, 1.35, 0.72, 0.78, 1.0),         // lounge chair
  box(3.15, 0.45, 0.56, 0.24, 0.84),       // side table and turntable
  box(2.5, 2.3, 0.33, 0.33, 0.95),         // globe table
  box(-3.65, -2.5, 0.27, 0.27, 1.4), box(3.6, 2.6, 0.27, 0.27, 1.45), box(-3.8, 2.85, 0.28, 0.28, 1.2), // plants
  box(-3.45, 0.55, 0.42, 0.3, 2),          // easel
  box(-3.98, -1.35, 0.24, 0.32, 0.78),     // memory cabinet
];
/** Inner faces of the walls; the open front edges of the room act as invisible walls. */
export const ROOM = { minX: -4.22, maxX: 4.2, minZ: -3.42, maxZ: 3.4, top: 3.7 };
const RUG = { minX: -1.75, maxX: 1.75, minZ: -0.52, maxZ: 1.92, h: 0.058 };
export const floorAt = (x: number, z: number) => (x > RUG.minX && x < RUG.maxX && z > RUG.minZ && z < RUG.maxZ ? RUG.h : 0);
export const SPAWN = new Vector3(0.35, RUG.h + BALL_RADIUS, 0.95);

const eul = new Euler(), rot = new Quaternion(), inv = new Quaternion();

/**
 * Gravity felt inside a room tipped by tiltX/tiltZ radians: world "down" seen from the room's own
 * frame, so the ball rolls toward whichever side of the floor has come down. Pure rotation, so the
 * strength stays exactly `gravity`.
 */
export function roomGravity(gravity: number, tiltX: number, tiltZ: number, out = new Vector3()) {
  eul.set(tiltX, 0, tiltZ);
  rot.setFromEuler(eul);
  inv.copy(rot).invert();
  return out.set(0, -gravity, 0).applyQuaternion(inv);
}

export interface BallState { p: Vector3; v: Vector3; q: Quaternion }
const c = new Vector3(), d = new Vector3(), axis = new Vector3(), dq = new Quaternion();

/** Advances the ball by dt seconds under `gravity`. Returns true if it is touching the floor or a surface below it. */
export function stepBall(b: BallState, dt: number, gravity: Vector3, colliders = COLLIDERS): boolean {
  const R = BALL_RADIUS; const { p, v } = b;
  v.addScaledVector(gravity, dt); p.addScaledVector(v, dt);
  let grounded = false;
  const floor = floorAt(p.x, p.z) + R;
  if (p.y <= floor + 1e-4) { p.y = floor; if (v.y < 0) { v.y = -v.y * RESTITUTION_FLOOR; if (v.y < 0.45) v.y = 0; } grounded = true; }
  const wall = (ax: 'x' | 'z', lo: number, hi: number) => {
    if (p[ax] < lo + R) { p[ax] = lo + R; if (v[ax] < 0) v[ax] *= -RESTITUTION_WALL; }
    if (p[ax] > hi - R) { p[ax] = hi - R; if (v[ax] > 0) v[ax] *= -RESTITUTION_WALL; }
  };
  wall('x', ROOM.minX, ROOM.maxX); wall('z', ROOM.minZ, ROOM.maxZ);
  if (p.y > ROOM.top - R) { p.y = ROOM.top - R; if (v.y > 0) v.y *= -0.5; }
  for (const bx of colliders) {
    c.copy(p).clamp(bx.min, bx.max); d.copy(p).sub(c); const dist = d.length();
    if (dist >= R) continue;
    if (dist < 1e-5) { // centre ended up inside: push out through the nearest face
      const faces = [[p.x - bx.min.x, -1, 'x'], [bx.max.x - p.x, 1, 'x'], [p.z - bx.min.z, -1, 'z'], [bx.max.z - p.z, 1, 'z'], [bx.max.y - p.y, 1, 'y']] as const;
      const [, dir, ax] = faces.reduce((m, f) => (f[0] < m[0] ? f : m));
      d.set(0, 0, 0); d[ax] = dir; p[ax] = dir < 0 ? bx.min[ax] - R : bx.max[ax] + R;
    } else { d.divideScalar(dist); p.addScaledVector(d, R - dist); }
    const vn = v.dot(d);
    if (vn < 0) { v.addScaledVector(d, -(1 + RESTITUTION_OBJECT) * vn); v.multiplyScalar(0.94); }
    if (d.y > 0.7) grounded = true;
  }
  if (grounded) { const k = Math.exp(-ROLLING_FRICTION * dt); v.x *= k; v.z *= k; }
  const sp = Math.hypot(v.x, v.z); // roll: spin about the axis perpendicular to travel
  if (sp > 1e-4) { axis.set(v.z, 0, -v.x).normalize(); dq.setFromAxisAngle(axis, (sp * dt) / R); b.q.premultiply(dq); }
  return grounded;
}

/**
 * Moves a held ball toward `target` (where the pointer is) without letting it pass through walls or
 * furniture: it travels in short hops and is pushed back out sideways after each one, so it slides
 * along whatever it meets instead of tunnelling through it.
 */
export function dragBall(b: BallState, target: Vector3, colliders = COLLIDERS) {
  const R = BALL_RADIUS; const { p } = b;
  d.copy(target).sub(p); const len = d.length(); if (len < 1e-6) return;
  const steps = Math.ceil(len / (R * 0.35)); d.divideScalar(steps);
  for (let i = 0; i < steps; i++) {
    p.add(d);
    p.x = Math.min(ROOM.maxX - R, Math.max(ROOM.minX + R, p.x)); p.z = Math.min(ROOM.maxZ - R, Math.max(ROOM.minZ + R, p.z));
    p.y = Math.max(floorAt(p.x, p.z) + R, p.y);
    for (const bx of colliders) {
      c.copy(p).clamp(bx.min, bx.max); axis.copy(p).sub(c); axis.y = 0; const dist = axis.length();
      if (p.y + R <= bx.min.y || p.y - R >= bx.max.y || dist >= R) continue; // above, below or clear of it
      if (dist < 1e-5) { // centre got inside: leave by the nearest side face
        const faces = [[p.x - bx.min.x, -1, 'x'], [bx.max.x - p.x, 1, 'x'], [p.z - bx.min.z, -1, 'z'], [bx.max.z - p.z, 1, 'z']] as const;
        const [, dir, ax] = faces.reduce((m, f) => (f[0] < m[0] ? f : m)); p[ax] = dir < 0 ? bx.min[ax] - R : bx.max[ax] + R;
      } else p.addScaledVector(axis.divideScalar(dist), R - dist);
    }
  }
}

/** True when the ball has effectively stopped and can be left unsimulated. */
export const atRest = (b: BallState, grounded: boolean) => grounded && b.v.lengthSq() < 0.0009;
