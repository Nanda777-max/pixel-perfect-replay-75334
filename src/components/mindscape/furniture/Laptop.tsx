// The laptop, built in code: a slim aluminium shell with a full keyboard, a trackpad and a lit screen
// showing public/images/laptop-lock.jpg. Clicking it opens the projects. The stickers are plain decoration.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, ExtrudeGeometry, type Group, Shape } from 'three';
import { withBase } from '@/content/media';
import type { Section } from '@/content/room';
import { useHover, useSafeTexture } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cutout, disc, HitBox, Kit, PALETTE, type Vec } from './kit';

const W = 0.92, DEEP = 0.6, LID = 0.6, THICK = 0.03, HEIGHT = 0.58;
/** The hinge line, and how far the lid leans back from upright. */
const HINGE: Vec = [0, THICK + 0.002, -0.172], OPEN = -0.424, MIDDLE = HINGE[2] + DEEP / 2;
const SCREEN = { width: 0.86, height: 0.484, y: 0.33 };
const SHELL = { tint: '#8f9597' }, KEY = { tint: '#2d2e2f' }, WELL = { tint: '#111213' };

/** A flat plate with rounded corners and a softened edge, facing +z, its middle at the origin. */
function plate(width: number, height: number, thickness: number, corner: number, bevel = 0.003) {
  const w = width / 2 - bevel, h = height / 2 - bevel, s = new Shape(); const q = Math.PI / 2;
  s.moveTo(-w + corner, -h); s.lineTo(w - corner, -h); s.absarc(w - corner, -h + corner, corner, -q, 0, false); s.lineTo(w, h - corner); s.absarc(w - corner, h - corner, corner, 0, q, false); s.lineTo(-w + corner, h); s.absarc(-w + corner, h - corner, corner, q, Math.PI, false); s.lineTo(-w, -h + corner); s.absarc(-w + corner, -h + corner, corner, Math.PI, q * 3, false);
  return new ExtrudeGeometry(s, { depth: thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -thickness / 2 + bevel);
}

/** Key widths, row by row from the back; each row is 14.5 keys wide. */
const ones = (n: number) => Array.from({ length: n }, () => 1);
const ROWS = [[1.5, ...ones(13)], [...ones(13), 1.5], [1.5, ...ones(13)], [1.8, ...ones(11), 1.7], [2.3, ...ones(10), 2.2], [1, 1, 1, 1.25, 5.5, 1.25, 1, 1.5, 1]];

function buildLaptop() {
  const kit = new Kit(107), flat: Vec = [-Math.PI / 2, 0, 0];
  // ── The body: shell, keyboard, trackpad, speaker slots, ports and rubber feet ──
  kit.add('metal', plate(W, DEEP, THICK - 0.006, 0.03, 0.005), { at: [0, 0.006 + (THICK - 0.006) / 2, MIDDLE], turn: flat, ...SHELL });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add('matte', disc(0.016, 0.008, 12), { at: [sx * (W / 2 - 0.06), 0.004, MIDDLE + sz * (DEEP / 2 - 0.06)], ...WELL });
  const UNIT = 0.0535, GAP = 0.0065, backEdge = HINGE[2] + 0.062, rowsDeep = UNIT * 5.55;
  kit.add('matte', plate(UNIT * 14.5 + 0.018, rowsDeep + 0.014, 0.004, 0.012, 0.001), { at: [0, THICK - 0.0008, backEdge + rowsDeep / 2 - GAP / 2], turn: flat, ...WELL });
  let z = backEdge;
  ROWS.forEach((row, r) => { const deep = UNIT * (r ? 1 : 0.55); let x = -UNIT * 7.25; for (const k of row) { kit.add('matte', new BoxGeometry(k * UNIT - GAP, 0.007, deep - GAP), { at: [x + (k * UNIT) / 2, THICK + 0.0035, z + deep / 2], tint: (r === 1 && k > 1) || (r === 0 && k > 1) ? '#8c3a20' : KEY.tint }); x += k * UNIT; } z += deep; });
  kit.add('matte', plate(0.312, 0.172, 0.003, 0.014, 0.001), { at: [0, THICK - 0.0008, MIDDLE + DEEP / 2 - 0.113], turn: flat, tint: '#54595b' }); kit.add('metal', plate(0.306, 0.166, 0.016, 0.012, 0.001), { at: [0, THICK - 0.0066, MIDDLE + DEEP / 2 - 0.113], turn: flat, tint: '#7f8587' });
  kit.add('matte', new BoxGeometry(0.15, 0.006, 0.006), { at: [0, THICK - 0.003, MIDDLE + DEEP / 2 - 0.002], tint: '#3c4042' }); // the notch you open it by
  for (const [s, at, wide] of [[-1, -0.1, 0.026], [-1, -0.055, 0.026], [-1, -0.005, 0.014], [1, -0.1, 0.036], [1, -0.05, 0.022]] as const) kit.add('matte', new BoxGeometry(0.003, 0.008, wide), { at: [s * W / 2, 0.018, MIDDLE - 0.12 + at], ...WELL });
  // ── The lid, hinged at the back ──
  const lid = { at: HINGE, turn: [OPEN, 0, 0] as Vec };
  kit.add('matte', disc(0.0105, W - 0.16, 12).rotateZ(Math.PI / 2), { at: [0, HINGE[1] - 0.001, HINGE[2] - 0.004], ...WELL });
  kit.add('metal', plate(W, LID, 0.013, 0.03).translate(0, LID / 2, -0.0065), { ...lid, ...SHELL }); kit.add('glaze', plate(W - 0.014, LID - 0.014, 0.003, 0.025, 0.001).translate(0, LID / 2, 0.0005), { ...lid, ...WELL });
  kit.add('glaze', disc(0.0042, 0.002, 12).rotateX(Math.PI / 2).translate(0, LID - 0.019, 0.0022), { ...lid, tint: '#24425a' }); // webcam
  // ── Stickers on the back of the lid: a sun, a leaf and a stripe of colours ──
  const back = (g: ReturnType<typeof cutout>, x: number, y: number, turn: number) => g.rotateZ(turn).rotateY(Math.PI).translate(x, y, -0.0131);
  kit.add('matte', back(cutout(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 0.062 : 0.046; return [Math.sin(a) * r, Math.cos(a) * r]; }), 0.0006), 0.27, 0.42, 0.1), { ...lid, tint: PALETTE.mustard }); kit.add('matte', back(cutout(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.sin(a) * 0.034, Math.cos(a) * 0.034]; }), 0.0012), 0.27, 0.42, 0), { ...lid, tint: '#b0451f' });
  const leaf = Array.from({ length: 18 }, (_, i): [number, number] => { const t = i < 9 ? i / 9 : (18 - i) / 9; return [(i < 9 ? 1 : -1) * 0.036 * Math.sin(Math.PI * t) ** 0.8, 0.13 * t - 0.065]; });
  kit.add('matte', back(cutout(leaf, 0.0006), -0.28, 0.2, 0.6), { ...lid, tint: PALETTE.pitchGreen }); kit.add('matte', back(cutout([[-0.0016, -0.075], [0.0016, -0.075], [0.0006, 0.05], [-0.0006, 0.05]], 0.0011), -0.28, 0.2, 0.6), { ...lid, tint: '#dfe8c8' });
  ['#1f4f7a', '#e2d2ac', '#b0451f'].forEach((tint, i) => kit.add('matte', back(cutout([[-0.055, -0.008], [0.055, -0.008], [0.055, 0.008], [-0.055, 0.008]], 0.0006).translate(0, (i - 1) * 0.016, 0), 0.2, 0.2, -0.14), { ...lid, tint }));
  return kit.build();
}

