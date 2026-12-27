// The bookcase itself and the things that share its shelves, built in code: mahogany panels, a moulded cornice,
// a brass picture light, warm strips under each shelf, and a few objects where there is room.
import {
  BoxGeometry, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, type Material, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, PointLight, Shape, SphereGeometry, type BufferGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import along from '@/assets/mahogany-along.webp';
import upright from '@/assets/mahogany-upright.webp';
import { drawWorldMap, loadCountries } from '@/lib/countries';
import type { Shelf } from '@/lib/bookshelf';
import { paint, random, SANS, texture } from './prints';

type Vec = [number, number, number];
export const ROW = 1.27, CASE_DEPTH = 0.82;
const FRONT = CASE_DEPTH / 2;

export function put(group: Group, geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m;
}
export const block = (w: number, h: number, d: number, bevel = 0.012) => new RoundedBoxGeometry(w, h, d, 3, bevel);
const lathe = (points: [number, number][]) => new LatheGeometry(points.map(p => new Vector2(...p)), 56);
const tube = (points: Vec[], r: number, steps = 20) => new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), steps, r, 8);

/** The grain files are see-through, so they are laid over the wood's colour here. */
function wood(grain: string, colour: string, x: number, y: number, roughness = 0.36) {
  const c = paint(1024, 512, g => { g.fillStyle = colour; g.fillRect(0, 0, 1024, 512); }), map = texture(c);
  map.wrapS = map.wrapT = MirroredRepeatWrapping; map.repeat.set(x, y);
  const image = new Image(); image.src = grain;
  image.decode().then(() => { const g = c.getContext('2d')!; g.globalAlpha = 0.8; g.drawImage(image, 0, 0, 1024, 512); g.globalAlpha = 0.25; g.fillStyle = colour; g.fillRect(0, 0, 1024, 512); map.needsUpdate = true; }).catch(() => undefined);
  return new MeshPhysicalMaterial({ map, roughness, clearcoat: 0.22, clearcoatRoughness: 0.3, envMapIntensity: 0.55 });
}
const materials = () => ({
  across: wood(along, '#8a3b22', 1.6, 0.5), up: wood(upright, '#82361f', 0.35, 1), back: wood(upright, '#5c2616', 1.4, 1, 0.7),
  brass: new MeshStandardMaterial({ color: '#d6a850', metalness: 1, roughness: 0.24 }),
  pages: new MeshStandardMaterial({ color: '#f1e6cb', roughness: 0.9, map: texture(paint(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { g.fillStyle = `rgba(120,90,50,${0.1 + random() * 0.2})`; g.fillRect(i, 0, 1, 64); } })) }),
});
export type Materials = ReturnType<typeof materials>;

const plain = (color: string, roughness = 0.8, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const glaze = (color: string) => new MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });

