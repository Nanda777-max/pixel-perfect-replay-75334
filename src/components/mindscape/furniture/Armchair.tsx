// The reading corner, built in code: a wingback armchair in ochre wool with a buttoned back, piped
// seams and turned walnut legs, a knitted throw over one arm, and a round footstool.
import { useMemo } from 'react';
import { BoxGeometry, type BufferGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LOUNGE } from '@/lib/furniture-shapes';
import { Assembled, cord, cushion, disc, Kit, PALETTE, reshape, rim, type Vec } from './kit';
import { seeded } from './textures';

const { body, stool, height: H } = LOUNGE;
const OCHRE = '#b67518', OCHRE_DARK = '#935c13', PIPE = '#6b3a1c', CLAY = '#a8401f', INK = '#1d4a55', CREAM = '#eadbb8';

/** Stretches a part's cloth so the weave is the same size everywhere (`weave` repeats per unit). */
function woven(g: BufferGeometry, weave = 9) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)); const [a, b] = nx > ny && nx > nz ? [p.getZ(i), p.getY(i)] : ny > nz ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, a * weave, b * weave); }
  return g;
}
const padded = (w: number, h: number, d: number, radius: number, smooth = 3) => woven(new RoundedBoxGeometry(w, h, d, smooth, radius));

/** A turned leg standing on the floor, with a brass cup at its foot. */
function addLeg(kit: Kit, x: number, z: number, height: number) {
  const s = height / 0.2;
  kit.wood(new LatheGeometry([[0, 0.02], [0.017, 0.02], [0.021, 0.05], [0.031, 0.105], [0.026, 0.122], [0.034, 0.134], [0.034, 0.15], [0.026, 0.16], [0.036, 0.2], [0, 0.2]].map(([r, y]) => new Vector2(r, y! * s)), 18), { at: [x, 0, z], grain: 'y', tint: PALETTE.walnutDark });
  kit.add('metal', new LatheGeometry([[0, 0], [0.021, 0], [0.023, 0.006], [0.0215, 0.036], [0, 0.036]].map(([r, y]) => new Vector2(r, y)), 18), { at: [x, 0, z], tint: PALETTE.brass });
}