let parts: ReturnType<typeof buildLaptop> | undefined;
const laptopParts = () => (parts ??= buildLaptop());
const BASE_HIT: { min: Vec; max: Vec } = { min: [-W / 2, 0, HINGE[2]], max: [W / 2, THICK + 0.012, HINGE[2] + DEEP] }, LID_HIT: { min: Vec; max: Vec } = { min: [-W / 2, 0, -0.016], max: [W / 2, LID, 0.004] };

export function Laptop({ position, rotation, onSelect }: { position: Vec; rotation: number; onSelect: (id: Section) => void }) {
  const pieces = useMemo(laptopParts, []);
  const screen = useSafeTexture(withBase('/images/laptop-lock.jpg'));
  const { hover, bind } = useHover(); const lift = useRef<Group>(null);
  useFrame((_, dt) => { if (lift.current) lift.current.position.y += ((hover ? 0.03 : 0) - lift.current.position.y) * (1 - Math.exp(-10 * Math.min(dt, 0.05))); });
  return <group position={position} rotation={[0, rotation, 0]} onClick={e => { e.stopPropagation(); onSelect('projects'); }} {...bind}>
    <group ref={lift}>
      <Assembled pieces={pieces} shadowless={['matte', 'glaze']} />
      <HitBox {...BASE_HIT} />
      <group position={HINGE} rotation={[OPEN, 0, 0]}>
        <HitBox {...LID_HIT} />
        <mesh position={[0, SCREEN.y, 0.004]} renderOrder={1}>
          {/* The key makes a fresh material once the picture arrives: one compiled without a picture never shows it. */}
          <planeGeometry args={[SCREEN.width, SCREEN.height]} /><meshBasicMaterial key={screen ? 'picture' : 'blank'} map={screen} color={screen ? '#ffffff' : '#1d2f2a'} toneMapped={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </group>
    </group>
    {hover && <SceneLabel position={[0, HEIGHT + 0.15, 0]}><div className="tooltip-label">Things I’ve built — open my workspace</div></SceneLabel>}
  </group>;
}
