// The keepsake cabinet, built in code: a little painted chest with a walnut top, a woven runner, and
// two working drawers with brass cup pulls. What lies in the drawers comes from src/content/drawers.ts.
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, type Group, LatheGeometry, SphereGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { drawerObjects } from '@/content/drawers';
import { existingImage } from '@/content/media';
import { CABINET } from '@/lib/furniture-shapes';
import { useSafeTexture } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { archedRail, Assembled, disc, HitBox, Kit, PALETTE, reshape, type Vec } from './kit';

const { width: W, depth: D, height: H, drawers, slide: SLIDE } = CABINET;
const PAINT = { tint: '#1d4a49' }, PANEL = { tint: '#27605c' }, INSIDE = { tint: '#3a2317' }, MAPLE = { tint: PALETTE.maple };
const FOOT = 0.08, TOP = 0.036, T = 0.03, FRONT = 0.252; // FRONT: height of a drawer front

/** Built facing +z, like everything else, then turned to face the room. */
function buildBody() {
  const kit = new Kit(97), hi = H - TOP, middle = (FOOT + hi) / 2, tall = hi - FOOT;
  const foot = [[0, 0], [0.022, 0], [0.034, 0.018], [0.036, 0.034], [0.027, 0.052], [0.018, 0.06], [0.03, 0.068], [0.03, 0.084], [0, 0.084]].map(([x, y]) => new Vector2(x, y));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.wood(new LatheGeometry(foot, 16), { at: [sx * (W / 2 - 0.045), 0, sz * (D / 2 - 0.045)], grain: 'y', tint: PALETTE.walnutDark });
  for (const s of [-1, 1]) {
    kit.board([T, tall, D - 0.006], { at: [s * (W - T) / 2, middle, 0], radius: 0.006, grain: 'y', ...PAINT });
    // A raised panel on each side, framed with a thin moulding.
    kit.board([0.012, tall - 0.12, D - 0.13], { at: [s * W / 2, middle, 0], radius: 0.005, grain: 'y', ...PANEL });
    for (const e of [-1, 1]) { kit.add('metal', new BoxGeometry(0.004, 0.004, D - 0.1), { at: [s * (W / 2 + 0.001), middle + e * (tall / 2 - 0.045), 0], tint: PALETTE.brass }); kit.add('metal', new BoxGeometry(0.004, tall - 0.086, 0.004), { at: [s * (W / 2 + 0.001), middle, e * (D / 2 - 0.05)], tint: PALETTE.brass }); }
  }
  kit.board([W - T, tall, 0.012], { at: [0, middle, -0.12], ...INSIDE }); // the back, just in front of the skirting board
  // Rails between and around the drawers, the boards they run on, and an arched skirt.
  const [upper, lower] = drawers, gap = FRONT / 2 + 0.004;
  for (const [from, to] of [[upper + gap, hi], [lower + gap, upper - gap], [FOOT, lower - gap]] as const) {
    kit.board([W - T, to - from, 0.03], { at: [0, (from + to) / 2, D / 2 - 0.018], radius: 0.005, grain: 'x', ...PAINT });
    kit.board([W - T, 0.01, D - 0.16], { at: [0, from + 0.006, 0.06], radius: 0.003, ...INSIDE });
  }
  kit.wood(archedRail(W - 0.13, 0.05, 0.02, 0.026), { at: [0, FOOT - 0.012, D / 2 - 0.03], ...PAINT });
  kit.board([W + 0.05, TOP, D + 0.022], { at: [0, H - TOP / 2, 0.013], radius: 0.014, smooth: 2, tint: '#7a4a2e' });
  // The runner: woven stripes, hanging over both ends with a fringe.
  const half = (W + 0.05) / 2 + 0.004, DROP = 0.15, long = (half + DROP) * 2, RW = 0.25;
  const cloth = new BoxGeometry(long, 0.005, RW, 40, 1, 4), uv = cloth.getAttribute('uv'), p = cloth.getAttribute('position'); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 9, p.getZ(i) * 9);
  reshape(cloth, (x, y, z) => { const over = Math.abs(x) - half; if (over <= 0) return [x, y, z]; const swell = 0.006 * Math.sin((z / RW) * 14) * (over / DROP); return [Math.sign(x) * (half + y + swell + 0.004), -over, z * (1 - 0.05 * (over / DROP))]; });
  const along = (x: number, y: number) => (Math.abs(x) >= half - 0.003 ? half - y : Math.abs(x));
  const stripe = (x: number, y: number) => { const s = along(x, y); return s > 0.425 && s < 0.45 ? '#7d2f1c' : s > 0.375 && s < 0.4 ? PALETTE.mustard : s > 0.27 && s < 0.3 ? '#7d2f1c' : s > 0.225 && s < 0.245 ? PALETTE.mustard : '#c9b48c'; };
  kit.add('cloth', cloth, { at: [0, H + 0.003, 0.012], tint: stripe });
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) kit.add('matte', new BoxGeometry(0.004, 0.026, 0.006), { at: [s * (half + 0.004), H - DROP - 0.01, 0.012 + ((i - 5) / 11) * RW * 0.95], turn: [((i * 7) % 5 - 2) * 0.06, 0, 0], tint: '#c9b48c' });
  return kit.build();
}

