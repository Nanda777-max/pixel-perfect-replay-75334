// The easel, built in code: a beech A-frame with a brass-clamped canvas, a tray of brushes and paint,
// and a palette hanging from it. The canvas shows the first picture in src/content/artwork.ts, or stays blank.
import { useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Path, Quaternion, Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { artwork } from '@/content/artwork';
import { existingImage } from '@/content/media';
import type { Section } from '@/content/room';
import { EASEL } from '@/lib/furniture-shapes';
import { useHover, useSafeTexture } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cord, disc, HitBox, Kit, PALETTE, reshape, taper, type Vec } from './kit';

const { legs, back, bar, tray, canvas, palette, height: H } = EASEL;
/** How far forward the frame is at height `y`: it leans back a little, and the canvas with it. */
const lean = (y: number) => legs.z - legs.lean * y, TILT = Math.atan(legs.lean);
const STAND = tray.y + 0.013, CANVAS_AT: Vec = [0, STAND, lean(STAND) + 0.036], THICK = 0.03;
const BEECH = { tint: '#8f5c35' }, DEEP = { tint: '#6d4224' };

const UP = new Vector3(0, 1, 0);
/** Where to put a beam, and how to turn it, so that it runs from one point to another. */
function between(from: Vec, to: Vec) {
  const a = new Vector3(...from), d = new Vector3(...to).sub(a), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  return { length: d.length(), at: a.addScaledVector(d, 0.5).toArray() as Vec, turn: [e.x, e.y, e.z] as Vec };
}

