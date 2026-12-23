// The mahogany bookcase, built in code: panelled sides, a boarded back, moulded shelves and a stepped
// cornice, filled with cloth- and leather-bound books. The bindings are decoration only and carry no
// titles; the real library is in src/content/books.ts and opens when the bookcase is clicked.
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, ExtrudeGeometry, type Group, LatheGeometry, Shape, SphereGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Section } from '@/content/room';
import { SHELF } from '@/lib/furniture-shapes';
import { SceneLabel } from '../SceneLabel';
import { archedRail, Assembled, cord, disc, HitBox, Kit, type MaterialName, PALETTE, type Vec } from './kit';
import { seeded } from './textures';

const { width: W, depth: D, height: H, cornice, shelves } = SHELF;
const FRAME = { tint: '#662d1e' }, DARK = { tint: '#431b12' }, LIGHT = { tint: '#783a27' };
const SIDE = 0.05, THICK = 0.042, FRONT = D / 2, CROWN = 0.13;

/** A book standing up with its spine towards +z: cover, rounded spine, page block, ribs and gilt lines. */
interface Binding { width: number; height: number; depth: number; colour: string; trim: string; cloth: boolean; style: number }
/** The rounded spine seen from above, `grow` larger than the cover, from one hinge to the other. */
function spineCurve(width: number, depth: number, grow: number) {
  const half = width / 2 + grow, bulge = Math.min(0.022, width * 0.24);
  return Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return new Vector2(-Math.cos(a) * half, -(depth / 2 - bulge + Math.sin(a) * (bulge + grow))); });
}
/** Extrudes a shape drawn from above into something standing on the floor, `height` tall. */
function standing(points: Vector2[], height: number, weave = 0) {
  const g = new ExtrudeGeometry(new Shape(points), { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2);
  if (weave) { const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * weave, uv.getY(i) * weave); }
  return g;
}
function addBook(kit: Kit, { width: w, height: h, depth: d, colour, trim, cloth, style }: Binding, at: Vec, turn: Vec = [0, 0, 0]) {
  const board = Math.min(0.009, w * 0.14), cover: MaterialName = cloth ? 'cloth' : 'leather', place = { at, turn };
  const spine = spineCurve(w, d, 0), inner = w / 2 - board, back = d / 2;
  const shell = standing([new Vector2(-w / 2, back), ...spine, new Vector2(w / 2, back), new Vector2(inner, back), new Vector2(inner, -d / 2 + 0.03), new Vector2(-inner, -d / 2 + 0.03), new Vector2(-inner, back)], h, 14);
  kit.add(cover, shell, { ...place, tint: colour });
  const pages = new BoxGeometry(w - board * 1.6, h - 0.02, d - 0.045); kit.add('matte', pages.translate(0, h / 2, -0.012), { ...place, tint: '#ead9b8' });
  const line = (y: number, thick: number, name: MaterialName, tint: string, grow = 0.0022) => {
    const arc = spineCurve(w, d, grow); kit.add(name, standing([...arc, new Vector2(w / 2 - 0.004, -d / 2 + 0.03), new Vector2(-w / 2 + 0.004, -d / 2 + 0.03)], thick).translate(0, y, 0), { ...place, tint });
  };
  if (style === 0) for (const k of [0.16, 0.36, 0.62, 0.82]) { line(h * k, 0.011, cover, colour, 0.0055); line(h * k - 0.008, 0.003, 'metal', PALETTE.brass); } // raised bands with gilt
  else if (style === 1) { line(h * 0.66, h * 0.17, cover, trim); line(h * 0.64, 0.004, 'metal', PALETTE.brass); line(h * 0.845, 0.004, 'metal', PALETTE.brass); line(h * 0.12, 0.006, 'metal', PALETTE.brass); } // blank label
  else if (style === 2) { line(h * 0.86, 0.016, 'matte', trim); line(h * 0.8, 0.006, 'matte', trim); line(h * 0.1, 0.016, 'matte', trim); } // printed stripes
  else if (style === 3) { line(0, h * 0.26, 'matte', trim, 0.0015); line(h * 0.27, 0.005, 'matte', '#f0e4ca'); } // two-tone jacket
}

// Bindings in the room's colours: greens, inky blue, ochre, clay, cream and wine.
const COVERS = ['#22503c', '#1f3f55', '#a8481f', '#c58a22', '#6d1f26', '#dcc79b', '#3d6f6c', '#7a4a26', '#39305a', '#8b2f22', '#5d7340', '#e0b86a'];
const TRIMS = ['#e3c98f', '#c9532f', '#1f3f55', '#f0e4ca', '#d59b35'];
const PULL = { shelf: 2, x: 0.02, width: 0.062, height: 0.4 };