/** A drawer, measured from 0.2 behind the middle of its front. `empty` drawers hold a folded note. */
const FACE = 0.2, BACK = -0.145;
function buildDrawer(seed: number, empty: boolean) {
  const kit = new Kit(seed), w = W - T * 2 - 0.008, inner = w - 0.03, deep = FACE - 0.026 - BACK, mid = (FACE - 0.026 + BACK) / 2;
  kit.board([w, FRONT, 0.026], { at: [0, 0, FACE - 0.013], radius: 0.007, smooth: 2, grain: 'x', ...PANEL });
  for (const s of [-1, 1]) { // a fine gold line, like the ones on the sides
    kit.add('metal', new BoxGeometry(w - 0.05, 0.0035, 0.003), { at: [0, s * (FRONT / 2 - 0.026), FACE], tint: PALETTE.brass }); kit.add('metal', new BoxGeometry(0.0035, FRONT - 0.0555, 0.003), { at: [s * (w / 2 - 0.026), 0, FACE], tint: PALETTE.brass });
  }
  // Brass label holder with a blank card, and a cup pull with its two screws.
  kit.add('metal', new RoundedBoxGeometry(0.13, 0.054, 0.006, 1, 0.0025), { at: [0, 0.05, FACE + 0.002], tint: PALETTE.brass }); kit.add('matte', new BoxGeometry(0.108, 0.034, 0.002), { at: [0, 0.05, FACE + 0.005], tint: PALETTE.cream });
  kit.add('metal', new SphereGeometry(1, 18, 7, 0, Math.PI, 0, Math.PI / 2).scale(0.056, 0.036, 0.032), { at: [0, -0.042, FACE], tint: PALETTE.brass }); kit.add('metal', new RoundedBoxGeometry(0.128, 0.013, 0.005, 1, 0.002), { at: [0, -0.04, FACE + 0.002], tint: PALETTE.brass });
  kit.add('matte', new BoxGeometry(0.1, 0.0015, 0.05), { at: [0, -0.0425, FACE + 0.004], tint: PALETTE.ink }); for (const s of [-1, 1]) kit.add('metal', disc(0.0045, 0.003, 8), { at: [s * 0.0585, -0.04, FACE + 0.005], turn: [Math.PI / 2, 0, 0], tint: '#8d6a2c' });
  // Maple box lined with felt.
  for (const s of [-1, 1]) kit.board([0.014, 0.13, deep], { at: [s * (inner - 0.014) / 2, -0.045, mid], radius: 0.004, ...MAPLE });
  kit.board([inner, 0.13, 0.014], { at: [0, -0.045, BACK + 0.007], radius: 0.004, ...MAPLE }); kit.board([inner - 0.006, 0.01, deep], { at: [0, -0.107, mid], radius: 0.003, grain: 'x', ...MAPLE });
  kit.add('matte', new BoxGeometry(inner - 0.03, 0.005, deep - 0.016), { at: [0, -0.1, mid], tint: '#5f2114' });
  if (empty) { kit.add('matte', new RoundedBoxGeometry(0.17, 0.004, 0.12, 1, 0.0015), { at: [0.01, -0.094, 0.0], turn: [0, 0.3, 0], tint: PALETTE.cream }); kit.add('matte', new RoundedBoxGeometry(0.168, 0.004, 0.058, 1, 0.0015), { at: [0.019, -0.09, 0.03], turn: [0.05, 0.3, 0], tint: '#e0cfab' }); }
  return kit.build();
}

