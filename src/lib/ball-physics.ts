// A small, dependency-free physics step for one ball in the room: gravity (which can be tilted),
// bouncing with energy loss, wall and furniture collisions, rolling friction and rolling spin.
import { Euler, Quaternion, Vector3 } from 'three';
import { CABINET, CHAIR, DESK, deskLegHalf, EASEL, GLOBE, LOUNGE, POTS, RECORDS, SHELF } from './furniture-shapes';

export const BALL_RADIUS = 0.17;
export const GRAVITY = 9.81;
const RESTITUTION_FLOOR = 0.55, RESTITUTION_WALL = 0.62, RESTITUTION_OBJECT = 0.45;
const ROLLING_FRICTION = 0.85; // per second, while touching the floor

/** Something solid: a box, turned by `yaw` about its middle, or an upright cylinder as wide as the box if `round`. */
export interface Solid { min: Vector3; max: Vector3; yaw?: number; round?: boolean; /** How fast it is moving, if it can. */ v?: Vector3 }
const box = (cx: number, cz: number, hx: number, hz: number, top: number, bottom = 0): Solid => ({ min: new Vector3(cx - hx, bottom, cz - hz), max: new Vector3(cx + hx, top, cz + hz) });

/** The desk's legs, the bars between them, its top and rails, the drawer's housing and the bag. */
function deskColliders(): Solid[] {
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

const drum = (cx: number, cz: number, r: number, top: number, bottom = 0): Solid => ({ ...box(cx, cz, r, r, top, bottom), round: true });
/** A point given in a piece's own directions, turned by its yaw into room directions. */
export const turned = (x: number, z: number, yaw: number) => ({ x: x * Math.cos(yaw) + z * Math.sin(yaw), z: z * Math.cos(yaw) - x * Math.sin(yaw) });

/** The desk chair's solid parts. They move with it: see `placeChair`. */
export const chairSolids: Solid[] = CHAIR.parts.map(p => ({ ...drum(0, 0, p.r, p.top, p.bottom), v: new Vector3() }));
/** Set whenever the chair moves, so a ball lying still wakes up and can be pushed. */
export const nudge = { ball: false };
export function placeChair(x: number, z: number, yaw: number, vx = 0, vz = 0) {
  CHAIR.parts.forEach((part, i) => {
    const s = chairSolids[i]!; const o = turned(part.dx, part.dz, yaw);
    s.min.x = x + o.x - part.r; s.max.x = x + o.x + part.r; s.min.z = z + o.z - part.r; s.max.z = z + o.z + part.r; s.v?.set(vx, 0, vz);
  });
}
placeChair(CHAIR.x, CHAIR.z, CHAIR.yaw);

/** The armchair (body, then its tall back) and its footstool. */
function loungeColliders(): Solid[] {
  const { x, z, yaw, height, body, stool } = LOUNGE; const at = (dz: number) => { const o = turned(0, dz, yaw); return [x + o.x, z + o.z] as const; };
  const [bx, bz] = at(body.z), [kx, kz] = at(body.z - body.halfZ + 0.14), [sx, sz] = at(stool.z);
  return [{ ...box(bx, bz, body.halfX, body.halfZ, 0.86), yaw }, { ...box(kx, kz, 0.42, 0.14, height, 0.86), yaw }, drum(sx, sz, stool.r, stool.height)];
}

/** The globe's table (foot, column, round top) and the globe on it. */
function globeColliders(): Solid[] {
  const { x, z, top, topR, thick, foot, column, centre, ring } = GLOBE;
  return [drum(x, z, foot.r, foot.height), drum(x, z, column, top - thick, foot.height), drum(x, z, topR, top, top - thick), drum(x, z, ring, centre + ring, top)];
}

/** The easel's three legs (the back one slopes, so it is stacked from short pieces), its bar, tray, palette and canvas. */
function easelColliders(): Solid[] {
  const { x, z, yaw, legs, back, bar, tray, canvas, palette } = EASEL; const at = (dx: number, dz: number) => { const o = turned(dx, dz, yaw); return [x + o.x, z + o.z] as const; };
  const plank = (dx: number, dz: number, hx: number, hz: number, top: number, bottom: number): Solid => ({ ...box(...at(dx, dz), hx, hz, top, bottom), yaw });
  const slope = (y: number) => back.z + (back.topZ - back.z) * (y / back.topY);
  return [
    ...[-1, 1].map(s => drum(...at(s * (legs.x - 0.02), legs.z - 0.01), 0.032, tray.y)),
    ...[0, 0.5, 1, 1.5].map(y => drum(...at(0, slope(y + 0.25)), 0.04, y + 0.5, y)),
    plank(0, 0.02, legs.x - 0.06, 0.02, bar + 0.03, bar - 0.03), plank(0, tray.z, tray.width / 2, tray.depth / 2, tray.y + 0.03, tray.y - 0.03),
    plank(palette.x, palette.z, 0.18, 0.02, palette.y + 0.13, palette.y - 0.13), plank(0, -0.01, canvas.width / 2, 0.07, tray.y + canvas.height + 0.08, tray.y + 0.03),
  ];
}

/** Everything standing still in the room (room units). */
export const FIXTURES: Solid[] = [
  ...deskColliders(),
  box(SHELF.x, SHELF.z, SHELF.width / 2 + SHELF.cornice, SHELF.depth / 2 + SHELF.cornice, SHELF.height), // bookcase
  ...loungeColliders(),
  box(RECORDS.x, RECORDS.z, RECORDS.width / 2, RECORDS.depth / 2, RECORDS.height), // record console: too low to roll under
  box(RECORDS.x, RECORDS.z, RECORDS.player.width / 2, RECORDS.player.depth / 2, RECORDS.height + RECORDS.player.height, RECORDS.height),
  ...globeColliders(),
  ...Object.values(POTS).map(p => drum(p.x, p.z, p.r, p.height)), // plant pots
  ...easelColliders(),
  box(CABINET.x, CABINET.z, CABINET.depth / 2 + 0.01, CABINET.width / 2 + 0.02, CABINET.height), // keepsake cabinet
];
/** Solid things the ball bounces off. */
export const COLLIDERS: Solid[] = [...FIXTURES, ...chairSolids];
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

const limit = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/**
 * How far `p` is from a solid's surface (negative inside it), with the shortest way out in `out`.
 * `flat` looks at the floor plan only, for things that can't go over the top.
 */
export function separation(s: Solid, p: Vector3, out: Vector3, flat = false): number {
  const { min, max } = s; const hx = (max.x - min.x) / 2, hz = (max.z - min.z) / 2; const yaw = s.yaw ?? 0, cos = Math.cos(yaw), sin = Math.sin(yaw);
  const wx = p.x - min.x - hx, wz = p.z - min.z - hz; const x = wx * cos - wz * sin, z = wx * sin + wz * cos; // in the solid's own directions
  const y = flat ? limit(p.y, min.y, max.y) : p.y; const r = Math.hypot(x, z), ux = r > 1e-6 ? x / r : 1, uz = r > 1e-6 ? z / r : 0;
  const reach = Math.min(r, hx); let ox = s.round ? x - ux * reach : x - limit(x, -hx, hx), oz = s.round ? z - uz * reach : z - limit(z, -hz, hz), oy = y - limit(y, min.y, max.y);
  let distance = Math.hypot(ox, oy, oz);
  if (distance > 1e-5) { ox /= distance; oy /= distance; oz /= distance; }
  else { // the centre is inside: leave by the nearest face
    const faces: [number, number, number, number][] = s.round ? [[hx - r, ux, 0, uz]] : [[hx - Math.abs(x), x < 0 ? -1 : 1, 0, 0], [hz - Math.abs(z), 0, 0, z < 0 ? -1 : 1]];
    if (!flat) faces.push([max.y - y, 0, 1, 0]);
    const nearest = faces.reduce((m, f) => (f[0] < m[0] ? f : m)); distance = -nearest[0]; [, ox, oy, oz] = nearest;
  }
  out.set(ox * cos + oz * sin, oy, oz * cos - ox * sin);
  return distance;
}

export interface BallState { p: Vector3; v: Vector3; q: Quaternion }
const d = new Vector3(), axis = new Vector3(), dq = new Quaternion();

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
    const gap = separation(bx, p, d); if (gap >= R) continue;
    p.addScaledVector(d, R - gap);
    const vn = v.dot(d) - (bx.v ? bx.v.dot(d) : 0); // how fast they are closing in on each other
    if (vn < 0) { v.addScaledVector(d, -(1 + RESTITUTION_OBJECT) * vn); v.multiplyScalar(0.94); }
    if (d.y > 0.7) grounded = true;
  }
  p.x = limit(p.x, ROOM.minX + R, ROOM.maxX - R); p.z = limit(p.z, ROOM.minZ + R, ROOM.maxZ - R); // even if the chair squeezed it against a wall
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
  d.copy(target).sub(p); const steps = Math.max(1, Math.ceil(d.length() / (R * 0.35))); d.divideScalar(steps); // at least one, so a ball standing still is pushed clear too
  for (let i = 0; i < steps; i++) {
    p.add(d);
    p.x = Math.min(ROOM.maxX - R, Math.max(ROOM.minX + R, p.x)); p.z = Math.min(ROOM.maxZ - R, Math.max(ROOM.minZ + R, p.z));
    p.y = Math.max(floorAt(p.x, p.z) + R, p.y);
    for (const bx of colliders) {
      if (p.y + R <= bx.min.y || p.y - R >= bx.max.y) continue; // it passes above or below
      const gap = separation(bx, p, axis, true); if (gap < R) p.addScaledVector(axis, R - gap);
    }
  }
}

/** True when the ball has effectively stopped and can be left unsimulated. */
export const atRest = (b: BallState, grounded: boolean) => grounded && b.v.lengthSq() < 0.0009;