function buildBooks() {
  const kit = new Kit(17), random = seeded(41); const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!; let last = '';
  const binding = (): Binding => {
    let colour = pick(COVERS); while (colour === last) colour = pick(COVERS); last = colour;
    return { width: 0.034 + random() * 0.04, height: 0.31 + random() * 0.14, depth: 0.27 + random() * 0.07, colour, trim: pick(TRIMS), cloth: random() < 0.6, style: Math.floor(random() * 5) };
  };
  /** Stands books side by side from x0 to x1; the last `lean` of them have slumped sideways. */
  const row = (shelf: number, x0: number, x1: number, lean = 0) => {
    const y = shelves[shelf]!; let x = x0; const set: Binding[] = [];
    for (;;) { const b = binding(); const need = b.width + 0.003 + (set.length ? 0 : lean * 0.11); if (x + need > x1) break; set.push(b); x += b.width + 0.003; if (set.length > 24) break; }
    x = x0;
    set.forEach((b, i) => {
      const left = set.length - i;
      if (left > lean) { addBook(kit, b, [x + b.width / 2, y, FRONT - 0.075 - b.depth / 2 - random() * 0.022]); x += b.width + 0.003; return; }
      const a = 0.2 + (lean - left) * 0.05; // resting against the one before: its lower left edge lifts as it tips
      addBook(kit, b, [x + b.height * Math.sin(a) + (b.width / 2) * Math.cos(a), y + (b.width / 2) * Math.sin(a), FRONT - 0.09 - b.depth / 2], [0, 0, a]); x += b.width / Math.cos(a) + 0.004;
    });
  };
  /** Lays books flat in a pile, spines out. Returns the height of the top. */
  const pile = (shelf: number, x: number, count: number) => {
    let y = shelves[shelf]!;
    for (let i = 0; i < count; i++) { const b = binding(); const h = 0.36 - i * 0.025; addBook(kit, { ...b, height: h, depth: 0.27 }, [x + h, y + b.width / 2, FRONT - 0.225], [0, (random() - 0.5) * 0.16, Math.PI / 2]); y += b.width + 0.001; }
    return y;
  };
  const L = -W / 2 + SIDE + 0.012, E = W / 2 - SIDE - 0.012;
  row(3, L, 0.12, 1);
  row(2, L, PULL.x - PULL.width / 2 - 0.004); row(2, PULL.x + PULL.width / 2 + 0.004, 0.24);
  row(1, L + 0.4, E);
  row(0, L, 0.16, 2);
  const tops = { middle: pile(1, L + 0.005, 3), low: pile(0, 0.155, 4) };

  // ── Things between the books ──
  const vase = new LatheGeometry([[0, 0], [0.05, 0], [0.062, 0.012], [0.1, 0.09], [0.104, 0.135], [0.082, 0.2], [0.043, 0.245], [0.038, 0.275], [0.052, 0.3], [0.046, 0.302], [0.032, 0.276], [0, 0.262]].map(([x, y]) => new Vector2(x, y)), 28);
  kit.add('glaze', vase, { at: [0.36, shelves[3]!, 0.1], tint: (_, y) => (y > 0.17 ? '#e7d7b2' : y > 0.155 ? '#b5542f' : '#2d6b70') });
  const dried = [[0.03, 0.1, 0.02], [-0.06, 0.12, -0.01], [0.085, 0.07, -0.03], [-0.015, 0.14, 0.03]] as Vec[]; // dried grasses
  dried.forEach(([x, y, z], i) => {
    kit.add('matte', cord([[0, 0.24, 0], [x * 0.4, 0.24 + y * 0.45, z * 0.4], [x, 0.24 + y, z]], 0.0028, { segments: 6, sides: 4 }), { at: [0.36, shelves[3]!, 0.1], tint: '#b58c4c' });
    kit.add('matte', new SphereGeometry(0.014, 8, 8).scale(1, 2.6, 1), { at: [0.36 + x, shelves[3]! + 0.25 + y, 0.1 + z], turn: [z * 4, 0, -x * 4], tint: i % 2 ? '#d9a441' : '#c4713f' });
  });
  // A brass-bound box on the pile of books, an hourglass, and a globe-topped bookend.
  const boxAt: Vec = [L + 0.18, tops.middle + 0.055, FRONT - 0.23];
  kit.board([0.23, 0.11, 0.16], { at: boxAt, radius: 0.008, tint: '#9b6a3a' }); kit.add('metal', new RoundedBoxGeometry(0.236, 0.008, 0.166, 1, 0.003), { at: [boxAt[0], boxAt[1] + 0.022, boxAt[2]], tint: PALETTE.brass });
  kit.add('metal', disc(0.016, 0.01, 14), { at: [boxAt[0], boxAt[1] + 0.012, boxAt[2] + 0.084], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass });
  const hg: Vec = [0.4, shelves[2]!, 0.12];
  for (const y of [0.012, 0.268]) kit.wood(disc(0.066, 0.024, 24), { at: [hg[0], hg[1] + y, hg[2]], tint: '#8a5a34' });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; kit.add('metal', disc(0.0055, 0.24, 8), { at: [hg[0] + Math.sin(a) * 0.053, hg[1] + 0.14, hg[2] + Math.cos(a) * 0.053], tint: PALETTE.brass }); }
  const bulb = new LatheGeometry([[0.01, 0], [0.036, 0.012], [0.041, 0.045], [0.026, 0.085], [0.006, 0.116], [0.026, 0.147], [0.041, 0.187], [0.036, 0.22], [0.01, 0.232]].map(([x, y]) => new Vector2(x, y)), 20);
  kit.add('glaze', bulb, { at: [hg[0], hg[1] + 0.024, hg[2]], tint: (_, y) => (y < 0.05 || (y > 0.125 && y < 0.16) ? '#d9a54e' : '#dfe9e4') });
  const pot: Vec = [0.35, tops.low, FRONT - 0.23]; // a little bowl on the low pile
  kit.add('glaze', new LatheGeometry([[0, 0], [0.036, 0], [0.04, 0.01], [0.085, 0.062], [0.081, 0.066], [0.036, 0.02], [0, 0.018]].map(([x, y]) => new Vector2(x, y)), 26), { at: pot, tint: (x, y, z) => (Math.hypot(x, z) > 0.07 && y > 0.05 ? '#e7d7b2' : '#c0582f') });
  return kit.build();
}