function buildArmchair() {
  const kit = new Kit(61); const { halfX: X, halfZ: Z } = body; const LEG = 0.19, ARM_Y = 0.8, ARM_R = 0.083, ARM_X = X - ARM_R, inner = (ARM_X - ARM_R) * 2 + 0.05;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addLeg(kit, sx * (X - 0.09), sz * (Z - 0.09), LEG + 0.02);

  // ── Body: the seat rail, the arms with rolled fronts, and piping round every edge ──
  kit.add('cloth', padded(X * 2 - 0.06, 0.24, Z * 2 - 0.06, 0.04), { at: [0, LEG + 0.12, 0], tint: OCHRE });
  kit.add('cloth', cord([[-X + 0.05, LEG + 0.012, Z - 0.026], [0, LEG + 0.012, Z - 0.022], [X - 0.05, LEG + 0.012, Z - 0.026]], 0.0095, { segments: 8, weave: 12 }), { tint: PIPE });
  const armLength = Z * 2 - 0.16, armZ = 0.05;
  for (const s of [-1, 1]) {
    const x = s * ARM_X;
    kit.add('cloth', padded(ARM_R * 1.55, ARM_Y - LEG - 0.02, armLength, 0.045), { at: [x, (ARM_Y + LEG) / 2, armZ], tint: OCHRE });
    const roll = new CylinderGeometry(ARM_R, ARM_R, armLength, 20, 1); const uv = roll.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * armLength * 9);
    kit.add('cloth', roll, { at: [x, ARM_Y, armZ], turn: [Math.PI / 2, 0, 0], tint: OCHRE });
    const front = armZ + armLength / 2; // the scroll at the front of the arm: a panel, piping and a button
    const scroll = Array.from({ length: 13 }, (_, i): Vec => { const a = -0.72 + (i / 12) * (Math.PI + 1.44); return [x + Math.cos(a) * ARM_R * 0.99, ARM_Y + Math.sin(a) * ARM_R * 0.99, front + 0.002]; });
    kit.add('cloth', cord([[x + ARM_R * 0.7, LEG + 0.05, front - 0.004], ...scroll, [x - ARM_R * 0.7, LEG + 0.05, front - 0.004]], 0.0095, { segments: 36, sides: 5, weave: 12 }), { tint: PIPE });
    kit.wood(new SphereGeometry(0.022, 14, 8).scale(1, 1, 0.5), { at: [x, ARM_Y, front + 0.004], tint: PALETTE.walnut });
  }

  // ── Back: a tall buttoned panel leaning away, with a wing curving forward on each side ──
  const BW = inner + 0.02, BH = H - 0.5, lean = -0.13; const at: Vec = [0, 0.52 + BH / 2 - 0.025, -Z + 0.155];
  const buttons = [-1, 0, 1].flatMap(i => [[i * 0.19, 0.24], [i * 0.19, -0.02]] as [number, number][]).concat([[-0.095, 0.11], [0.095, 0.11]]);
  const tuft = (x: number, y: number, z: number): Vec => {
    let dip = 0; if (z > 0) for (const [bx, by] of buttons) dip = Math.max(dip, Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / 0.0026)); // pulled in around each button
    return [x * (1 + 0.05 * (y / BH)), y + (y > 0 ? 0.045 * (1 - (x / (BW / 2)) ** 2) : 0), z - dip * 0.05]; // a crowned top edge
  };
  kit.add('cloth', woven(reshape(cushion(BW, BH, 0.22, { edge: 0.42, corner: 0.05, segments: [30, 34] }), tuft)), { at, turn: [lean, 0, 0], tint: OCHRE });
  kit.add('cloth', rim(BW, BH, 0.05, 0.0095, (x, y) => tuft(x, y, 0)), { at, turn: [lean, 0, 0], tint: PIPE });
  const tilt = (y: number, z: number): [number, number] => [at[1] + y * Math.cos(lean) - z * Math.sin(lean), at[2] + z * Math.cos(lean) + y * Math.sin(lean)];
  for (const [bx, by] of buttons) { const [y, z] = tilt(by + 0.045 * (by > 0 ? 1 - (bx / (BW / 2)) ** 2 : 0), 0.066); kit.add('cloth', new SphereGeometry(0.017, 9, 5).scale(1, 1, 0.55), { at: [bx * (1 + (0.05 * by) / BH), y, z], turn: [lean, 0, 0], tint: PIPE }); }
  for (const s of [-1, 1]) {
    // u runs down the wing, v from the back to its front edge, which sweeps in to meet the arm.
    const reach = (h: number) => 0.09 + 0.21 * Math.sin(Math.PI * Math.min(1, 0.16 + h * 0.86)) ** 0.8; const WH = BH - 0.15;
    const wing = (x: number, y: number, z: number): Vec => { const h = y / WH + 0.5, v = x / 0.3 + 0.5; return [s * (z - 0.02 + 0.07 * v * v), y + 0.03 * v * h, (v - 0.12) * reach(1 - h) * 1.05]; };
    const place = { at: [s * (BW / 2 + 0.012), at[1] + 0.07, at[2] - 0.004] as Vec, turn: [lean, 0, 0] as Vec };
    const panel = reshape(cushion(0.3, WH, 0.085, { edge: 0.5, corner: 0.04, segments: [8, 16] }), wing); if (s < 0) flip(panel); panel.computeVertexNormals(); { const p = panel.getAttribute('position'), uv = panel.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) * 9, p.getY(i) * 9); }
    kit.add('cloth', panel, { ...place, tint: OCHRE });
    kit.add('cloth', rim(0.3, WH, 0.04, 0.0095, wing), { ...place, tint: PIPE });
  }

  // ── Seat cushion, with a boxed edge between two lines of piping ──
  const SW = inner - 0.03, SD = Z * 2 - 0.22, seatY = 0.525, seatZ = 0.115;
  kit.add('cloth', woven(reshape(new BoxGeometry(SW, 0.15, SD, 14, 1, 14), (x, y, z) => { const e = Math.max(0, 1 - (2 * x / SW) ** 4) * Math.max(0, 1 - (2 * z / SD) ** 4); const c = 1 - 0.05 * (2 * z / SD) ** 6, d = 1 - 0.05 * (2 * x / SW) ** 6; return [x * c, y + (y > 0 ? 0.052 * Math.sqrt(e) : 0), z * d]; })), { at: [0, seatY, seatZ], tint: '#c2811f' });
  for (const y of [-0.066, 0.07]) kit.add('cloth', rim(SW, SD, 0.05, 0.0095), { at: [0, seatY + y, seatZ], turn: [-Math.PI / 2, 0, 0], tint: PIPE });

  // ── A clay-coloured cushion with a woven band, propped in the corner ──
  const PS = 0.36; const band = (x: number) => { const d = Math.abs(x); return d < 0.04 ? CREAM : d < 0.06 ? INK : d > 0.097 && d < 0.118 ? CREAM : CLAY; };
  const pillow: { at: Vec; turn: Vec } = { at: [-0.1, 0.79, 0.0], turn: [-0.34, 0.24, 0.1] };
  kit.add('cloth', cushion(PS, PS, 0.15, { edge: 0.1, corner: 0.09, segments: 18, weave: 4 }), { ...pillow, tint: band });
  kit.add('cloth', rim(PS, PS, 0.09, 0.007), { ...pillow, tint: CREAM });

  // ── The throw: hangs over the right arm, down both sides, with a fringe ──
  const random = seeded(67), x0 = ARM_X, r = ARM_R + 0.012, across = 0.42, z0 = armZ + 0.1;
  const drape = (t: number, fold: number): [number, number, number] => { // t: 0 at the outer hem, 1 at the inner one
    const outer = 0.4, top = Math.PI * r, innerDrop = 0.12, d = t * (outer + top + innerDrop);
    if (d < outer) return [x0 + r + fold * 0.014 * (1 - d / outer), ARM_Y - outer + d, 1];
    if (d < outer + top) { const a = (d - outer) / r; return [x0 + Math.cos(a) * r, ARM_Y + Math.sin(a) * r, 0]; }
    return [x0 - r - 0.004, ARM_Y - (d - outer - top), -1];
  };
  const throwCloth = new BoxGeometry(1, 1, 1, 16, 34, 1);
  reshape(throwCloth, (x, y, z) => { const t = y + 0.5, fold = Math.sin(x * 19 + 0.6) + 0.4 * Math.sin(x * 41); const [px, py, side] = drape(t, fold); const a = side > 0 ? 0 : side < 0 ? Math.PI : Math.atan2(py - ARM_Y, px - x0); const out = (z > 0 ? 0.013 : 0.001) + 0.003 * fold; return [px + Math.cos(a) * out, py + Math.sin(a) * out, z0 - x * (across - 0.03 * Math.sin(t * 5))]; });
  const tuv = throwCloth.getAttribute('uv'); for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) * 3.4, tuv.getY(i) * 6.4);
  const stripes = (px: number, py: number) => { const d = px < x0 - r * 0.5 ? 9 : py; return (d > 0.45 && d < 0.475) || (d > 0.6 && d < 0.625) ? CLAY : d > 0.5 && d < 0.575 ? CREAM : INK; };
  kit.add('cloth', throwCloth, { tint: stripes });
  for (let i = 0; i < 19; i++) { const z = z0 - (i / 18 - 0.5) * (across - 0.02), x = x0 + r + 0.012 + 0.012 * Math.sin(i * 1.05); kit.add('cloth', cord([[x, ARM_Y - 0.395, z], [x + 0.003, ARM_Y - 0.43, z], [x + random() * 0.008, ARM_Y - 0.465, z + (random() - 0.5) * 0.016]], 0.0052, { segments: 4, sides: 4, weave: 10 }), { tint: i % 3 ? CREAM : CLAY }); }

  // ── Footstool ──
  const sz = stool.z - body.z, SR = stool.r; // this kit is measured from the middle of the chair's body
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; addLeg(kit, Math.sin(a) * SR * 0.68, sz + Math.cos(a) * SR * 0.68, 0.16); }
  const drum = new LatheGeometry([[0, 0.15], [SR * 0.9, 0.15], [SR * 0.985, 0.165], [SR, 0.2], [SR, 0.29], [SR * 0.975, 0.316], [SR * 0.84, 0.352], [SR * 0.6, 0.373], [SR * 0.3, 0.374], [SR * 0.08, 0.36], [0, 0.352]].map(([x, y]) => new Vector2(x, y)), 40);
  const duv = drum.getAttribute('uv'), dp = drum.getAttribute('position'); for (let i = 0; i < duv.count; i++) { const topSide = i % 11 > 5; duv.setXY(i, topSide ? dp.getX(i) * 9 : duv.getX(i) * SR * 57, topSide ? dp.getZ(i) * 9 : dp.getY(i) * 9); }
  kit.add('cloth', drum, { at: [0, 0, sz], tint: (x, y, z) => (y > 0.2 && y < 0.29 && Math.hypot(x, z) > SR * 0.95 ? OCHRE_DARK : OCHRE) });
  const ring = (y: number, radius: number) => cord(Array.from({ length: 16 }, (_, i): Vec => [Math.sin((i / 16) * Math.PI * 2) * radius, y, Math.cos((i / 16) * Math.PI * 2) * radius]), 0.0095, { closed: true, segments: 44, sides: 5, weave: 12 });
  for (const y of [0.196, 0.296]) kit.add('cloth', ring(y, SR), { at: [0, 0, sz], tint: PIPE });
  kit.add('cloth', new SphereGeometry(0.024, 14, 8).scale(1, 0.5, 1), { at: [0, 0.36, sz], tint: PIPE });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; kit.add('cloth', cord([[Math.sin(a) * 0.02, 0.361, Math.cos(a) * 0.02], [Math.sin(a) * SR * 0.55, 0.3775, Math.cos(a) * SR * 0.55], [Math.sin(a) * SR * 0.97, 0.319, Math.cos(a) * SR * 0.97]], 0.004, { segments: 12, sides: 5, weave: 12 }), { at: [0, 0, sz], tint: PIPE }); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; kit.add('metal', disc(0.0075, 0.005, 8), { at: [Math.sin(a) * SR * 0.985, 0.168, sz + Math.cos(a) * SR * 0.985], turn: [Math.PI / 2, 0, -a], tint: PALETTE.brass }); }
  return kit.build();
}
/** Turns a mirrored part the right way out. */
function flip(g: BufferGeometry) {
  const index = g.getIndex(); if (!index) return;
  for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
}

let parts: ReturnType<typeof buildArmchair> | undefined;
export function Armchair() {
  const pieces = useMemo(() => (parts ??= buildArmchair()), []);
  return <group position={[LOUNGE.x, 0, LOUNGE.z]} rotation={[0, LOUNGE.yaw, 0]}><group position={[0, 0, body.z]}><Assembled pieces={pieces} shadowless={['metal']} /></group></group>;
}