/** Things for the empty part of a shelf: how wide each is, and how to make it, standing on y = 0. */
const THINGS = {
  globe: { wide: 0.62, make(g: Group, { brass }: Materials) {
    const tilt = new Group(); tilt.position.y = 0.44; tilt.rotation.z = -0.4; g.add(tilt); const sea = plain('#7fa9a6', 0.45);
    loadCountries().then(f => { sea.map = texture(drawWorldMap(f)); sea.color.set('#fff'); sea.needsUpdate = true; }).catch(() => undefined);
    put(tilt, new SphereGeometry(0.25, 48, 32), sea).rotation.y = 2.9; put(tilt, new TorusGeometry(0.29, 0.012, 12, 72, Math.PI * 1.12), brass).rotation.z = -Math.PI / 2 - 0.2;
    for (const y of [-0.29, 0.29]) put(tilt, new SphereGeometry(0.02, 16, 12), brass, 0, y); put(g, lathe([[0, 0], [0.17, 0], [0.17, 0.02], [0.1, 0.045], [0.03, 0.07], [0.02, 0.13], [0.018, 0.17]]), brass);
  } },
  pile: { wide: 0.66, make(g: Group, { brass, pages }: Materials) {
    let y = 0; ([['#2f4a3e', 0.62, 0.13, 0.04], ['#8a5230', 0.56, 0.1, -0.09], ['#d8c496', 0.5, 0.12, 0.12]] as const).forEach(([colour, w, h, turn]) => {
      const b = new Group(); b.position.y = y + h / 2; b.rotation.y = turn; g.add(b); put(b, block(w, h, 0.46, 0.02), plain(colour, 0.75)); put(b, new BoxGeometry(w - 0.02, h - 0.032, 0.44), pages, 0.02);
      for (const s of [-1, 1]) put(b, new BoxGeometry(0.01, h + 0.002, 0.464), brass, -w / 2 + 0.05 + s * 0.012).castShadow = false; y += h;
    });
    const mug = glaze('#c8553a'); put(g, lathe([[0, 0], [0.06, 0], [0.085, 0.03], [0.085, 0.12], [0.078, 0.125], [0.074, 0.04], [0, 0.03]]), mug, 0, y); put(g, new CylinderGeometry(0.071, 0.071, 0.01, 32), plain('#3a1d10', 0.2), 0, y + 0.1); put(g, new TorusGeometry(0.036, 0.011, 12, 24), mug, 0.09, y + 0.07);
  } },
  vase: { wide: 0.56, make(g: Group) {
    put(g, lathe([[0, 0], [0.13, 0], [0.2, 0.09], [0.215, 0.22], [0.15, 0.37], [0.075, 0.43], [0.085, 0.48], [0.07, 0.475], [0.06, 0.43]]), glaze('#1f4f57'));
    const stem = plain('#b98b4b'), head = plain('#f3e3c4', 0.9);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, end: Vec = [Math.cos(a) * (0.1 + random() * 0.15), 0.78 + random() * 0.22, Math.sin(a) * 0.12]; put(g, tube([[0, 0.4, 0], [end[0] * 0.35, 0.62, end[2] * 0.4], end], 0.005, 16), stem); put(g, new SphereGeometry(0.036, 12, 10), head, ...end).scale.y = 1.5; }
  } },
  camera: { wide: 0.54, make(g: Group, { brass }: Materials) {
    const c = new Group(); c.position.y = 0.17; c.rotation.y = 0.3; g.add(c); const leather = plain('#2b2320'), silver = plain('#cfcac0', 0.32, 0.9);
    put(c, block(0.46, 0.27, 0.17, 0.025), leather); put(c, block(0.462, 0.075, 0.172, 0.02), silver, 0, 0.13); put(c, block(0.16, 0.05, 0.12), silver, 0.02, 0.19); put(c, new CylinderGeometry(0.028, 0.028, 0.03, 24), brass, -0.16, 0.185);
    for (const [r, R, depth, m, z] of [[0.105, 0.115, 0.1, silver, 0.12], [0.088, 0.088, 0.05, leather, 0.18]] as const) put(c, new CylinderGeometry(r, R, depth, 40), m, 0.03, -0.02, z).rotation.x = Math.PI / 2;
    put(c, new SphereGeometry(0.09, 32, 16, 0, Math.PI * 2, 0, 0.9), new MeshPhysicalMaterial({ color: '#26365a', roughness: 0.04, metalness: 0.3, clearcoat: 1 }), 0.03, -0.02, 0.137).rotation.x = Math.PI / 2;
  } },
  hourglass: { wide: 0.38, make(g: Group, { brass, across }: Materials) {
    const shape: [number, number][] = Array.from({ length: 17 }, (_, i) => [0.03 + 0.115 * Math.abs(i / 8 - 1) ** 1.4, 0.05 + i / 16 * 0.42]);
    const glass = put(g, lathe(shape), new MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: 0.28, roughness: 0.05, clearcoat: 1, side: DoubleSide, depthWrite: false })); glass.castShadow = false;
    for (const y of [0.03, 0.49]) put(g, new CylinderGeometry(0.17, 0.17, 0.045, 40), across, 0, y); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; put(g, new CylinderGeometry(0.012, 0.012, 0.44, 12), brass, Math.cos(a) * 0.145, 0.26, Math.sin(a) * 0.145); }
    const sand = plain('#e0ab57', 1); put(g, new ConeGeometry(0.1, 0.1, 32), sand, 0, 0.105); put(g, new ConeGeometry(0.075, 0.1, 32), sand, 0, 0.35).rotation.x = Math.PI;
  } },
};
type Thing = keyof typeof THINGS;
const SETS: Thing[][] = [['pile', 'globe'], ['vase'], ['camera', 'hourglass'], ['globe', 'vase'], ['pile', 'hourglass']];

