// The music corner, built in code: a walnut record console with a cane door and a row of LPs, and a
// turntable with a grooved record, a tonearm that swings onto it, and brass controls. The sleeves are
// plain decoration; the real collection is in src/content/music.ts and opens when the player is clicked.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, CircleGeometry, ConeGeometry, CylinderGeometry, type Group, LatheGeometry, SRGBColorSpace, TorusGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { existingImage } from '@/content/media';
import { music, smallCover } from '@/content/music';
import type { Section } from '@/content/room';
import { RECORDS } from '@/lib/furniture-shapes';
import { useMusicPlayer } from '@/lib/music-player';
import { useHover, useSafeTexture } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cord, disc, HitBox, Kit, knob, type MaterialName, PALETTE, taper, type Vec } from './kit';
import { seeded } from './textures';

const { width: W, depth: D, height: H, leg: LEG, player } = RECORDS;
const FRAME = { tint: '#6f432b' }, DARK = { tint: '#432819' };

function buildConsole() {
  const kit = new Kit(81), T = 0.034, inside = H - LEG - T * 2, middle = LEG + T + inside / 2, front = D / 2;
  // Splayed legs with brass feet.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const at: Vec = [sx * (W / 2 - 0.09), 0, sz * (D / 2 - 0.08)], turn: Vec = [-sz * 0.12, 0, sx * 0.12];
    kit.wood(taper(new CylinderGeometry(1, 1, LEG + 0.02, 14).translate(0, (LEG + 0.02) / 2, 0), 0.03, 0.019), { at, turn, grain: 'y', ...DARK });
    kit.add('metal', taper(new CylinderGeometry(1, 1, 0.036, 14).translate(0, 0.018, 0), 0.0225, 0.0205), { at, turn, tint: PALETTE.brass });
  }
  // Case: top, bottom and sides, a back, and the divider between the records and the cupboard.
  const DIV = 0.075;
  kit.board([W, T, D], { at: [0, H - T / 2, 0], radius: 0.012, smooth: 2, ...FRAME }); kit.board([W, T, D], { at: [0, LEG + T / 2, 0], radius: 0.012, smooth: 2, ...FRAME });
  for (const s of [-1, 1]) kit.board([T, inside + 0.01, D - 0.004], { at: [s * (W - T) / 2, middle, 0], radius: 0.008, grain: 'y', ...FRAME });
  kit.board([W - T, inside, 0.014], { at: [0, middle, -front + 0.012], ...DARK }); kit.board([T * 0.8, inside, D - 0.06], { at: [DIV, middle, -0.006], grain: 'y', ...FRAME });
  kit.board([W - 0.1, 0.03, 0.02], { at: [0, LEG - 0.012, front - 0.05], radius: 0.006, ...DARK });
  // Cupboard door: woven cane in a walnut frame, with a brass knob. It closes over the edge of the divider.
  const dl = DIV - T * 0.4 + 0.004, dr = W / 2 - T - 0.004, dw = dr - dl, dx = (dl + dr) / 2, S = 0.05, dz = front - 0.014;
  for (const s of [-1, 1]) { kit.board([S, inside - 0.008, 0.024], { at: [dx + s * (dw - S) / 2, middle, dz], radius: 0.006, ...FRAME }); kit.board([dw - S * 2 + 0.01, S, 0.022], { at: [dx, middle + s * (inside - 0.008 - S) / 2, dz], radius: 0.006, ...FRAME }); }
  const cane = new BoxGeometry(dw - S * 2 + 0.01, inside - S * 2, 0.008), uv = cane.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.1, uv.getY(i) * 1.75);
  kit.add('cloth', cane, { at: [dx, middle, dz - 0.004], tint: '#c08a40' });
  kit.add('metal', knob(0.017, 14), { at: [dl + S / 2, middle + 0.04, front - 0.004], tint: PALETTE.brass });
  // LPs, spines out; the last few have slumped against the rest, and one is half pulled out.
  const random = seeded(83), COLOURS = ['#22503c', '#b0451f', '#1f3f55', '#d6b77c', '#6d1f26', '#c58a22', '#2b2420', '#3d6f6c', '#8b2f22', '#e0cfa6', '#39305a', '#7a4a26'], SIZE = 0.545, y0 = LEG + T;
  let x = -W / 2 + T + 0.006, last = '';
  for (let i = 0; i < 28; i++) {
    let colour = COLOURS[Math.floor(random() * COLOURS.length)]!; while (colour === last) colour = COLOURS[Math.floor(random() * COLOURS.length)]!; last = colour;
    const thick = 0.0105 + random() * 0.0085, lean = i > 23 ? 0.055 + (i - 24) * 0.012 : 0; if (x + thick + SIZE * Math.sin(lean) > DIV - T * 0.4) break;
    const z = front - 0.035 - SIZE / 2 + (i === 15 ? 0.055 : random() * 0.012), at: Vec = [x + thick / 2 + (lean ? SIZE * Math.sin(lean) : 0), y0, z], turn: Vec = [0, 0, lean];
    kit.add('matte', new BoxGeometry(thick, SIZE, SIZE).translate(0, SIZE / 2, 0), { at, turn, tint: colour });
    if (i % 3 !== 1) kit.add('matte', new BoxGeometry(thick * 1.01, 0.05 + random() * 0.16, 0.002).translate(0, 0.12 + random() * 0.26, SIZE / 2), { at, turn, tint: i % 2 ? '#e8d9b4' : '#c9a052' });
    x += thick + 0.0012;
  }
  return kit.build();
}