/** The one book that slides out a little when you point at the bookcase. */
function buildPulled() {
  const kit = new Kit(5); addBook(kit, { width: PULL.width, height: PULL.height, depth: 0.31, colour: '#8f2a1a', trim: '#e3c98f', cloth: false, style: 0 }, [0, 0, 0]);
  return kit.build();
}

function buildCase() {
  const kit = new Kit(29); const inside = W - SIDE * 2, floor = shelves[0], top = H - CROWN;
  // Sides: a framed panel each, standing on the plinth.
  for (const s of [-1, 1]) {
    const x = s * (W - SIDE) / 2;
    kit.board([SIDE - 0.014, top, D - 0.03], { at: [x - s * 0.007, top / 2, -0.01], grain: 'y', ...DARK });
    for (const z of [-FRONT + 0.045, FRONT - 0.045]) kit.board([SIDE, top, 0.09], { at: [x, top / 2, z], radius: 0.009, smooth: 2, ...FRAME });
    for (const [y, h] of [[0.1, 0.2], [1.14, 0.1], [top - 0.07, 0.14]] as const) kit.board([SIDE, h, D - 0.16], { at: [x, y, 0], grain: 'z', radius: 0.008, ...FRAME });
    // Fluted front posts, with a block at the top and the foot.
    const fx = s * (W / 2 - 0.036);
    kit.board([0.072, top, 0.034], { at: [fx, top / 2, FRONT - 0.004], radius: 0.008, smooth: 2, ...FRAME });
    for (const dx of [-0.016, 0, 0.016]) kit.wood(disc(0.0062, top - 0.62, 8), { at: [fx + dx, (top + 0.12) / 2, FRONT + 0.0125], grain: 'y', ...LIGHT });
    for (const y of [floor - 0.11, top - 0.1]) { kit.board([0.082, 0.15, 0.03], { at: [fx, y, FRONT + 0.008], radius: 0.007, grain: 'y', ...FRAME }); kit.add('metal', disc(0.017, 0.012, 18), { at: [fx, y, FRONT + 0.026], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass }); }
  }
  // Back: upright boards with a shadow line between them.
  const BOARDS = 6, bw = inside / BOARDS;
  for (let i = 0; i < BOARDS; i++) kit.board([bw - 0.005, top - 0.1, 0.02], { at: [-inside / 2 + bw * (i + 0.5), top / 2 + 0.05, -FRONT + 0.03], radius: 0.006, tint: i % 2 ? '#4a2017' : '#532519' });
  kit.board([inside, top - 0.1, 0.008], { at: [0, top / 2 + 0.05, -FRONT + 0.012], ...DARK });
  // Shelves with a rounded nosing and a bead beneath, on brass pins.
  shelves.forEach((y, i) => {
    kit.board([inside, THICK, D - 0.07], { at: [0, y - THICK / 2, -0.005], radius: 0.006, ...FRAME });
    kit.board([inside - 0.04, THICK + 0.008, 0.03], { at: [0, y - THICK / 2 - 0.002, FRONT - 0.034], radius: 0.013, smooth: 3, ...LIGHT });
    if (i) for (const s of [-1, 1]) kit.add('metal', disc(0.008, 0.03, 8), { at: [s * (inside / 2 - 0.012), y - THICK - 0.008, FRONT - 0.11], turn: [0, 0, Math.PI / 2], tint: PALETTE.brass });
  });
  // Plinth, cut into an arch, and the arched rail under the cornice.
  kit.wood(archedRail(W - 0.05, floor - THICK, 0.03, 0.12), { at: [0, (floor - THICK) / 2, FRONT + 0.004], ...FRAME });
  kit.wood(archedRail(inside - 0.02, 0.12, 0.024, 0.06), { at: [0, top - 0.06, FRONT - 0.004], ...FRAME });
  for (const s of [-1, 1]) kit.board([0.03, 0.05, D], { at: [s * (W / 2 + 0.004), 0.025, 0], radius: 0.01, ...DARK });
  // Cornice: four steps growing outwards, with a row of small blocks (dentils).
  const steps: [number, number, number][] = [[top + 0.016, 0.032, 0.008], [top + 0.046, 0.034, 0.016], [top + 0.079, 0.036, 0.034], [H - 0.017, 0.034, cornice]];
  steps.forEach(([y, h, out], i) => kit.board([W + out * 2, h, D + out * 2], { at: [0, y, 0], radius: i === 2 ? 0.016 : 0.009, smooth: 2, ...(i % 2 ? FRAME : LIGHT) }));
  for (let i = 0; i < 25; i++) kit.wood(new BoxGeometry(0.022, 0.024, 0.018), { at: [(i - 12) * 0.0455, top + 0.046, FRONT + 0.021], ...FRAME });
  return kit.build();
}

