// The workshop: rounded boards, turned parts and the shared materials the furniture is made from.
// Every part is painted with its own tint, then all parts of one material are merged into a single
// mesh, so a piece with dozens of parts costs only a few draw calls.
import { useMemo } from 'react';
import { BoxGeometry, BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, MeshStandardMaterial, Quaternion, Shape, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clothTextures, leatherGrain, seeded, woodTextures, writingLeather } from './textures';

export type Vec = [number, number, number];
type Axis = 'x' | 'y' | 'z';

/** Stains, cloths and metals. The mahogany matches the bookshelf; the green matches the pitch rug. */
export const PALETTE = {
  walnut: '#7e4f33', walnutDark: '#573524', maple: '#d6ab7a', mahogany: '#6b2a1c', pitchGreen: '#3d7354',
  brass: '#d8a648', steel: '#c3c8c6', ink: '#2b2420',
  terracotta: '#bd5f3e', mustard: '#d59b35', cork: '#b98a58', cream: '#f0e4ca', rose: '#d99a8b',
} as const;

const make = {
  wood: () => { const t = woodTextures(); return new MeshStandardMaterial({ vertexColors: true, map: t.map, bumpMap: t.surface, bumpScale: 0.6, roughnessMap: t.surface, roughness: 1, metalness: 0 }); },
  metal: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.62, envMapIntensity: 1.5 }),
  matte: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  cloth: () => { const t = clothTextures(); return new MeshStandardMaterial({ vertexColors: true, map: t.map, bumpMap: t.bump, bumpScale: 0.7, roughness: 0.95, metalness: 0 }); },
  leather: () => new MeshStandardMaterial({ vertexColors: true, bumpMap: leatherGrain(), bumpScale: 0.7, roughness: 0.5, metalness: 0 }),
  glaze: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0 }),
  writingLeather: () => { const grain = leatherGrain().clone(); grain.repeat.set(7, 3.5); return new MeshStandardMaterial({ map: writingLeather(), bumpMap: grain, bumpScale: 0.5, roughness: 0.64, metalness: 0 }); },
};
export type MaterialName = keyof typeof make;
const materials = new Map<MaterialName, MeshStandardMaterial>();
/** One material per surface for the whole room. */
export function material(name: MaterialName) {
  let m = materials.get(name); if (!m) { m = make[name](); m.name = name; materials.set(name, m); }
  return m;
}

/** One colour for the whole part, or a function giving each triangle its own (from its centre, before moving). */
type Tint = string | ((x: number, y: number, z: number) => string);
interface Placement { at?: Vec; turn?: Vec; tint?: Tint }
interface WoodPlacement extends Placement { /** The direction the grain runs, before `turn`. */ grain?: Axis }

/** How far one repeat of the wood texture stretches along and across the grain. */
const ALONG = 1.5, ACROSS = 0.46;
const AXES: Axis[] = ['x', 'y', 'z'];
const tmpColour = new Color(), tmpMatrix = new Matrix4(), tmpEuler = new Euler(), tmpTurn = new Quaternion(), tmpAt = new Vector3(), ONE = new Vector3(1, 1, 1);

/** Collects the parts of one piece of furniture and merges them by material. */
export class Kit {
  private parts = new Map<MaterialName, BufferGeometry[]>();
  private random: () => number;
  constructor(seed: number) { this.random = seeded(seed); }

