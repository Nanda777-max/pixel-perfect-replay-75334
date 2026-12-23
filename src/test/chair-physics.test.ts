import { afterEach, describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { BALL_RADIUS, chairSolids, COLLIDERS, dragBall, FIXTURES, GRAVITY, nudge, placeChair, ROOM, roomGravity, separation, SPAWN, stepBall, turned } from '@/lib/ball-physics';
import { type ChairState, chairFloor, coastChair, newChair, pullChair } from '@/lib/chair-physics';
import { CHAIR, SHELF } from '@/lib/furniture-shapes';

const LEVEL = new Vector3(0, -GRAVITY, 0), DT = 1 / 60, MIDDLE = { x: 0, z: 0 };
const newBall = () => ({ p: SPAWN.clone(), v: new Vector3(), q: new Quaternion() });
const pull = (c: ChairState, x: number, z: number, seconds = 3, grab = MIDDLE) => { for (let i = 0; i < seconds * 60; i++) pullChair(c, grab, { x, z }, DT); };
/** The deepest any part of the chair is into a wall or a piece of furniture. */
const overlap = (c: ChairState) => {
  let worst = 0; const out = new Vector3();
  for (const part of CHAIR.parts) {
    const o = turned(part.dx, part.dz, c.seat), x = c.p.x + o.x, z = c.p.z + o.z;
    worst = Math.max(worst, ROOM.minX + part.r - x, x - ROOM.maxX + part.r, ROOM.minZ + part.r - z, z - ROOM.maxZ + part.r);
    for (const s of FIXTURES) if (part.bottom < s.max.y && part.top > s.min.y) worst = Math.max(worst, part.r - separation(s, new Vector3(x, part.bottom, z), out, true));
  }
  return worst;
};
afterEach(() => { placeChair(CHAIR.x, CHAIR.z, CHAIR.yaw); nudge.ball = false; });

describe('the desk chair on its castors', () => {
  it('starts clear of everything', () => { expect(overlap(newChair())).toBeLessThan(1e-6); });

  it('follows the pointer, rolling its wheels and trailing its castors', () => {
    const c = newChair(), rolled = c.castors.map(w => w.roll); pull(c, -0.4, 0.4);
    expect(c.p.x).toBeCloseTo(-0.4, 1); expect(c.p.z).toBeCloseTo(0.4, 1);
    c.castors.forEach((w, i) => { expect(w.roll).toBeGreaterThan(rolled[i]! + 5); const d = turned(0, 1, c.base + w.heading); expect(d.x).toBeGreaterThan(0.4); expect(d.z).toBeGreaterThan(0.4); });
  });

  it('swivels when it is pulled by one side', () => {
    const c = newChair(), before = c.seat; pull(c, 0.4, 0.4, 1, { x: 0.4, z: 0 }); expect(Math.abs(c.seat - before)).toBeGreaterThan(0.2);
  });

  it('never ends up inside a wall or the furniture, however it is dragged', () => {
    const c = newChair(); let s = 9; const random = () => (s = (s * 16807) % 2147483647) / 2147483647; let worst = 0;
    for (let i = 0; i < 90; i++) { const x = random() * 11 - 5.5, z = random() * 9 - 4.5, grab = { x: random() * 0.8 - 0.4, z: random() * 0.8 - 0.4 }; for (let k = 0; k < 40; k++) { pullChair(c, grab, { x, z }, DT); worst = Math.max(worst, overlap(c)); } }
    expect(worst).toBeLessThan(0.03); expect(Number.isFinite(c.seat + c.p.x + c.p.z)).toBe(true);
  });

  it('is stopped by the bookcase and tucks in under the desk', () => {
    const c = newChair(); pull(c, SHELF.x, 0.2); pull(c, SHELF.x, -3); expect(c.p.z).toBeGreaterThan(SHELF.z + SHELF.depth / 2 + 0.4);
    const d = newChair(); pull(d, -1.55, -2.4); expect(d.p.z).toBeLessThan(CHAIR.z - 0.2); expect(overlap(d)).toBeLessThan(0.02);
  });

  it('coasts after a push, then stands still', () => {
    const c = newChair(); pull(c, -0.4, 0.4); const x = c.p.x; c.v.set(1.5, 0, 0); placeChair(c.p.x, c.p.z, c.seat);
    let i = 0; while (coastChair(c, DT, LEVEL) && i++ < 1200); expect(c.p.x).toBeGreaterThan(x + 0.3); expect(i).toBeLessThan(600); expect(c.v.length()).toBe(0); expect(overlap(c)).toBeLessThan(0.03);
  });

  it('stays put in a level room and rolls downhill in a tipped one', () => {
    const c = newChair(), x = c.p.x; for (let i = 0; i < 120; i++) coastChair(c, DT, LEVEL); expect(c.p.x).toBe(x);
    const downhill = roomGravity(GRAVITY, 0, -0.2, new Vector3()); for (let i = 0; i < 60; i++) coastChair(c, DT, downhill); expect(Math.sign(c.p.x - x)).toBe(Math.sign(downhill.x));
  });

  it('climbs onto the rug', () => { const c = newChair(); expect(chairFloor(c)).toBe(0); pull(c, 0, 0.7); expect(chairFloor(c)).toBeGreaterThan(0.05); });
});

describe('the ball and the desk chair', () => {
  const inside = (p: Vector3) => Math.min(...COLLIDERS.map(s => separation(s, p, new Vector3()))) - BALL_RADIUS;
  it('takes its collision shape with it', () => {
    const at = (x: number, z: number) => Math.min(...chairSolids.map(s => separation(s, new Vector3(x, BALL_RADIUS, z), new Vector3())));
    expect(at(CHAIR.x, CHAIR.z)).toBeLessThan(0); const c = newChair(); pull(c, 0, 0.7); expect(at(CHAIR.x, CHAIR.z)).toBeGreaterThan(0.5); expect(at(c.p.x, c.p.z)).toBeLessThan(0);
  });

  it('is woken and pushed along by the chair, and never trapped inside it', () => {
    const c = newChair(), ball = newBall(); for (let i = 0; i < 240; i++) stepBall(ball, DT, LEVEL); nudge.ball = false; const start = ball.p.clone(); let worst = 0;
    pull(c, -0.9, start.z, 1.5); for (let i = 0; i < 180; i++) { pullChair(c, MIDDLE, { x: 2.5, z: start.z }, DT); for (let k = 0; k < 4; k++) stepBall(ball, DT / 4, LEVEL); worst = Math.min(worst, inside(ball.p)); }
    expect(nudge.ball).toBe(true); expect(ball.p.distanceTo(start)).toBeGreaterThan(0.3); expect(worst).toBeGreaterThan(-0.08);
  });

  it('is moved clear even when nothing else is simulated (reduced motion)', () => {
    const ball = newBall(); placeChair(ball.p.x - 0.2, ball.p.z + 0.1, 0); expect(inside(ball.p)).toBeLessThan(-0.1); dragBall(ball, ball.p.clone()); expect(inside(ball.p)).toBeGreaterThan(-0.01);
  });

  it('stays in the room when the chair squeezes it against the wall', () => {
    const c = newChair(), ball = newBall(); ball.p.set(ROOM.minX + BALL_RADIUS, BALL_RADIUS, -0.55);
    for (let i = 0; i < 240; i++) { pullChair(c, MIDDLE, { x: -6, z: -0.55 }, DT); for (let k = 0; k < 4; k++) stepBall(ball, DT / 4, LEVEL); expect(ball.p.x).toBeGreaterThanOrEqual(ROOM.minX + BALL_RADIUS - 1e-6); expect(ball.p.y).toBeGreaterThan(0); }
  });
});
