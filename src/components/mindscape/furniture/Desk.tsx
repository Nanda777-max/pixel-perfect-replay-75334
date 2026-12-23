// The writing desk, built in code: walnut frame with tapered, brass-shod legs, a planked top with
// breadboard ends, a stitched leather writing surface, and one working drawer with dovetailed sides.
// Its sizes live in src/lib/furniture-shapes.ts, next to the ball's collision boxes.
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, LatheGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Section } from '@/content/room';
import { DESK, deskLegHalf } from '@/lib/furniture-shapes';
import { SceneLabel } from '../SceneLabel';
import { archedRail, Assembled, cord, cushion, cutout, disc, HitBox, Kit, knob, PALETTE, taper, type Vec } from './kit';

const { width: W, depth: D, height: H, slab, rail, legX, legZ, legTop, legFoot, stretcher, housing, drawer, bag } = DESK;
const FRAME = { tint: PALETTE.walnut }, DARK = { tint: PALETTE.walnutDark }, PALE = { tint: PALETTE.maple }, WEDGE = { tint: '#b98a5c' };

function buildFrame() {
  const kit = new Kit(3);

  // ── Top: planks between two breadboard ends, on a stepped moulding ──
  const END = 0.16, PLANKS = 4, plankDepth = D / PLANKS, y = (slab + 0.04 + H) / 2, thick = H - slab - 0.04;
  for (let i = 0; i < PLANKS; i++) kit.board([W - END * 2, thick, plankDepth], { at: [0, y, -D / 2 + plankDepth * (i + 0.5)], radius: 0.013, smooth: 2 });
  for (const s of [-1, 1]) {
    kit.board([END, thick, D], { at: [s * (W - END) / 2, y, 0], grain: 'z', radius: 0.018, smooth: 2, tint: '#70442c' });
    for (const z of [-0.5, 0, 0.5]) kit.wood(disc(0.017, 0.006, 12), { at: [s * (W - END) / 2, H, z], ...DARK }); // pegs
  }
  kit.board([W - 0.07, 0.05, D - 0.07], { at: [0, slab + 0.022, 0], radius: 0.022, smooth: 2, ...DARK });

  // ── Leather writing surface, set into the top ──
  const LW = 1.66, LD = 0.82; const leather = new RoundedBoxGeometry(LW, 0.012, LD, 1, 0.005);
  const p = leather.getAttribute('position'), uv = leather.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LW + 0.5, 0.5 - p.getZ(i) / LD);
  kit.add('writingLeather', leather, { at: [0.1, H - 0.002, 0.17] });

  // ── Legs: tapered walnut with brass shoes, pegged to the rails ──
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * legX, z = sz * legZ;
    kit.wood(taper(new RoundedBoxGeometry(2, slab, 2, 2, 0.16).translate(0, slab / 2, 0), legTop, legFoot), { at: [x, 0, z], grain: 'y', ...FRAME });
    const shoe = 0.1, a = deskLegHalf(shoe) + 0.005, b = legFoot + 0.004;
    kit.add('metal', taper(new RoundedBoxGeometry(2, shoe, 2, 1, 0.1).translate(0, shoe / 2, 0), a, b), { at: [x, 0, z], tint: PALETTE.brass });
    for (const py of [1.12, 1.21]) {
      const out = deskLegHalf(py);
      kit.wood(disc(0.013, 0.008, 10), { at: [x + sx * out, py, z], turn: [0, 0, Math.PI / 2], ...PALE });
      if (sz > 0) kit.wood(disc(0.013, 0.008, 10), { at: [x, py, z + out], turn: [Math.PI / 2, 0, 0], ...PALE });
    }
  }

  // ── Rails under the top, their lower edges arched ──
  const span = (legX - legTop) * 2, railH = slab - rail, railY = (slab + rail) / 2;
  kit.wood(archedRail(span, railH, 0.045, 0.07), { at: [0, railY, -legZ], ...FRAME });
  for (const s of [-1, 1]) kit.wood(archedRail((legZ - legTop) * 2, railH, 0.045, 0.08), { at: [s * legX, railY, 0], turn: [0, Math.PI / 2, 0], ...FRAME });
  const frontW = legX - legTop - housing.maxX;
  kit.wood(archedRail(frontW, railH, 0.045, 0.07), { at: [housing.maxX + frontW / 2, railY, 0.625], ...FRAME });

  // ── The housing the drawer slides in ──
  const { minX, maxX, minZ, maxZ, bottom } = housing; const hw = maxX - minX, hx = (minX + maxX) / 2, hd = maxZ - minZ, hz = (minZ + maxZ) / 2, hh = slab - bottom;
  kit.board([hw, 0.034, hd], { at: [hx, bottom + 0.017, hz], ...FRAME });
  kit.board([hw, 0.08, 0.05], { at: [hx, slab - 0.04, maxZ - 0.025], ...FRAME });
  kit.board([0.034, hh, hd], { at: [maxX - 0.017, bottom + hh / 2, hz], grain: 'z', ...FRAME });
  kit.board([0.02, hh, hd - 0.14], { at: [minX + 0.01, bottom + hh / 2, hz - 0.07], grain: 'z', ...FRAME });
  kit.board([hw, hh, 0.02], { at: [hx, bottom + hh / 2, minZ + 0.01], ...DARK });

  // ── Stretchers, tenoned right through the legs and wedged ──
  const { y: sy, height: sh, half } = stretcher; const legAt = deskLegHalf(sy);
  for (const s of [-1, 1]) {
    kit.board([half * 2, sh, legZ * 2], { at: [s * legX, sy, 0], radius: 0.012, ...FRAME });
    for (const z of [-legZ, legZ]) { // tenon ends on the front and back faces of the legs
      const out = z + Math.sign(z) * legAt;
      kit.board([half * 1.7, sh * 0.8, 0.014], { at: [s * legX, sy, out], grain: 'z', radius: 0.004, ...WEDGE });
      kit.board([half * 1.7, 0.009, 0.017], { at: [s * legX, sy, out], grain: 'z', radius: 0.002, ...DARK });
    }
  }
  kit.board([legX * 2, sh, half * 2], { at: [0, sy, 0], radius: 0.012, ...FRAME });
  for (const s of [-1, 1]) { // the middle bar's tenons, through the side bars
    kit.board([0.026, sh * 0.62, half * 1.5], { at: [s * (legX + half), sy, 0], grain: 'x', radius: 0.004, ...WEDGE });
  }

  // ── Lived-in: a cork coaster under the mug, and a brass dish of clips with a stub of eraser ──
  const MUG: Vec = [1.15, H, 0.43], DISH: Vec = [1.17, H, 0.13];
  kit.add('matte', disc(0.125, 0.012, 28), { at: [MUG[0], H + 0.0055, MUG[2]], tint: PALETTE.cork });
  const dish = new LatheGeometry([[0, 0], [0.076, 0], [0.1, 0.022], [0.099, 0.027], [0.093, 0.026], [0.071, 0.007], [0, 0.007]].map(([x, yy]) => new Vector2(x, yy)), 32);
  kit.add('metal', dish, { at: [DISH[0], H + 0.001, DISH[2]], tint: PALETTE.brass });
  const clip = [[0, 0], [0, 0.05], [0.012, 0.062], [0.024, 0.05], [0.024, -0.012], [0.014, -0.022], [0.005, -0.012], [0.005, 0.036]].map(([x, z]) => [x, 0, z] as Vec);
  ([[-0.035, 0.0, 0.4], [0.02, -0.035, 2.1], [0.0, 0.03, -1.2]] as const).forEach(([x, z, a], i) => kit.add('metal', cord(clip, 0.0032, { segments: 26, sides: 4 }), { at: [DISH[0] + x, H + 0.013 + i * 0.004, DISH[2] + z], turn: [0, a, 0], tint: PALETTE.steel }));
  kit.add('matte', new RoundedBoxGeometry(0.05, 0.024, 0.032, 2, 0.008), { at: [DISH[0] + 0.036, H + 0.022, DISH[2] + 0.022], turn: [0, 0.5, 0.08], tint: PALETTE.rose });

  // ── A canvas bag on a brass hook at the side ──
  const bh = 0.42, mid = bag.bottom + bh / 2, hookY = 1.12, top = mid + bh / 2;
  const sack = cushion(bag.halfZ * 2, bh, bag.halfX * 2, { edge: 0.22, corner: 0.07, segments: 14 });
  const sp = sack.getAttribute('position'); // hangs from the middle, heavier at the bottom
  for (let i = 0; i < sp.count; i++) { const h = sp.getY(i) / bh + 0.5; sp.setX(i, sp.getX(i) * (1.04 - 0.14 * h)); sp.setZ(i, sp.getZ(i) * (1.15 - 0.55 * h)); if (h > 0.9) sp.setY(i, sp.getY(i) - 0.03 * (1 - (sp.getX(i) / bag.halfZ) ** 2)); }
  sack.computeVertexNormals();
  const stripes = (_: number, y: number) => { const h = y / bh + 0.5; return h > 0.22 && h < 0.35 ? PALETTE.cream : h > 0.43 && h < 0.5 ? PALETTE.terracotta : PALETTE.mustard; };
  kit.add('cloth', sack, { at: [bag.x, mid, bag.z], turn: [0, Math.PI / 2, 0], tint: stripes });
  for (const face of [-1, 1]) {
    const x = bag.x + face * 0.016; const foot = top - 0.06;
    kit.add('cloth', cord([[x, foot, bag.z - 0.1], [x, top + 0.09, bag.z - 0.072], [bag.x, hookY - 0.012, bag.z], [x, top + 0.09, bag.z + 0.072], [x, foot, bag.z + 0.1]], 0.0105, { weave: 20 }), { tint: PALETTE.cream });
  }
  kit.add('metal', cord([[1.235, hookY + 0.05, bag.z], [1.29, hookY + 0.035, bag.z], [1.32, hookY - 0.012, bag.z], [1.35, hookY - 0.016, bag.z], [1.368, hookY + 0.03, bag.z]], 0.009, { segments: 20, sides: 8 }), { tint: PALETTE.brass });
  kit.add('metal', disc(0.03, 0.01, 18), { at: [legX + 0.026, hookY + 0.045, bag.z], turn: [0, 0, Math.PI / 2], tint: PALETTE.brass });
  return kit.build();
}