/** The turntable's still parts, measured from the middle of its plinth (0.07 above the console). */
const REST: Vec = [0.3, 0.1, -0.22]; // where the tonearm pivots
function buildPlinth() {
  const kit = new Kit(87), { width: w, depth: d } = player;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add('matte', disc(0.03, 0.014, 14), { at: [sx * (w / 2 - 0.07), -0.063, sz * (d / 2 - 0.07)], tint: PALETTE.ink });
  kit.board([w, 0.114, d], { at: [0, 0.0, 0], radius: 0.02, smooth: 3, tint: '#a06a35' });
  kit.add('glaze', new RoundedBoxGeometry(w - 0.045, 0.014, d - 0.045, 2, 0.006), { at: [0, 0.059, 0], tint: '#d3bb8a' });
  kit.add('metal', new TorusGeometry(0.292, 0.0035, 5, 48).rotateX(Math.PI / 2), { at: [-0.1, 0.067, 0], tint: PALETTE.brass }); // a brass line round the platter
  // Tonearm base and the little fork the arm rests in.
  kit.add('metal', new LatheGeometry([[0, 0], [0.05, 0], [0.05, 0.006], [0.034, 0.014], [0.026, 0.036], [0, 0.036]].map(([x, y]) => new Vector2(x, y)), 24), { at: [REST[0], 0.066, REST[2]], tint: PALETTE.steel });
  kit.add('metal', disc(0.0055, 0.05, 10), { at: [0.277, 0.09, 0.055], tint: PALETTE.brass }); kit.add('matte', new RoundedBoxGeometry(0.03, 0.008, 0.012, 1, 0.003), { at: [0.277, 0.117, 0.055], tint: PALETTE.ink });
  // Speed knob, start button, a slider, and an adapter for singles.
  kit.add('metal', disc(0.03, 0.018, 28), { at: [0.355, 0.074, 0.205], tint: PALETTE.brass }); kit.add('metal', disc(0.022, 0.026, 28), { at: [0.355, 0.076, 0.205], tint: PALETTE.steel }); kit.add('matte', new BoxGeometry(0.004, 0.003, 0.02), { at: [0.355, 0.0895, 0.193], tint: PALETTE.ink });
  kit.add('glaze', disc(0.0165, 0.012, 20), { at: [0.273, 0.071, 0.24], tint: '#b0381d' });
  kit.add('matte', new BoxGeometry(0.008, 0.002, 0.13), { at: [0.38, 0.0665, 0.05], tint: PALETTE.ink }); kit.add('metal', new RoundedBoxGeometry(0.026, 0.012, 0.018, 1, 0.004), { at: [0.38, 0.072, 0.07], tint: PALETTE.steel });
  kit.add('metal', new LatheGeometry([[0, 0], [0.026, 0], [0.026, 0.008], [0.016, 0.014], [0.005, 0.016], [0, 0.01]].map(([x, y]) => new Vector2(x, y)), 20), { at: [-0.365, 0.066, -0.215], tint: PALETTE.brass });
  return kit.build();
}

/** Everything that turns: the platter with its strobe dots, and the record, whose ridges catch the light like grooves. */
const LABEL = 0.078, TOP = 0.0148;
function buildRecord() {
  const kit = new Kit(89);
  kit.add('metal', new CylinderGeometry(0.284, 0.28, 0.02, 48), { at: [0, -0.003, 0], tint: PALETTE.steel });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; kit.add('metal', new BoxGeometry(0.014, 0.008, 0.004), { at: [Math.sin(a) * 0.2825, -0.002, Math.cos(a) * 0.2825], turn: [0, a, 0], tint: '#4a4a46' }); }
  kit.add('metal', disc(0.0045, 0.03, 10), { at: [0, 0.02, 0], tint: PALETTE.steel });
  const profile: [number, number][] = [[0.27, 0.007], [0.2715, 0.0105], [0.268, 0.0138], [0.262, 0.0132]]; const bands = [[0.257, 0.205], [0.2, 0.158], [0.153, 0.106]];
  for (const [from, to] of bands) { const n = 7; for (let i = 0; i <= n; i++) profile.push([from! + ((to! - from!) * i) / n, 0.0131 + (i % 2 ? 0.0011 : 0)]); }
  profile.push([0.1, 0.0131], [0.082, 0.0131], [0.08, 0.0142], [0.02, 0.0142], [0, 0.0142]);
  kit.add('glaze', new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 52), { tint: '#131416' });
  return kit.build();
}