/** Builds the case around its shelves. The middle of the bottom shelf is the origin; row 0 is the top one. */
export function buildCase(shelves: (Shelf | null)[], width: number) {
  const g = new Group(), m = materials(), rows = shelves.length, top = rows * ROW, floor = (row: number) => top - (row + 1) * ROW;
  put(g, new BoxGeometry(width, top + 0.1, 0.04), m.back, 0, top / 2, -FRONT); for (let i = -4; i <= 4; i++) put(g, block(0.012, top, 0.012, 0.004), m.back, i * width / 9 + 0.12, top / 2, -FRONT + 0.024);
  for (const s of [-1, 1]) { put(g, block(0.13, top + 0.24, CASE_DEPTH + 0.06), m.up, s * (width / 2 + 0.065), top / 2 - 0.02, 0.01); put(g, block(0.05, top - 0.1, 0.03, 0.01), m.up, s * (width / 2 + 0.065), top / 2, FRONT + 0.05); }
  put(g, block(width + 0.26, 0.07, CASE_DEPTH + 0.02), m.across, 0, top + 0.03);
  shelves.forEach((shelf, row) => {
    const y = floor(row); put(g, block(width, 0.07, CASE_DEPTH + 0.02), m.across, 0, y - 0.035); put(g, block(width, 0.09, 0.035, 0.014), m.across, 0, y - 0.047, FRONT + 0.012);
    if (shelf?.category) put(g, block(1.02, 0.088, 0.012, 0.005), new MeshStandardMaterial({ metalness: 0.35, roughness: 0.36, map: texture(paint(1130, 98, (c, w, h) => {
      const shine = c.createLinearGradient(0, 0, 0, h); shine.addColorStop(0, '#f2d593'); shine.addColorStop(1, '#c4933f'); c.fillStyle = shine; c.fillRect(0, 0, w, h);
      c.fillStyle = '#3a240a'; c.textAlign = 'center'; let size = 64; do c.font = `600 ${size}px ${SANS}`; while (c.measureText(shelf.category!).width > w - 60 && --size > 20); c.fillText(shelf.category!, w / 2, 70);
    })) }), 0, y - 0.047, FRONT + 0.037);
    const light = new PointLight('#ffc27a', 1.05, 2.2, 1.3); light.position.set(0, y + ROW - 0.2, FRONT + 0.06); g.add(light);
    put(g, block(width - 0.3, 0.014, 0.02, 0.005), new MeshBasicMaterial({ color: '#ffdf9e' }), 0, y + ROW - 0.088, FRONT - 0.05).castShadow = false;
    // Objects share out whatever the books leave free.
    const start = shelf ? shelf.end : 0.16, free = shelf ? shelf.free : width - 0.32, chosen: Thing[] = []; let left = free;
    for (const t of SETS[row % SETS.length]!) if (THINGS[t].wide + 0.04 <= left) { chosen.push(t); left -= THINGS[t].wide + 0.04; }
    let x = start - width / 2; const gap = left / Math.max(1, chosen.length);
    for (const t of chosen) { const o = new Group(), { wide, make } = THINGS[t]; o.position.set(x + gap / 2 + wide / 2, y, 0); make(o, m); g.add(o); x += wide + 0.04 + gap; }
  });
  // A stepped cornice, a plinth, and the picture light on its two arms.
  const p = new Shape(); p.moveTo(0, 0); p.lineTo(0.03, 0); p.lineTo(0.03, 0.05); p.quadraticCurveTo(0.04, 0.12, 0.11, 0.14); p.lineTo(0.11, 0.18); p.lineTo(0.15, 0.18); p.lineTo(0.15, 0.25); p.lineTo(0, 0.25);
  const crown = new ExtrudeGeometry(p, { depth: width + 0.36, bevelEnabled: false, curveSegments: 12 }); crown.rotateY(-Math.PI / 2); crown.translate((width + 0.36) / 2, 0, 0);
  const at = crown.attributes['position']!, uv = crown.attributes['uv']!; for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) * 0.35, at.getY(i) * 1.4 + at.getZ(i));
  put(g, crown, m.across, 0, top + 0.06, FRONT + 0.02); put(g, new BoxGeometry(width + 0.36, 0.25, CASE_DEPTH), m.across, 0, top + 0.185, 0.02); put(g, block(width + 0.4, 0.2, CASE_DEPTH + 0.12, 0.02), m.across, 0, -0.17, 0.02);
  for (const x of [-0.55, 0.55]) put(g, tube([[x, top + 0.24, FRONT + 0.12], [x, top + 0.36, FRONT + 0.2], [x, top + 0.36, FRONT + 0.42]], 0.014), m.brass);
  put(g, new CapsuleGeometry(0.05, 1.5, 8, 24), m.brass, 0, top + 0.35, FRONT + 0.45).rotation.z = Math.PI / 2;
  return { group: g, materials: m, top, floor };
}