/** The drawer, measured from the middle of its front face. */
function buildDrawer() {
  const kit = new Kit(9); const w = drawer.width, h = drawer.height, BOX = 0.6, side = 0.02, sideH = 0.145, back = -0.045 - BOX, inner = w - 0.06;
  // Front: a green-stained panel held in a walnut frame.
  kit.board([w, h, 0.036], { at: [0, 0, -0.024], radius: 0.008, ...FRAME });
  kit.board([w - 0.075, h - 0.075, 0.02], { at: [0, 0, -0.004], radius: 0.009, smooth: 2, tint: PALETTE.pitchGreen });
  for (const s of [-1, 1]) kit.add('metal', knob(0.024), { at: [s * 0.2, -0.004, 0.005], tint: PALETTE.brass });
  // Keyhole and its plate.
  kit.add('metal', disc(0.021, 0.006, 20).scale(1, 1, 1.35), { at: [0, 0.006, 0.008], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass });
  kit.add('matte', disc(0.0065, 0.004, 12), { at: [0, 0.012, 0.0112], turn: [Math.PI / 2, 0, 0], tint: PALETTE.ink });
  kit.add('matte', cutout([[-0.003, 0], [0.003, 0], [0.0055, -0.02], [-0.0055, -0.02]], 0.004), { at: [0, 0.01, 0.0092], tint: PALETTE.ink });
  // Maple box with dovetailed corners, lined with felt.
  for (const s of [-1, 1]) {
    kit.board([side, sideH, BOX], { at: [s * (inner / 2 - side / 2), -0.012, back + BOX / 2], radius: 0.004, ...PALE });
    for (const z of [-0.046, back]) for (const py of [-0.055, -0.012, 0.031]) {
      const dir = z === back ? 1 : -1; const pin = cutout([[0, -0.009], [0.03, -0.0155], [0.03, 0.0155], [0, 0.009]], 0.003);
      kit.wood(pin, { at: [s * (inner / 2 - 0.001), py, z], turn: [0, dir < 0 ? Math.PI / 2 : -Math.PI / 2, 0], ...DARK });
    }
  }
  kit.board([inner, sideH, side], { at: [0, -0.012, back + side / 2], radius: 0.004, ...PALE });
  kit.board([inner - 0.01, 0.012, BOX], { at: [0, -0.078, back + BOX / 2], radius: 0.003, grain: 'x', ...PALE });
  kit.add('matte', new RoundedBoxGeometry(inner - side * 2, 0.008, BOX - 0.03, 1, 0.003), { at: [0, -0.069, back + BOX / 2], tint: PALETTE.terracotta });
  // The folded note that has always lived in here.
  kit.add('matte', new RoundedBoxGeometry(0.34, 0.006, 0.24, 1, 0.002), { at: [0.02, -0.061, back + BOX / 2 + 0.02], turn: [0, 0.2, 0], tint: PALETTE.cream });
  kit.add('matte', new RoundedBoxGeometry(0.335, 0.005, 0.115, 1, 0.002), { at: [0.028, -0.055, back + BOX / 2 + 0.078], turn: [0.05, 0.2, 0], tint: '#e6d6b6' });
  return kit.build();
}