  /** Adds any geometry: painted with `tint`, turned, then moved into place. */
  add(name: MaterialName, geometry: BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], tint = '#ffffff' }: Placement = {}, vary = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
    const p = g.getAttribute('position'), n = p.count; const shade = 1 + (this.random() - 0.5) * vary; const colours = new Float32Array(n * 3);
    const paint = (colour: string) => tmpColour.set(colour).multiplyScalar(shade); if (typeof tint === 'string') paint(tint);
    for (let i = 0; i < n; i++) {
      if (typeof tint !== 'string' && i % 3 === 0) paint(tint((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3));
      tmpColour.toArray(colours, i * 3);
    }
    g.setAttribute('color', new BufferAttribute(colours, 3));
    g.applyMatrix4(tmpMatrix.compose(tmpAt.set(...at), tmpTurn.setFromEuler(tmpEuler.set(...turn)), ONE));
    const list = this.parts.get(name); if (list) list.push(g); else this.parts.set(name, [g]);
    return this;
  }

  /** Wraps the wood grain around a part in real units, starting somewhere different on every board. */
  wood(geometry: BufferGeometry, { grain = 'x', tint = PALETTE.walnut, ...place }: WoodPlacement = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry; const p = g.getAttribute('position'); const uv = new Float32Array(p.count * 2);
    const du = this.random(), dv = this.random(); const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c);
      // Look at each triangle from the side it faces most: the grain goes along u, the other edge across it.
      const facing = AXES.reduce((m, k) => (Math.abs(b[k]) > Math.abs(b[m]) ? k : m), 'x' as Axis);
      const [first, second] = AXES.filter(k => k !== facing) as [Axis, Axis];
      const end = facing === grain; const along = end ? first : grain, across = end ? second : first === grain ? second : first;
      for (let j = i; j < i + 3; j++) { a.fromBufferAttribute(p, j); uv[j * 2] = a[along] / (end ? ACROSS : ALONG) + du; uv[j * 2 + 1] = a[across] / ACROSS + dv; }
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    return this.add('wood', g, { ...place, tint }, 0.16);
  }

  /** A board with softened edges. */
  board(size: Vec, place: WoodPlacement & { radius?: number; smooth?: number } = {}) {
    const { radius = 0.01, smooth = 1, ...rest } = place;
    const longest = AXES[size.indexOf(Math.max(...size))] ?? 'x';
    return this.wood(new RoundedBoxGeometry(...size, smooth, radius), { grain: longest, ...rest });
  }

  /** The merged geometry for each material used. */
  build() {
    const out: { name: MaterialName; geometry: BufferGeometry }[] = [];
    for (const [name, list] of this.parts) { const geometry = mergeGeometries(list); if (geometry) { geometry.computeBoundingSphere(); out.push({ name, geometry }); } list.forEach(g => g.dispose()); }
    this.parts.clear();
    return out;
  }
}
export type Pieces = ReturnType<Kit['build']>;

/** Narrows (or widens) a part evenly from its top to its foot. */
export function taper(g: BufferGeometry, top: number, foot: number) {
  g.computeBoundingBox(); const { min, max } = g.boundingBox!; const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = foot + (top - foot) * ((p.getY(i) - min.y) / (max.y - min.y)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  return g;
}

/** A rail seen from the front: `width` × `height`, its lower edge cut away in a shallow arch. */
export function archedRail(width: number, height: number, thickness: number, arch: number) {
  const w = width / 2, h = height / 2, flat = Math.min(0.09, width * 0.12), bevel = 0.006; const s = new Shape();
  s.moveTo(-w, h); s.lineTo(-w, -h); s.lineTo(-w + flat, -h);
  s.bezierCurveTo(-w + flat * 1.9, -h, -w + flat * 1.9, -h + arch, -w + flat * 3.2, -h + arch);
  s.lineTo(w - flat * 3.2, -h + arch); s.bezierCurveTo(w - flat * 1.9, -h + arch, w - flat * 1.9, -h, w - flat, -h);
  s.lineTo(w, -h); s.lineTo(w, h); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8 });
  return g.translate(0, 0, -thickness / 2 + bevel);
}

/**
 * A soft, stuffed shape: `edge` is how much of the thickness is left at the seam, and `corner` how far
 * the corners are pulled in. The seam around the outside stays crisp, like a sewn edge. `ribs` sews it
 * into that many upright channels, on the front only unless `bothSides`.
 */