let parts: Record<'frame' | 'books' | 'pulled', ReturnType<Kit['build']>> | undefined;
const shelfParts = () => (parts ??= { frame: buildCase(), books: buildBooks(), pulled: buildPulled() });
/** The case throws the shadow; what stands in it needn't. */
const INSIDE: MaterialName[] = ['cloth', 'leather', 'matte', 'metal', 'glaze', 'wood'];
const HIT: { min: Vec; max: Vec } = { min: [-W / 2 - 0.02, 0, -FRONT], max: [W / 2 + 0.02, H, FRONT] };

export function Bookcase({ onSelect, reduced }: { onSelect: (id: Section) => void; reduced: boolean }) {
  const { frame, books, pulled } = useMemo(shelfParts, []);
  const book = useRef<Group>(null); const [hover, setHover] = useState(false);
  useFrame((_, dt) => { // the red book slides out to meet you
    if (!book.current) return; const k = reduced ? 1 : 1 - Math.exp(-9 * Math.min(dt, 0.05)); const out = hover ? 1 : 0;
    book.current.position.z += (FRONT - 0.24 + out * 0.13 - book.current.position.z) * k; book.current.rotation.x += (out * 0.14 - book.current.rotation.x) * k;
  });
  return <group position={[SHELF.x, 0, SHELF.z]} onClick={e => { e.stopPropagation(); onSelect('books'); }}
    onPointerOver={e => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto'; }}>
    <Assembled pieces={frame} shadowless={['metal']} /><Assembled pieces={books} shadowless={INSIDE} />
    <group ref={book} position={[PULL.x, shelves[PULL.shelf]!, FRONT - 0.24]}><Assembled pieces={pulled} shadowless={INSIDE} /></group>
    <HitBox {...HIT} />
    {hover && <SceneLabel position={[0, H + 0.15, 0]}><div className="tooltip-label">My bookshelf — open the library</div></SceneLabel>}
  </group>;
}