function buildEasel() {
  const kit = new Kit(101);
  const beam = (from: Vec, to: Vec, width: number, depth: number, place = BEECH) => { const { length, at, turn } = between(from, to); kit.board([width, length, depth], { at, turn, radius: 0.007, grain: 'y', ...place }); };
  // Two front legs, the mast between them, and the leg behind.
  const headY = 2.0;
  for (const s of [-1, 1]) { beam([s * legs.x, 0.004, legs.z], [s * legs.topX, headY + 0.03, lean(headY + 0.03)], 0.052, 0.034); kit.add('matte', new BoxGeometry(0.058, 0.02, 0.04), { at: [s * legs.x, 0.01, legs.z], tint: PALETTE.ink }); }
  beam([0, bar - 0.04, lean(bar)], [0, H, lean(H)], 0.062, 0.024, DEEP); beam([0, 0.004, back.z], [0, back.topY, back.topZ], 0.052, 0.03); kit.add('matte', new BoxGeometry(0.058, 0.02, 0.04), { at: [0, 0.01, back.z], tint: PALETTE.ink });
  const tilt: Vec = [-TILT, 0, 0];
  kit.board([0.34, 0.075, 0.05], { at: [0, headY, lean(headY)], turn: tilt, radius: 0.012, smooth: 2, ...BEECH }); kit.board([(legs.x - (legs.x - legs.topX) * (bar / headY)) * 2, 0.056, 0.026], { at: [0, bar, lean(bar)], turn: tilt, radius: 0.007, ...BEECH });
  for (const s of [-1, 1]) { kit.add('metal', disc(0.011, 0.006, 12), { at: [s * 0.115, headY, lean(headY) + 0.026], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass }); kit.add('metal', disc(0.011, 0.006, 12), { at: [s * 0.372, bar, lean(bar) + 0.02], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass }); }
  kit.add('metal', new BoxGeometry(0.05, 0.05, 0.05), { at: [0, back.topY - 0.03, -0.112], tint: PALETTE.brass }); // hinge
  const slope = back.z + (back.topZ - back.z) * (bar / back.topY); kit.add('metal', cord([[0, bar, lean(bar) - 0.012], [0, bar - 0.09, slope * 0.35], [0, bar - 0.1, slope * 0.65], [0, bar, slope + 0.016]], 0.0042, { segments: 18, sides: 5 }), { tint: PALETTE.brass }); // the chain that stops it sliding open
  for (let i = 0; i < 3; i++) kit.add('matte', disc(0.0075, 0.003, 10), { at: [0, 0.58 + i * 0.07, lean(0.58 + i * 0.07) + 0.012], turn: [Math.PI / 2, 0, 0], tint: PALETTE.ink }); // peg holes

  // ── Tray, with a lip along the front and a brass wing nut ──
  kit.board([tray.width, 0.022, tray.depth], { at: [0, tray.y, tray.z], radius: 0.006, smooth: 2, ...BEECH }); kit.board([tray.width, 0.044, 0.014], { at: [0, tray.y + 0.01, tray.z + tray.depth / 2 - 0.005], radius: 0.005, ...DEEP });
  for (const s of [-1, 1]) kit.board([0.014, 0.034, tray.depth - 0.01], { at: [s * (tray.width / 2 - 0.007), tray.y + 0.006, tray.z], radius: 0.005, grain: 'z', ...DEEP });

  // ── Canvas on its stretcher, seen from both sides, held by the clamp above it ──
  const cloth = new BoxGeometry(canvas.width, canvas.height, THICK).translate(0, canvas.height / 2, 0), p = cloth.getAttribute('position'), uv = cloth.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 13, p.getY(i) * 13);
  const held = { at: CANVAS_AT, turn: tilt }; kit.add('cloth', cloth, { ...held, tint: '#f3e2b9' });
  const behind = -THICK / 2 - 0.004; for (const s of [-1, 1]) { kit.wood(new RoundedBoxGeometry(0.05, canvas.height - 0.02, 0.014, 1, 0.004).translate(s * (canvas.width / 2 - 0.035), canvas.height / 2, behind), { ...held, grain: 'y', tint: '#c09a68' }); kit.wood(new RoundedBoxGeometry(canvas.width - 0.12, 0.05, 0.014, 1, 0.004).translate(0, canvas.height / 2 + s * (canvas.height / 2 - 0.035), behind), { ...held, tint: '#c09a68' }); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) kit.add('metal', new BoxGeometry(0.003, 0.009, 0.009).translate(s * (canvas.width / 2 + 0.0005), 0.08 + i * 0.148, 0), { ...held, tint: '#6f6a60' }); // tacks
  const clampY = canvas.height + 0.024; kit.wood(new RoundedBoxGeometry(0.12, 0.044, 0.075, 2, 0.008).translate(0, clampY, -0.008), { ...held, ...DEEP });
  kit.add('metal', disc(0.017, 0.012, 16).rotateX(Math.PI / 2).translate(0, clampY + 0.002, 0.034), { ...held, tint: PALETTE.brass }); kit.add('metal', new RoundedBoxGeometry(0.056, 0.013, 0.006, 1, 0.0025).rotateZ(0.5).translate(0, clampY + 0.002, 0.041), { ...held, tint: PALETTE.brass });

  // ── On the tray: brushes, tubes of paint, and a jar of brushes at the end ──
  const surface = tray.y + 0.011, lipZ = tray.z + 0.04;
  const brush = (at: Vec, turn: Vec, length: number, handle: string, bristle: string) => { // along +y from its handle to its tip
    kit.add('glaze', taper(new CylinderGeometry(1, 1, length, 8).translate(0, length / 2, 0), 0.0062, 0.0035), { at, turn, tint: handle }); kit.add('metal', new CylinderGeometry(0.0074, 0.0064, 0.036, 8).translate(0, length + 0.016, 0), { at, turn, tint: PALETTE.steel });
    kit.add('matte', new CylinderGeometry(0.0025, 0.0074, 0.034, 8).translate(0, length + 0.05, 0), { at, turn, tint: bristle });
  };
  brush([-0.36, surface + 0.0075, lipZ + 0.006], [0, 0.03, -Math.PI / 2], 0.23, '#8c2f1d', '#c99a4e'); brush([0.3, surface + 0.0075, lipZ - 0.012], [0, -0.06, Math.PI / 2], 0.2, '#1f4f5c', '#2f5f49');
  for (const [x, turn, colour] of [[-0.44, 0.2, '#b0381d'], [0.36, -0.25, '#1f4f7a'], [0.14, 0.12, '#c98a1c']] as const) {
    const place = { at: [x, surface + 0.012, lipZ - 0.002] as Vec, turn: [0, turn, 0] as Vec }; kit.add('metal', new RoundedBoxGeometry(0.075, 0.022, 0.026, 1, 0.007), { ...place, tint: '#a9adab' }); kit.add('matte', new BoxGeometry(0.036, 0.0228, 0.0268), { ...place, tint: colour });
    kit.add('matte', disc(0.0085, 0.014, 10).rotateZ(Math.PI / 2).translate(0.044, 0, 0), { ...place, tint: PALETTE.ink });
  }
  const JAR: Vec = [0.48, surface, tray.z - 0.004]; kit.add('glaze', new LatheGeometry([[0, 0], [0.032, 0], [0.036, 0.006], [0.038, 0.05], [0.034, 0.08], [0.037, 0.088], [0.034, 0.09], [0.031, 0.08], [0.03, 0.055], [0, 0.055]].map(([x, y]) => new Vector2(x, y)), 20), { at: JAR, tint: (_, y) => (y > 0.03 && y < 0.052 ? '#e2d2ac' : '#1f4f5c') });
  ([[-0.014, 0.008, 0.16, 0.12, 0.17, '#c9862a', '#7a2f1c'], [0.012, 0.012, -0.12, -0.14, 0.2, '#8c2f1d', '#e2d2ac'], [0.004, -0.014, -0.16, 0.05, 0.15, '#2f5f49', '#c99a4e'], [-0.008, -0.008, 0.02, -0.02, 0.22, '#2b2420', '#1f4f7a']] as const).forEach(([x, z, rx, rz, length, handle, bristle]) => brush([JAR[0] + x, JAR[1] + 0.05, JAR[2] + z], [rx, 0, -rz], length, handle, bristle));

  // ── The palette, hanging by its thumb hole from a hook under the tray ──
  const outline = new Shape(); outline.moveTo(-0.17, 0.0); outline.bezierCurveTo(-0.18, 0.1, -0.07, 0.135, 0.03, 0.128); outline.bezierCurveTo(0.13, 0.12, 0.185, 0.06, 0.178, -0.01); outline.bezierCurveTo(0.172, -0.07, 0.12, -0.06, 0.085, -0.075); outline.bezierCurveTo(0.04, -0.095, 0.03, -0.13, -0.045, -0.125); outline.bezierCurveTo(-0.12, -0.12, -0.165, -0.07, -0.17, 0);
  const thumb = new Path(); thumb.absellipse(0.0, 0.088, 0.024, 0.017, 0, Math.PI * 2, true); outline.holes.push(thumb);
  const hang = { at: [palette.x, palette.y, palette.z] as Vec, turn: [0.06, 0, -0.05] as Vec };
  kit.wood(new ExtrudeGeometry(outline, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 9 }), { ...hang, tint: '#b07a44' });
  ([[-0.12, 0.045, '#b0381d'], [-0.135, -0.015, '#c98a1c'], [-0.1, -0.07, '#e5d5ae'], [-0.045, -0.092, '#2f5f49'], [0.055, 0.095, '#7a2f1c'], [0.115, 0.06, '#1f4f7a'], [0.13, 0.0, '#1d6a72']] as const).forEach(([x, y, tint], i) => kit.add('glaze', new SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.021 - (i % 3) * 0.003, 0.016 + (i % 2) * 0.003, 0.009).translate(x, y, 0.0078), { ...hang, tint }));
  kit.add('metal', cord([[palette.x + 0.004, tray.y - 0.006, palette.z - 0.022], [palette.x + 0.004, 0.72, palette.z - 0.014], [palette.x + 0.004, 0.685, palette.z - 0.004], [palette.x + 0.004, 0.684, palette.z + 0.016], [palette.x + 0.004, 0.7, palette.z + 0.02]], 0.0038, { segments: 16, sides: 6 }), { tint: PALETTE.brass });

  // ── A paint rag over the lip ──
  const rag = new BoxGeometry(0.12, 0.004, 0.2, 8, 1, 24), ruv = rag.getAttribute('uv'), rp = rag.getAttribute('position'); for (let i = 0; i < rp.count; i++) ruv.setXY(i, rp.getX(i) * 9, rp.getZ(i) * 9);
  reshape(rag, (x, y, z) => { const fold = 0.007 * Math.sin(x * 75 + z * 9); if (z < 0) return [x, y + fold * 0.4 + 0.008, z * 0.4]; const w = Math.min(1, z / 0.1); return [x * (1 - w * 0.22), -Math.max(0, z - 0.012) * 1.25 + y + 0.008, 0.004 + Math.min(z, 0.012) + fold + y]; });
  kit.add('cloth', rag, { at: [0.33, tray.y + 0.032, tray.z + tray.depth / 2 - 0.001], tint: (_, y) => ((y < -0.055 && y > -0.066) || (y < -0.074 && y > -0.082) ? '#8c2f1d' : '#cdbf9f') });
  return kit.build();
}