export function cushion(width: number, height: number, thickness: number, { edge = 0.25, corner = 0.06, segments = 12 as number | [number, number], weave = 14, ribs = 0, bothSides = false } = {}) {
  const [across, up] = typeof segments === 'number' ? [segments, segments] : segments; const g = new BoxGeometry(1, 1, 1, across, up, 1); const p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2; const full = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4)));
    const puff = ribs && (bothSides || p.getZ(i) > 0) ? 0.7 + 0.3 * Math.abs(Math.sin(((x + 1) / 2) * Math.PI * ribs)) ** 0.55 : 1;
    p.setXYZ(i, (x * width / 2) * (1 - corner * y ** 6), (y * height / 2) * (1 - corner * x ** 6), p.getZ(i) * thickness * (edge + (1 - edge) * full) * puff);
    uv.setXY(i, p.getX(i) * weave, p.getY(i) * weave);
  }
  g.computeVertexNormals();
  return g;
}

type Bend = (x: number, y: number, z: number) => Vec;
/** Moves every point of a part, to bend or drape it, and smooths the shading again. */
export function reshape(g: BufferGeometry, bend: Bend) {
  const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals(); return g;
}
/** Piping (or a bent frame) that follows the seam of a cushion of the same size, bent the same way. */
export function rim(width: number, height: number, corner: number, radius: number, bend: Bend = (x, y, z) => [x, y, z], sides = 5) {
  const N = 40; const points = Array.from({ length: N }, (_, i): Vec => {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)); const x = c * k, y = s * k;
    return bend((x * width / 2) * (1 - corner * y ** 6), (y * height / 2) * (1 - corner * x ** 6), 0);
  });
  return cord(points, radius, { closed: true, segments: 64, sides, weave: 12 });
}

/** A tube along a list of points: straps, cords, hooks and piping. */
export function cord(points: Vec[], radius: number, { segments = 24, sides = 6, closed = false, weave = 0 } = {}) {
  const curve = new CatmullRomCurve3(points.map(q => new Vector3(...q)), closed); const g = new TubeGeometry(curve, segments, radius, sides, closed);
  if (weave) { const uv = g.getAttribute('uv'), length = curve.getLength(); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length * weave, uv.getY(i) * radius * 6.3 * weave); }
  return g;
}

/** A flat shape cut from a list of corners, `thickness` deep and facing +z. */
export function cutout(points: [number, number][], thickness: number) {
  return new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: thickness, bevelEnabled: false });
}

/** A turned knob on a round backplate, pointing along +z. */
export const knob = (radius: number, segments = 18) => new LatheGeometry(
  [[0, 0], [1.05, 0], [1.05, 0.1], [0.9, 0.16], [0.42, 0.22], [0.36, 0.55], [0.55, 0.78], [0.92, 0.98], [1, 1.22], [0.88, 1.46], [0.55, 1.6], [0, 1.66]].map(([x, y]) => new Vector2(x! * radius, y! * radius)), segments,
).rotateX(Math.PI / 2);

export const disc = (radius: number, height: number, segments = 24) => new CylinderGeometry(radius, radius, height, segments);

/** Draws a built kit. Clicks and hovers go to simple hit boxes instead (see `HitBox`), so these skip ray tests. */
export const noRay = () => null;
/** `shadowless` names materials whose parts are too small, or too far inside, for their shadows to be seen. */
export function Assembled({ pieces, shadowless = [] }: { pieces: Pieces; shadowless?: readonly MaterialName[] }) {
  return <>{pieces.map(({ name, geometry }) => <mesh key={name} geometry={geometry} material={material(name)} castShadow={!shadowless.includes(name)} receiveShadow raycast={noRay} />)}</>;
}

const unitBox = new BoxGeometry(1, 1, 1);
/** An invisible box that receives clicks and hovers for the detailed model it stands in for. */
export function HitBox({ min, max }: { min: Vec; max: Vec }) {
  const { at, size } = useMemo(() => ({ at: min.map((v, i) => (v + max[i]!) / 2) as Vec, size: min.map((v, i) => max[i]! - v) as Vec }), [min, max]);
  return <mesh geometry={unitBox} position={at} scale={size} visible={false} />;
}