/** The arm, from its pivot along +z to the cartridge. It swings about its own y. */
function buildArm() {
  const kit = new Kit(91), STEEL = { tint: '#aeb4b2' };
  kit.add('metal', disc(0.0185, 0.05, 18), { at: [0, 0.018, 0], ...STEEL }); kit.add('metal', new TorusGeometry(0.0235, 0.005, 6, 22), { at: [0, 0.03, 0], ...STEEL });
  kit.add('metal', cord([[0, 0.03, -0.09], [0, 0.03, 0], [0, 0.03, 0.12], [-0.026, 0.029, 0.23], [-0.02, 0.026, 0.33], [-0.046, 0.02, 0.39]], 0.0068, { segments: 28, sides: 8 }), STEEL);
  kit.add('metal', disc(0.027, 0.046, 22), { at: [0, 0.03, -0.074], turn: [Math.PI / 2, 0, 0], tint: '#35332f' }); kit.add('metal', disc(0.0275, 0.006, 22), { at: [0, 0.03, -0.052], turn: [Math.PI / 2, 0, 0], tint: PALETTE.brass });
  kit.add('metal', new RoundedBoxGeometry(0.036, 0.009, 0.066, 1, 0.004), { at: [-0.054, 0.0165, 0.422], turn: [0.06, -0.2, 0], tint: '#35332f' });
  kit.add('matte', new RoundedBoxGeometry(0.024, 0.013, 0.036, 1, 0.003), { at: [-0.055, 0.0065, 0.424], turn: [0.06, -0.2, 0], tint: '#b0451f' });
  kit.add('metal', new ConeGeometry(0.0035, 0.008, 6), { at: [-0.057, -0.002, 0.436], turn: [Math.PI, 0, 0], ...STEEL }); // the stylus
  kit.add('metal', cord([[-0.036, 0.018, 0.436], [-0.024, 0.019, 0.44], [-0.017, 0.027, 0.442]], 0.0022, { segments: 6, sides: 5 }), STEEL); // finger lift
  return kit.build();
}

/** A plain paper label for when no album art is chosen: two colours, so you can see it turning. */
let blankLabel: CanvasTexture | undefined;
function plainLabel() {
  if (blankLabel) return blankLabel;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#b5502a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ead9b4'; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI); g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#2b2420'; g.beginPath(); g.arc(64, 64, 55, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#c9a052'; g.beginPath(); g.arc(64, 64, 17, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2b2420'; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
  }
  blankLabel = new CanvasTexture(c); blankLabel.colorSpace = SRGBColorSpace; return blankLabel;
}

let parts: Record<'console' | 'plinth' | 'record' | 'arm', ReturnType<Kit['build']>> | undefined;
const recordParts = () => (parts ??= { console: buildConsole(), plinth: buildPlinth(), record: buildRecord(), arm: buildArm() });
const label = new CircleGeometry(LABEL, 40).rotateX(-Math.PI / 2);
const SMALL: MaterialName[] = ['metal', 'matte', 'glaze'];
const HIT: { min: Vec; max: Vec } = { min: [-player.width / 2, -0.07, -player.depth / 2], max: [player.width / 2, 0.14, player.depth / 2] };

export function RecordPlayer({ onSelect, reduced }: { onSelect: (id: Section) => void; reduced: boolean }) {
  const { console: cabinet, plinth, record: disk, arm: tonearm } = useMemo(recordParts, []);
  const { index, current, playing } = useMusicPlayer();
  const art = useSafeTexture(existingImage(smallCover(music[current ?? index]?.albumArt)));
  const record = useRef<Group>(null), arm = useRef<Group>(null);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), k = reduced ? 1 : 1 - Math.exp(-4 * d);
    if (record.current && playing && !reduced) record.current.rotation.y -= d * 3.5; // ≈33⅓ rpm
    if (!arm.current) return; const target = playing ? -0.42 : 0, r = arm.current.rotation;
    r.y += (target - r.y) * k; const lowered = playing && Math.abs(target - r.y) < 0.04; r.x += ((lowered ? 0 : -0.028) - r.x) * k; // the needle comes down once it is over the record
  });
  const { hover, bind } = useHover();
  return <group position={[RECORDS.x, 0, RECORDS.z]}>
    <Assembled pieces={cabinet} shadowless={SMALL} />
    <group position={[0, H + 0.07, 0]} onClick={e => { e.stopPropagation(); onSelect('music'); }} {...bind}>
      <Assembled pieces={plinth} shadowless={SMALL} />
      <group ref={record} position={[-0.1, 0.08, 0]}><Assembled pieces={disk} shadowless={SMALL} /><mesh geometry={label} position={[0, TOP, 0]} receiveShadow><meshStandardMaterial map={art ?? plainLabel()} roughness={0.8} /></mesh></group>
      <group ref={arm} position={REST} rotation={[-0.028, 0, 0]}><Assembled pieces={tonearm} /></group>
      <HitBox {...HIT} />
      {hover && <SceneLabel position={[0, 0.5, 0]}><div className="tooltip-label">On the turntable</div></SceneLabel>}
    </group>
  </group>;
}
