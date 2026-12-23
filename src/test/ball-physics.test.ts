import { describe, it, expect } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { atRest, BALL_RADIUS as R, COLLIDERS, GRAVITY, ROOM, dragBall, floorAt, stepBall, type BallState } from '@/lib/ball-physics';
import { CABINET, DESK, deskLegHalf, EASEL, GLOBE, RECORDS } from '@/lib/furniture-shapes';

const down = new Vector3(0, -GRAVITY, 0);
const ball = (p: [number, number, number], v: [number, number, number] = [0, 0, 0]): BallState => ({ p: new Vector3(...p), v: new Vector3(...v), q: new Quaternion() });
/** Runs the simulation like the app does (4 sub-steps per 60 fps frame); returns per-step snapshots. */
function run(b: BallState, seconds: number, gravity = down) {
  const out: { y: number; vy: number; x: number; z: number; grounded: boolean }[] = []; const dt = 1 / 240;
  for (let i = 0; i < seconds / dt; i++) { const g = stepBall(b, dt, gravity); out.push({ y: b.p.y, vy: b.v.y, x: b.p.x, z: b.p.z, grounded: g }); }
  return out;
}

describe('ball physics', () => {
  it('falls, bounces lower each time, and comes to rest on the floor', () => {
    const b = ball([0, 2, 2.5]); const s = run(b, 6);
    const peaks: number[] = []; for (let i = 1; i < s.length - 1; i++) if (s[i - 1]!.vy > 0 && s[i]!.vy <= 0) peaks.push(s[i]!.y);
    expect(peaks.length).toBeGreaterThan(1);
    for (let i = 1; i < peaks.length; i++) expect(peaks[i]!).toBeLessThan(peaks[i - 1]!);
    expect(b.p.y).toBeCloseTo(floorAt(b.p.x, b.p.z) + R, 3);
    expect(atRest(b, true)).toBe(true);
  });
  it('rebounds off the back wall and never passes through it', () => {
    const b = ball([0, R, 2.6], [0, 0, -9]); const s = run(b, 2);
    expect(Math.min(...s.map(x => x.z))).toBeGreaterThanOrEqual(ROOM.minZ + R - 1e-6);
    expect(s.some(x => x.z > -2)).toBe(true);
    expect(s.findIndex(x => x.z < ROOM.minZ + R + 0.01)).toBeGreaterThan(-1);
  });
  it('stays inside the room when thrown hard at the open front edge', () => {
    const b = ball([3, R, 3], [14, 3, 14]); run(b, 3);
    expect(b.p.x).toBeLessThanOrEqual(ROOM.maxX - R + 1e-6); expect(b.p.z).toBeLessThanOrEqual(ROOM.maxZ - R + 1e-6);
  });
  it('bounces off furniture instead of going through it (bookshelf)', () => {
    const shelf = COLLIDERS.find(c => c.max.y === 2.6)!; const b = ball([3.2, R, 0], [0, 0, -8]); const s = run(b, 1.5);
    for (const x of s) expect(x.z > shelf.max.z + R - 0.02 || x.x < shelf.min.x || x.x > shelf.max.x).toBe(true);
  });
  it('rolls with friction and spins in the direction of travel', () => {
    const b = ball([0, R, 2.6], [3, 0, 0]); const q0 = b.q.clone(); run(b, 0.2);
    expect(b.q.angleTo(q0)).toBeGreaterThan(0.5); run(b, 8);
    expect(Math.hypot(b.v.x, b.v.z)).toBeLessThan(0.05);
  });
  it('rolls downhill when gravity is tilted (phone tilt)', () => {
    const b = ball([0, R, 2.6]); const tilted = new Vector3(GRAVITY * 0.5, -GRAVITY, 0); run(b, 0.6, tilted);
    expect(b.p.x).toBeGreaterThan(0.3);
  });
  it('cannot be dragged through furniture: it slides along the bookshelf instead', () => {
    const shelf = COLLIDERS.find(c => c.max.y === 2.6)!; const b = ball([3.2, 0.55, 0]);
    dragBall(b, new Vector3(3.2, 0.55, -3.3));
    expect(b.p.z).toBeGreaterThanOrEqual(shelf.max.z + R - 1e-3);
    for (let i = 0; i < 3; i++) dragBall(b, new Vector3(1.9, 0.55, -3.3)); // pointer keeps moving: once past the shelf it reaches the wall
    expect(b.p.x).toBeLessThan(shelf.min.x); expect(b.p.z).toBeCloseTo(ROOM.minZ + R, 3);
  });
  it('cannot be dragged through a desk leg or out of the room', () => {
    const legX = DESK.x - DESK.legX, legZ = DESK.z + DESK.legZ;
    const b = ball([legX, 0.55, -1.2]); dragBall(b, new Vector3(legX, 0.55, -2.2));
    expect(Math.hypot(b.p.x - legX, b.p.z - legZ)).toBeGreaterThanOrEqual(deskLegHalf(R) + R - 1e-3);
    dragBall(b, new Vector3(-9, 0.55, 9)); expect(b.p.x).toBeGreaterThanOrEqual(ROOM.minX + R - 1e-6); expect(b.p.z).toBeLessThanOrEqual(ROOM.maxZ - R + 1e-6);
  });
  it('bounces off a desk leg', () => {
    const legX = DESK.x + DESK.legX, legZ = DESK.z + DESK.legZ; const b = ball([legX, R, -0.6], [0, 0, -5]); const s = run(b, 1);
    const nearest = Math.min(...s.map(p => Math.hypot(p.x - legX, p.z - legZ)));
    expect(nearest).toBeGreaterThanOrEqual(deskLegHalf(R) + R - 0.02); expect(nearest).toBeLessThan(deskLegHalf(R) + R + 0.02);
    expect(b.v.z).toBeGreaterThan(0);
  });
  it('rolls right through under the desk, beneath the bars between its legs', () => {
    const z = DESK.z + 0.25; const b = ball([0.4, R, z], [-6, 0, 0]); const s = run(b, 1);
    expect(Math.min(...s.map(p => p.x))).toBeLessThan(DESK.x - DESK.width / 2);
    const under = s.filter(p => p.x > DESK.x - DESK.width / 2); // past the desk it may brush the plant
    expect(Math.max(...under.map(p => Math.abs(p.z - z)))).toBeLessThan(0.01);
  });
  it('hits the bar between the desk legs when thrown at its height', () => {
    const { y, half } = DESK.stretcher; const barX = DESK.x + DESK.legX; const b = ball([0.2, y, DESK.z - 0.3], [-6, 0, 0]); const s = run(b, 0.3, new Vector3());
    expect(Math.min(...s.map(p => p.x))).toBeGreaterThanOrEqual(barX + half + R - 0.03); expect(b.v.x).toBeGreaterThan(0);
  });
  it('lands on the desk top and stays there', () => {
    const b = ball([DESK.x, 2.2, DESK.z]); run(b, 5);
    expect(b.p.y).toBeCloseTo(DESK.height + R, 2);
  });
  it('bounces off the drawer housing and the bag hanging at the side', () => {
    const { housing, bag } = DESK; const y = housing.bottom + 0.05;
    const front = DESK.z + housing.maxZ; const a = ball([DESK.x + (housing.minX + housing.maxX) / 2, y, front + 0.5], [0, 0, -5]); const s = run(a, 0.3, new Vector3());
    expect(Math.min(...s.map(p => p.z))).toBeGreaterThanOrEqual(front + R - 0.03); expect(a.v.z).toBeGreaterThan(0);
    const side = DESK.x + bag.x + bag.halfX; const c = ball([side + 0.6, (bag.bottom + bag.top) / 2, DESK.z + bag.z], [-5, 0, 0]); const t = run(c, 0.3, new Vector3());
    expect(Math.min(...t.map(p => p.x))).toBeGreaterThanOrEqual(side + R - 0.03); expect(c.v.x).toBeGreaterThan(0);
  });
  it('bounces off the record console and the keepsake cabinet', () => {
    const front = RECORDS.z + RECORDS.depth / 2, a = ball([RECORDS.x, R, front + 0.9], [0, 0, -5]); expect(Math.min(...run(a, 0.5).map(p => p.z))).toBeGreaterThanOrEqual(front + R - 0.03);
    const face = CABINET.x + CABINET.depth / 2, b = ball([face + 1, R, CABINET.z], [-5, 0, 0]); expect(Math.min(...run(b, 0.5).map(p => p.x))).toBeGreaterThanOrEqual(face + R - 0.03);
  });
  it('is stopped by the globe table at its foot, not at the edge of its top', () => {
    const b = ball([GLOBE.x - 1.2, R, GLOBE.z], [4, 0, 0]); const nearest = GLOBE.x - Math.max(...run(b, 0.5).map(p => p.x));
    expect(nearest).toBeLessThan(GLOBE.topR + R - 0.02); expect(nearest).toBeGreaterThan(GLOBE.column + R - 0.03);
  });
  it('rolls between the legs of the easel, but not through its canvas', () => {
    const at = (x: number, y: number, z: number): [number, number, number] => [EASEL.x + x * Math.cos(EASEL.yaw) + z * Math.sin(EASEL.yaw), y, EASEL.z + z * Math.cos(EASEL.yaw) - x * Math.sin(EASEL.yaw)];
    const ahead = new Vector3(-Math.sin(EASEL.yaw), 0, -Math.cos(EASEL.yaw)).multiplyScalar(4); const depth = (p: { x: number; z: number }) => (p.x - EASEL.x) * Math.sin(EASEL.yaw) + (p.z - EASEL.z) * Math.cos(EASEL.yaw);
    const low = ball(at(-0.2, R, 0.7), ahead.toArray()); expect(Math.min(...run(low, 0.4).map(depth))).toBeLessThan(-0.1);
    const high = ball(at(0, 1.4, 0.7), ahead.toArray()); expect(Math.min(...run(high, 0.3, new Vector3()).map(depth))).toBeGreaterThan(R);
  });
});