/** Built once and kept: the desk never changes shape. */
let parts: { frame: ReturnType<typeof buildFrame>; drawer: ReturnType<typeof buildDrawer> } | undefined;
const deskParts = () => (parts ??= { frame: buildFrame(), drawer: buildDrawer() });

// What can be clicked: solid parts only, so the ball can still be grabbed through the open sides.
const HITS: { min: Vec; max: Vec }[] = [
  { min: [-W / 2, slab, -D / 2], max: [W / 2, H, D / 2] },
  { min: [-legX - legTop, rail, -legZ - legTop], max: [legX + legTop, slab, housing.minZ] },
  { min: [housing.maxX, rail, housing.minZ], max: [legX + legTop, slab, legZ + legTop] },
  { min: [housing.minX, housing.bottom, housing.minZ], max: [housing.maxX, slab, drawer.front - 0.07] },
  ...[-1, 1].flatMap(sx => [-1, 1].map(sz => ({ min: [sx * legX - legTop, 0, sz * legZ - legTop] as Vec, max: [sx * legX + legTop, slab, sz * legZ + legTop] as Vec }))),
];
const DRAWER_HIT: { min: Vec; max: Vec } = { min: [-drawer.width / 2, -drawer.height / 2, -0.645], max: [drawer.width / 2, drawer.height / 2, 0.05] };