/** Small cards inside an open drawer: one per object in drawers.ts. */
const inside = (drawer: string) => drawerObjects.filter(o => o.drawer === drawer).slice(0, 3);
function DrawerCard({ image, index }: { image: string | null; index: number }) {
  const tex = useSafeTexture(image);
  return <mesh position={[-0.08 + index * 0.08, 0.012 + index * 0.002, 0]} rotation={[-Math.PI / 2, 0, (index - 1) * 0.25]}><planeGeometry args={[0.1, 0.08]} /><meshStandardMaterial key={tex ? 'picture' : 'blank'} map={tex} color={tex ? '#ffffff' : '#f3ecd9'} roughness={0.9} /></mesh>;
}

const IDS = ['cabinet-top', 'cabinet-bottom'];
let parts: { body: ReturnType<typeof buildBody>; drawers: ReturnType<typeof buildDrawer>[] } | undefined;
const cabinetParts = () => (parts ??= { body: buildBody(), drawers: IDS.map((id, i) => buildDrawer(98 + i * 3, !inside(id).length)) });
const HIT: { min: Vec; max: Vec } = { min: [-W / 2 + T, -FRONT / 2, BACK], max: [W / 2 - T, FRONT / 2, FACE + 0.032] };

/** A two-drawer keepsake cabinet against the left wall, near the window. */
export function MemoryCabinet({ openDrawer, onDrawer, reduced }: { openDrawer: string | null; onDrawer: (id: string | null) => void; reduced: boolean }) {
  const { body, drawers: fronts } = useMemo(cabinetParts, []);
  const refs = useRef<(Group | null)[]>([]); const [hover, setHover] = useState<string | null>(null);
  useFrame((_, dt) => refs.current.forEach((g, i) => {
    if (!g) return; const target = 0.03 + (openDrawer === IDS[i] ? SLIDE : hover === IDS[i] && !reduced ? 0.014 : 0); // a small nudge forward says "pull me"
    g.position.z += (target - g.position.z) * (reduced ? 1 : 1 - Math.exp(-7 * Math.min(dt, 0.05)));
  }));
  return <group position={[CABINET.x, 0, CABINET.z]} rotation={[0, Math.PI / 2, 0]}>
    <Assembled pieces={body} shadowless={['metal', 'matte', 'cloth']} />
    {IDS.map((id, i) => <group key={id} ref={el => { refs.current[i] = el; }} position={[0, drawers[i]!, 0.03]}
      onClick={e => { e.stopPropagation(); onDrawer(openDrawer === id ? null : id); }}
      onPointerOver={e => { e.stopPropagation(); setHover(id); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(null); document.body.style.cursor = 'auto'; }}>
      <Assembled pieces={fronts[i]!} shadowless={['metal', 'matte']} />
      <group position={[0, -0.1, 0]} rotation={[0, -Math.PI / 2, 0]}>{inside(id).map((o, n) => <DrawerCard key={o.id} image={existingImage(o.image)} index={n} />)}</group>
      <HitBox {...HIT} />
      {hover === id && <SceneLabel position={[0, 0.25, 0.3]}><div className="tooltip-label">{openDrawer === id ? 'Close the drawer' : 'Open the drawer'}</div></SceneLabel>}
    </group>)}
  </group>;
}