let parts: ReturnType<typeof buildEasel> | undefined;
const easelParts = () => (parts ??= buildEasel());
const HITS: { min: Vec; max: Vec }[] = [
  { min: [-canvas.width / 2, tray.y + 0.03, -0.1], max: [canvas.width / 2, H - 0.1, 0.04] }, { min: [-tray.width / 2, tray.y - 0.03, -0.01], max: [tray.width / 2, tray.y + 0.09, 0.17] },
  { min: [-legs.x, 0, 0], max: [legs.x, tray.y - 0.03, 0.08] }, { min: [palette.x - 0.18, palette.y - 0.13, 0.08], max: [palette.x + 0.18, palette.y + 0.13, 0.2] },
];

export function Easel({ onSelect }: { onSelect: (id: Section) => void }) {
  const pieces = useMemo(easelParts, []);
  const { hover, bind } = useHover();
  const picture = useMemo(() => existingImage(artwork.find(a => existingImage(a.image))?.image), []);
  const art = useSafeTexture(picture); const image = art?.image as { width: number; height: number } | undefined;
  const fit = useMemo((): [number, number] => { const w = canvas.width - 0.02, h = canvas.height - 0.02; if (!image) return [w, h]; const a = image.width / image.height; return a > w / h ? [w, w / a] : [h * a, h]; }, [image]); // whole picture, never stretched
  return <group position={[EASEL.x, 0, EASEL.z]} onClick={e => { e.stopPropagation(); onSelect('artwork'); }} {...bind}>
    <group rotation={[0, EASEL.yaw, 0]}>
      <Assembled pieces={pieces} shadowless={['metal', 'matte', 'glaze']} />
      {art && <group position={CANVAS_AT} rotation={[-TILT, 0, 0]}><mesh position={[0, canvas.height / 2, THICK / 2 + 0.002]} receiveShadow><planeGeometry args={fit} /><meshStandardMaterial map={art} roughness={0.85} /></mesh></group>}
      {HITS.map((h, i) => <HitBox key={i} {...h} />)}
    </group>
    {hover && <SceneLabel position={[0, 0.5, 0]}><div className="tooltip-label">My creative corner</div></SceneLabel>}
  </group>;
}