/** Clicking the drawer slides it open; clicking anywhere else on the desk opens "skills". */
export function Desk({ openDrawer, onDrawer, onSelect, reduced }: { openDrawer: string | null; onDrawer: (id: string | null) => void; onSelect: (id: Section) => void; reduced: boolean }) {
  const { frame, drawer: drawerPieces } = useMemo(deskParts, []);
  const slide = useRef<Group>(null); const open = openDrawer === 'desk';
  const [hover, setHover] = useState<'desk' | 'drawer' | null>(null);
  useFrame((_, dt) => {
    if (!slide.current) return; const target = drawer.front + (open ? drawer.slide : 0);
    slide.current.position.z += (target - slide.current.position.z) * (reduced ? 1 : 1 - Math.exp(-7 * Math.min(dt, 0.05)));
  });
  const over = (part: 'desk' | 'drawer') => { if (part !== hover) setHover(part); document.body.style.cursor = 'pointer'; };
  // Each part needs its own "out": it stops the event, so a handler on the group around them would never hear it.
  const out = () => { setHover(null); document.body.style.cursor = 'auto'; };
  return <group position={[DESK.x, 0, DESK.z]}>
    <group onClick={e => { e.stopPropagation(); onSelect('skills'); }} onPointerMove={e => { e.stopPropagation(); over('desk'); }} onPointerOut={out}>
      <Assembled pieces={frame} shadowless={['writingLeather', 'metal']} />
      {HITS.map((h, i) => <HitBox key={i} {...h} />)}
    </group>
    <group ref={slide} position={[drawer.x, drawer.y, drawer.front]} onClick={e => { e.stopPropagation(); onDrawer(open ? null : 'desk'); }} onPointerMove={e => { e.stopPropagation(); over('drawer'); }} onPointerOut={out}>
      <Assembled pieces={drawerPieces} shadowless={['matte', 'metal']} />
      <HitBox {...DRAWER_HIT} />
    </group>
    {hover && <SceneLabel position={[0, H + 0.15, 0.5]}><div className="tooltip-label">{hover === 'drawer' ? (open ? 'Close the drawer' : 'Open the desk drawer') : 'My technical toolbox'}</div></SceneLabel>}
  </group>;
}
