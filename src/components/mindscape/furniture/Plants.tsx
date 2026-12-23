// The room's plants, built in code: an areca palm by the window, a Swiss cheese plant, a flowering
// anthurium, a snake plant on the desk, and two trailing pothos. Every leaf is a curved surface with
// its own veins and colouring. All the greenery is one mesh, and the breeze moves it on the graphics
// card, so it costs a single draw call; the pots share the furniture's materials.
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, LatheGeometry, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DESK, POTS, SHELF } from '@/lib/furniture-shapes';
import { Assembled, cord, disc, Kit, noRay, PALETTE, type Vec } from './kit';
import { leafTextures, seeded } from './textures';

// ── The breeze ──
const time = { value: 0 };
let foliage: MeshStandardMaterial | undefined;
function foliageMaterial() {
  if (foliage) return foliage;
  const t = leafTextures(); const m = new MeshStandardMaterial({ vertexColors: true, map: t.map, bumpMap: t.bump, bumpScale: 0.9, roughness: 0.46, metalness: 0, side: DoubleSide });
  m.name = 'foliage';
  m.onBeforeCompile = shader => {
    shader.uniforms['uTime'] = time;
    // sway: x = how far the breeze carries this point, y = how much the leaf flutters, z = its own timing.
    shader.vertexShader = `attribute vec3 sway;\nuniform float uTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float gust = 0.65 + 0.35 * sin(uTime * 0.31 + position.x * 0.6);
      transformed.x += sway.x * gust * (sin(uTime * 1.1 + position.x * 1.3) * 0.6 + sin(uTime * 0.47 + position.z) * 0.4);
      transformed.z += sway.x * gust * 0.7 * sin(uTime * 0.83 + position.z * 1.1 + 1.0);
      transformed.y += sway.y * gust * sin(uTime * 1.9 + sway.z);
      transformed.x += sway.y * gust * 0.5 * sin(uTime * 1.4 + sway.z * 1.7);`);
  };
  m.customProgramCacheKey = () => 'mindscape-foliage';
  return (foliage = m);
}

// ── Leaves and stems ──
type Outline = (s: number) => number;
/** Half-width along a leaf from its base (0) to its tip (1), as a share of `width`. */
const HEART: Outline = s => Math.min(1, 2.35 * (s + 0.012) ** 0.42 * (1 - s) ** 0.8 * (1 - 0.18 * s));
const BLADE: Outline = s => Math.min(1, 1.9 * (s + 0.05) ** 0.45 * (1 - s) ** 0.6);
const SWORD: Outline = s => (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, s * 1.15))) * Math.min(1, (1 - s) * 5) ** 0.6;

interface Leaf {
  at: Vec; /** Compass direction it points in, and its angle above the horizon at the base (radians). */ yaw: number; pitch: number;
  length: number; width: number; outline: Outline;
  /** How far it arches over from base to tip (radians); how much its halves fold up; how wavy its edge is. */
  droop?: number; fold?: number; wave?: number; /** How far the base wraps back round the stalk. */ notch?: number;
  colour: string; rim?: string; /** Share of cream marbling. */ marble?: number; bands?: number; /** Cut into this many fingers a side. */ fingers?: number;
  rows?: number; sway?: number; flutter?: number;
}
const c1 = new Color(), c2 = new Color(), c3 = new Color('#e9e2a4');

class Greenery {
  private parts: BufferGeometry[] = []; readonly random: () => number;
  constructor(seed: number) { this.random = seeded(seed); }
  /** A number between a and b. */
  pick(a: number, b: number) { return a + (b - a) * this.random(); }

  private push(positions: number[], uvs: number[], colours: number[], sway: number[], index: number[]) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3)); g.setAttribute('sway', new BufferAttribute(new Float32Array(sway), 3)); g.setIndex(index); g.computeVertexNormals(); this.parts.push(g);
  }

  leaf({ at, yaw, pitch, length: L, width, outline, droop = 0.6, fold = 0.3, wave = 0, notch = 0, colour, rim, marble = 0, bands = 0, fingers = 0, rows = 6, sway = 0, flutter = 0.012 }: Leaf) {
    const P: number[] = [], U: number[] = [], C: number[] = [], S: number[] = [], I: number[] = []; const bend = Math.abs(droop) < 1e-3 ? 1e-3 : droop;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), phase = this.random() * 6.3, tone = this.pick(0.88, 1.14), seedA = this.random() * 20;
    c1.set(colour).multiplyScalar(tone); c2.set(rim ?? colour); if (!rim) c2.multiplyScalar(tone * 0.82);
    /** Adds the point `s` along and `v` across (-1 to 1), where the leaf is `w` wide each side. */
    const point = (s: number, v: number, w: number) => {
      const a = pitch - bend * s; const out = (L * (Math.sin(pitch) - Math.sin(a))) / bend, up = (L * (Math.cos(a) - Math.cos(pitch))) / bend; const side = Math.abs(v);
      const back = notch * L * side ** 1.4 * Math.max(0, 1 - s * 2.6) ** 2; // the heart's two lobes
      const lift = w * side * Math.sin(fold) + wave * w * side * side * Math.sin(s * 13 + (v > 0 ? 1.4 : 0) + phase), across = v * w * Math.cos(fold);
      const h = out - Math.sin(a) * lift - Math.cos(a) * back, y = up + Math.cos(a) * lift - Math.sin(a) * back;
      P.push(at[0] + fx * h + fz * across, at[1] + y, at[2] + fz * h - fx * across); U.push(v * 0.5 + 0.5, s);
      c3.set('#e9e2a4'); const mark = marble ? Math.max(0, Math.sin(s * 9 + v * 5 + seedA) * Math.sin(s * 5 - v * 8 + seedA * 2) - 0.25) * marble : 0;
      const rung = bands ? 0.72 + 0.28 * Math.sin(s * bands + Math.sin(v * 3 + phase) * 0.9) : 1;
      const edge = rim ? Math.max(0, side - 0.7) / 0.3 : side * side; const k = 1 + 0.16 * s; // a little fresher towards the tip
      C.push(...[0, 1, 2].map(i => { const base = [c1.r, c1.g, c1.b][i]! * rung * k, to = [c2.r, c2.g, c2.b][i]!, pale = [c3.r, c3.g, c3.b][i]!; const x = base + (to - base) * edge; return x + (pale - x) * Math.min(0.85, mark); }));
      S.push(sway, flutter * (s * s + 0.35 * side), phase + s * 1.2);
      return P.length / 3 - 1;
    };
    if (fingers) { // each finger is its own strip out from the midrib, drawing apart from its neighbours
      const STEPS = 5;
      for (const side of [-1, 1]) for (let f = 0; f < fingers; f++) {
        const mid = (f + 0.5) / fingers; const grid: number[][] = [];
        for (let t = 0; t <= STEPS; t++) {
          const o = t / STEPS, gap = f === fingers - 1 ? 0.9 : 1 - 0.36 * Math.max(0, (o - 0.42) / 0.58) ** 1.2;
          grid.push([-1, 0, 1].map(j => { const s = mid + (j * 0.5 * gap) / fingers; const reach = width * outline(mid) * (1 - (j && t === STEPS ? 0.16 : 0)); return point(Math.min(1.06, s + o * o * 0.13 * (1 - mid * 0.6)), side * o, reach); }));
        }
        for (let t = 0; t < STEPS; t++) for (let j = 0; j < 2; j++) { const a = grid[t]![j]!, b = grid[t]![j + 1]!, c = grid[t + 1]![j]!, d = grid[t + 1]![j + 1]!; if (side > 0) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); }
      }
    } else {
      const cols = rim ? [-1, -0.7, 0, 0.7, 1] : width > 0.03 ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1]; const n = cols.length;
      for (let r = 0; r <= rows; r++) { const s = r / rows; for (const v of cols) point(s, v, width * outline(s)); }
      for (let r = 0; r < rows; r++) for (let j = 0; j < n - 1; j++) { const a = r * n + j, b = a + 1, c = a + n, d = c + 1; I.push(a, c, b, b, c, d); }
    }
    this.push(P, U, C, S, I);
  }

  /** A stalk through `points`; `sway` gives how far the breeze carries each point (0 at the start, 1 at the end). */
  stem(points: Vec[], radius: number, colour: string, sway: (t: number) => number, { segments = 8, sides = 5, thin = 0.6 } = {}) {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p))); const g = new TubeGeometry(curve, segments, radius, sides); const p = g.getAttribute('position'), n = p.count; const colours = new Float32Array(n * 3), moves = new Float32Array(n * 3); c1.set(colour); const centre = new Vector3(), v = new Vector3();
    for (let i = 0; i < n; i++) {
      const t = Math.floor(i / (sides + 1)) / segments; curve.getPointAt(t, centre); v.fromBufferAttribute(p, i).sub(centre).multiplyScalar(1 - (1 - thin) * t).add(centre); p.setXYZ(i, v.x, v.y, v.z);
      c1.toArray(colours, i * 3); moves[i * 3] = sway(t);
    }
    const uv = g.getAttribute('uv'); for (let i = 0; i < n; i++) uv.setXY(i, 0.5, 0.5);
    g.setAttribute('color', new BufferAttribute(colours, 3)); g.setAttribute('sway', new BufferAttribute(moves, 3)); this.parts.push(g);
    return curve;
  }
  build() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = []; g.computeBoundingSphere(); return g; }
}

/** How far the breeze carries something `h` above the soil. */
const bending = (h: number) => 0.022 * Math.max(0, h) ** 1.6;
const jitter = (g: Greenery, by: number) => (g.random() - 0.5) * 2 * by;

/** Areca palm: canes from the soil, each opening into an arching frond of slim leaflets. */
function palm(g: Greenery, x: number, soil: number, z: number) {
  const FRONDS = 13;
  for (let i = 0; i < FRONDS; i++) {
    const inner = i < 4; const yaw = i * 2.4 + jitter(g, 0.2); const L = inner ? g.pick(1.2, 1.36) : g.pick(0.9, 1.12), pitch = inner ? g.pick(1.42, 1.52) : g.pick(1.25, 1.42);
    const droop = (inner ? g.pick(0.35, 0.65) : g.pick(0.95, 1.35)) * (Math.sin(yaw) > 0.5 || Math.cos(yaw) < -0.5 ? 0.8 : 1); // held in a little on the desk and curtain sides
    const fx = Math.sin(yaw), fz = Math.cos(yaw), x0 = x + fx * 0.05, z0 = z + fz * 0.05; const at = (s: number) => { const a = pitch - droop * s; const out = (L * (Math.sin(pitch) - Math.sin(a))) / droop, up = (L * (Math.cos(a) - Math.cos(pitch))) / droop; return { p: [x0 + fx * out, soil + up, z0 + fz * out] as Vec, a }; };
    g.stem([0, 0.2, 0.4, 0.6, 0.8, 1].map(s => at(s).p), 0.0125, i % 3 ? '#7d9a3c' : '#a3a044', t => bending(at(t).p[1] - soil), { segments: 12, thin: 0.25 });
    const PAIRS = 15; const green = ['#2f7a35', '#3f8a38', '#27693a', '#569a3b'][i % 4]!;
    for (let k = 0; k < PAIRS; k++) for (const side of [-1, 1]) {
      const s = 0.3 + (k / (PAIRS - 1)) * 0.69; const { p, a } = at(s); const spread = 1.12 - 0.72 * ((s - 0.3) / 0.7) ** 1.4; // leaflets close up towards the tip
      const f = Math.cos(spread), l = Math.sin(spread) * side, dx = fx * Math.cos(a) * f + fz * l, dy = Math.sin(a) * f + 0.2, dz = fz * Math.cos(a) * f - fx * l;
      g.leaf({ at: p, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), length: 0.29 * Math.sin(Math.PI * (0.2 + 0.68 * ((s - 0.3) / 0.7))) * g.pick(0.92, 1.08), width: 0.0135, outline: BLADE, droop: g.pick(0.7, 1.1), fold: 0.45, colour: green, rows: 4, sway: bending(p[1] - soil), flutter: 0.013 });
    }
  }
}

/** Swiss cheese plant: big split leaves held out on long stalks, with a new one still unrolling. */
function cheesePlant(g: Greenery, x: number, soil: number, z: number) {
  const LEAVES = 12;
  for (let i = 0; i < LEAVES; i++) {
    const k = i / (LEAVES - 1), yaw = i * 2.399 + 0.5 + jitter(g, 0.15); const high = 0.24 + 0.62 * k + jitter(g, 0.03), out = 0.36 - 0.24 * k + jitter(g, 0.03); const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const end: Vec = [x + fx * out, soil + high, z + fz * out]; const sway = bending(high);
    g.stem([[x + fx * 0.03, soil - 0.02, z + fz * 0.03], [x + fx * out * 0.35, soil + high * 0.55, z + fz * out * 0.35], [x + fx * out * 0.8, soil + high * 0.95, z + fz * out * 0.8], end], 0.0125, '#5d8a3a', t => sway * t ** 1.6, { thin: 0.65 });
    const size = g.pick(0.37, 0.44) * (1 - 0.2 * k);
    g.leaf({ at: end, yaw, pitch: g.pick(0.15, 0.5) + k * 0.25, length: size, width: size * 0.55, outline: HEART, fingers: 6, droop: g.pick(0.85, 1.25), fold: g.pick(0.08, 0.18), wave: 0.05, notch: 0.2, colour: ['#246a2c', '#2f7631', '#1c5a2b', '#3d8238'][i % 4]!, sway, flutter: 0.02 });
  }
  g.stem([[x, soil, z], [x + 0.02, soil + 0.5, z + 0.02], [x + 0.05, soil + 0.86, z + 0.05]], 0.012, '#7fae45', t => bending(0.86 * t));
  g.leaf({ at: [x + 0.05, soil + 0.85, z + 0.05], yaw: 0.8, pitch: 1.35, length: 0.27, width: 0.03, outline: BLADE, droop: 0.25, fold: 1.25, colour: '#8cc152', sway: bending(0.86), flutter: 0.01 });
}

/** Anthurium: glossy hearts, with waxy red flowers held above them on thin stalks. */
function anthurium(g: Greenery, x: number, soil: number, z: number) {
  const near = (yaw: number) => (Math.sin(yaw) < -0.25 ? 0.55 : 1); // the wall is close on that side
  for (let i = 0; i < 19; i++) {
    const k = i / 18, yaw = i * 2.399 + jitter(g, 0.2), fx = Math.sin(yaw), fz = Math.cos(yaw); const high = 0.13 + 0.37 * k + jitter(g, 0.02), out = (0.27 - 0.15 * k) * near(yaw); const end: Vec = [x + fx * out, soil + high, z + fz * out], sway = bending(high) * 1.2;
    g.stem([[x + fx * 0.04, soil - 0.02, z + fz * 0.04], [x + fx * out * 0.5, soil + high * 0.75, z + fz * out * 0.5], end], 0.0075, '#5f8c3c', t => sway * t ** 1.6, { segments: 6 });
    const size = g.pick(0.23, 0.3) * (near(yaw) < 1 ? 0.75 : 1) * (1 - 0.15 * k);
    g.leaf({ at: end, yaw, pitch: g.pick(0.0, 0.45), length: size, width: size * 0.4, outline: HEART, droop: g.pick(0.8, 1.2), fold: 0.2, wave: 0.08, notch: 0.24, colour: ['#1d6b34', '#2a7d3c', '#15582f', '#3b8a3f'][i % 4]!, rows: 8, sway, flutter: 0.015 });
  }
  const flowers: [number, number, number, string][] = [[0.5, 0.2, 0.6, '#b01a10'], [1.7, 0.17, 0.72, '#bd2413'], [2.9, 0.16, 0.55, '#a31612'], [-0.35, 0.19, 0.68, '#ba2614'], [1.05, 0.06, 0.84, '#c4301a'], [2.25, 0.27, 0.47, '#b21e12']];
  for (const [yaw, out, high, red] of flowers) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), end: Vec = [x + fx * out, soil + high, z + fz * out], sway = bending(high) * 1.5;
    g.stem([[x + fx * 0.02, soil, z + fz * 0.02], [x + fx * out * 0.4, soil + high * 0.6, z + fz * out * 0.4], end], 0.006, '#6f9340', t => sway * t ** 1.6, { segments: 7 });
    g.leaf({ at: end, yaw, pitch: -0.38, length: 0.205, width: 0.096, outline: HEART, droop: 0.5, fold: 0.14, wave: 0.05, notch: 0.3, colour: red, rows: 8, sway, flutter: 0.004 });
    g.stem([[end[0] + fx * 0.014, end[1] + 0.006, end[2] + fz * 0.014], [end[0] + fx * 0.045, end[1] + 0.06, end[2] + fz * 0.045], [end[0] + fx * 0.06, end[1] + 0.115, end[2] + fz * 0.06]], 0.0095, '#ecc04a', () => sway, { segments: 5, sides: 7, thin: 0.65 });
  }
}

/** Snake plant: stiff banded swords edged in yellow. */
function snakePlant(g: Greenery, x: number, soil: number, z: number) {
  for (let i = 0; i < 11; i++) {
    const yaw = i * 2.399, out = 0.012 + 0.036 * (i / 10); const fx = Math.sin(yaw), fz = Math.cos(yaw);
    g.leaf({ at: [x + fx * out, soil - 0.01, z + fz * out], yaw: yaw + jitter(g, 0.4), pitch: 1.5 - 0.02 * i, length: g.pick(0.3, 0.37) * (1 - 0.042 * i), width: g.pick(0.021, 0.026), outline: SWORD, droop: g.pick(-0.05, 0.22), fold: 0.35, colour: '#2d6e42', rim: '#d9c455', bands: 34, rows: 14, sway: 0.0012, flutter: 0.002 });
  }
}

/** One trailing stem of pothos through `points`, its marbled heart leaves turned to face `facing`. */
function trail(g: Greenery, points: Vec[], facing: number, size: number) {
  const top = points[0]![1]; const swing = (y: number) => 0.05 * Math.max(0, top - y) ** 1.3; const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const curve = g.stem(points, 0.0052, '#7ba03f', t => swing(path.getPointAt(t).y), { segments: 18, sides: 4 });
  const length = curve.getLength(), n = Math.max(3, Math.round(length / (size * 0.72))), p = new Vector3();
  for (let i = 1; i <= n; i++) {
    const t = i / n; curve.getPointAt(t, p); const side = i % 2 ? 1 : -1; const s = size * (1.08 - 0.42 * t) * g.pick(0.88, 1.12), sway = swing(p.y);
    g.leaf({ at: [p.x, p.y, p.z], yaw: facing + side * g.pick(0.45, 1.15), pitch: g.pick(-0.15, 0.3), length: s, width: s * 0.43, outline: HEART, droop: g.pick(1.0, 1.5), fold: g.pick(0.15, 0.35), wave: 0.07, notch: 0.2, colour: t > 0.82 ? '#6fae3f' : ['#2f7f3a', '#3f8f3c', '#27703a'][i % 3]!, marble: g.random() > 0.45 ? 0.9 : 0, rows: 5, sway, flutter: 0.009 });
  }
}

const HOOK: Vec = [-3.99, 3.42, -1.15], BOWL = 0.5; // the hanging bowl's rim sits this far below its hook
const ON_SHELF: Vec = [SHELF.x - 0.36, SHELF.height, SHELF.z + 0.16], ON_DESK: Vec = [-0.4, DESK.height, -2.5];

function buildGreenery() {
  const g = new Greenery(71); const { window: w, corner: c, easel: e } = POTS;
  palm(g, w.x, w.height - 0.05, w.z); cheesePlant(g, c.x, c.height - 0.05, c.z); anthurium(g, e.x, e.height - 0.05, e.z); snakePlant(g, ON_DESK[0], ON_DESK[1] + 0.12, ON_DESK[2]);
  // Hanging pothos: over the rim all the way round, and down.
  const [hx, hy, hz] = HOOK, rimY = hy - BOWL;
  [[1.57, 0.95], [0.75, 0.6], [2.4, 0.72], [0.1, 0.85], [3.0, 0.5], [1.15, 0.34], [2.0, 0.4], [-0.6, 0.55], [3.7, 0.66], [1.57, 0.2]].forEach(([yaw, drop]) => {
    const fx = Math.sin(yaw!), fz = Math.cos(yaw!), r = 0.135, d = drop!; const wall = (px: number) => Math.max(-4.16, px);
    trail(g, [[hx + fx * 0.04, rimY + 0.02, hz + fz * 0.04], [hx + fx * 0.1, rimY + 0.055, hz + fz * 0.1], [wall(hx + fx * (r + 0.02)), rimY - 0.02, hz + fz * (r + 0.02)], [wall(hx + fx * (r + 0.035)), rimY - d * 0.5, hz + fz * (r + 0.05) + jitter(g, 0.03)], [wall(hx + fx * (r + 0.02)), rimY - d, hz + fz * (r + 0.04) + jitter(g, 0.05)]], fx < -0.2 ? (fz > 0 ? 0.5 : 2.6) : yaw!, 0.115);
  });
  for (let i = 0; i < 9; i++) { const yaw = i * 2.4; g.leaf({ at: [hx + Math.sin(yaw) * 0.05, rimY + 0.03, hz + Math.cos(yaw) * 0.05], yaw, pitch: g.pick(0.5, 1), length: 0.11, width: 0.047, outline: HEART, droop: 1.2, fold: 0.25, notch: 0.2, colour: i % 2 ? '#3f8f3c' : '#5aa040', marble: i % 3 ? 0 : 0.9 }); }
  // On the bookcase: over the cornice, down the left-hand post and along the top.
  const [sx, sy, sz] = ON_SHELF, lip = SHELF.z + SHELF.depth / 2 + SHELF.cornice + 0.022; const start: Vec = [sx, sy + 0.165, sz];
  for (const [x, drop] of [[-0.2, 1.02], [-0.12, 0.62], [-0.25, 0.42], [-0.02, 0.34], [0.09, 0.2]] as const) trail(g, [start, [sx + x * 0.6, sy + 0.15, sz + 0.12], [sx + x, sy + 0.03, lip], [sx + x + jitter(g, 0.02), sy - drop * 0.5, lip + 0.015], [sx + x * 0.92 + jitter(g, 0.03), sy - drop, lip + 0.006]], 0, 0.105);
  trail(g, [start, [sx + 0.14, sy + 0.14, sz + 0.06], [sx + 0.3, sy + 0.022, sz + 0.1], [sx + 0.52, sy + 0.025, sz + 0.16], [sx + 0.68, sy + 0.02, sz + 0.12]], 0.2, 0.1);
  trail(g, [start, [sx - 0.1, sy + 0.16, sz - 0.04], [sx - 0.285, sy + 0.02, sz - 0.05], [sx - 0.3, sy - 0.25, sz - 0.03], [sx - 0.29, sy - 0.52, sz - 0.05]], -1.4, 0.1);
  for (let i = 0; i < 9; i++) { const yaw = i * 2.4 + 0.4; g.leaf({ at: [sx + Math.sin(yaw) * 0.04, sy + 0.15, sz + Math.cos(yaw) * 0.04], yaw, pitch: g.pick(0.55, 1.1), length: 0.11, width: 0.047, outline: HEART, droop: 1.2, fold: 0.25, notch: 0.2, colour: i % 2 ? '#3f8f3c' : '#5aa040', marble: i % 3 ? 0 : 0.9 }); }
  return g.build();
}

function buildPots() {
  const kit = new Kit(73), SOIL = '#3a261a'; const { window: w, corner: c, easel: e } = POTS;
  const lathe = (points: number[][], segments = 36) => new LatheGeometry(points.map(([x, y]) => new Vector2(x!, y!)), segments);
  const soil = (x: number, y: number, z: number, r: number) => { kit.add('matte', new SphereGeometry(r, 16, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.14, 1), { at: [x, y, z], tint: SOIL }); };

  // Palm: a seagrass basket with a dyed band and rope handles.
  const basket = lathe([[0, 0], [w.r * 0.8, 0], [w.r * 0.94, 0.05], [w.r, 0.16], [w.r * 0.97, 0.3], [w.r * 0.9, w.height - 0.012], [w.r * 0.9, w.height], [w.r * 0.83, w.height], [w.r * 0.82, w.height - 0.08]]); const buv = basket.getAttribute('uv'), bp = basket.getAttribute('position'); for (let i = 0; i < buv.count; i++) buv.setXY(i, buv.getX(i) * 5, bp.getY(i) * 3.6);
  kit.add('cloth', basket, { at: [w.x, 0, w.z], tint: (_, y) => (y > 0.17 && y < 0.29 ? '#2b5d63' : '#b98847') });
  for (let i = 1; i < 9; i++) { const y = i * 0.045, r = y < 0.16 ? w.r * (0.86 + 0.14 * Math.min(1, y / 0.12)) : w.r * (1 - 0.1 * ((y - 0.16) / 0.24)); kit.add('cloth', new TorusGeometry(r, 0.0068, 4, 28).rotateX(Math.PI / 2), { at: [w.x, y, w.z], tint: y > 0.17 && y < 0.29 ? '#356d72' : '#c99a58' }); }
  for (const s of [-1, 1]) kit.add('cloth', cord([[w.x - 0.06, w.height - 0.05, w.z + s * w.r * 0.9], [w.x - 0.05, w.height + 0.035, w.z + s * w.r * 0.97], [w.x + 0.05, w.height + 0.035, w.z + s * w.r * 0.97], [w.x + 0.06, w.height - 0.05, w.z + s * w.r * 0.9]], 0.0125, { segments: 14, weave: 18 }), { tint: '#a87738' });
  soil(w.x, w.height - 0.06, w.z, w.r * 0.82);

  // Swiss cheese plant: an indigo-glazed pot on a low walnut stand.
  const cy = 0.1, ch = c.height - cy;
  kit.add('glaze', lathe([[0, 0], [c.r * 0.66, 0], [c.r * 0.72, 0.014], [c.r * 0.93, 0.13], [c.r * 0.98, ch * 0.72], [c.r * 0.95, ch - 0.035], [c.r, ch - 0.026], [c.r, ch - 0.004], [c.r * 0.965, ch], [c.r * 0.88, ch - 0.004], [c.r * 0.87, ch - 0.03], [c.r * 0.86, ch - 0.07]], 40), { at: [c.x, cy, c.z], tint: (_, y) => (y < 0.01 ? '#b5663c' : y > ch - 0.029 ? '#e4d6b4' : '#24406e') });
  soil(c.x, c.height - 0.06, c.z, c.r * 0.86);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, x = c.x + Math.sin(a) * c.r * 0.86, z = c.z + Math.cos(a) * c.r * 0.86; kit.board([0.034, 0.24, 0.034], { at: [x, 0.12, z], turn: [0, a, 0], radius: 0.007, grain: 'y' }); }
  for (const a of [Math.PI / 4, -Math.PI / 4]) kit.board([c.r * 1.7, 0.028, 0.032], { at: [c.x, cy - 0.016, c.z], turn: [0, a, 0], radius: 0.006 });

  // Anthurium: terracotta with a painted band, on its saucer.
  kit.add('matte', lathe([[0, 0], [e.r * 0.98, 0], [e.r * 1.02, 0.036], [e.r * 0.95, 0.036], [e.r * 0.92, 0.014], [0, 0.014]]), { at: [e.x, 0, e.z], tint: '#a9532f' });
  kit.add('matte', lathe([[0, 0.012], [e.r * 0.66, 0.012], [e.r * 0.87, e.height - 0.1], [e.r * 0.98, e.height - 0.098], [e.r, e.height - 0.012], [e.r * 0.985, e.height], [e.r * 0.9, e.height], [e.r * 0.88, e.height - 0.08]]), { at: [e.x, 0, e.z], tint: '#b95f37' });
  const TEETH = 18, wide = (y: number) => e.r * (0.66 + 0.21 * ((y - 0.012) / (e.height - 0.112))) + 0.0035;
  kit.add('matte', cord(Array.from({ length: TEETH * 2 }, (_, i): Vec => { const a = (i / (TEETH * 2)) * Math.PI * 2, y = i % 2 ? 0.17 : 0.235; return [Math.sin(a) * wide(y), y, Math.cos(a) * wide(y)]; }), 0.0055, { closed: true, segments: TEETH * 6, sides: 4 }), { at: [e.x, 0, e.z], tint: PALETTE.cream });
  for (const y of [0.135, 0.27]) kit.add('matte', new TorusGeometry(wide(y), 0.005, 5, 40).rotateX(Math.PI / 2), { at: [e.x, y, e.z], tint: PALETTE.cream });
  soil(e.x, e.height - 0.055, e.z, e.r * 0.88);

  // Snake plant: a little speckled cream pot, dipped in green.
  const [dx, dy, dz] = ON_DESK;
  kit.add('glaze', lathe([[0, 0], [0.066, 0], [0.074, 0.01], [0.09, 0.126], [0.086, 0.132], [0.079, 0.13], [0.077, 0.11]], 32), { at: [dx, dy, dz], tint: (_, y) => (y < 0.055 ? '#3c7a5b' : '#ead9b4') });
  soil(dx, dy + 0.11, dz, 0.078); kit.add('matte', disc(0.098, 0.008, 28), { at: [dx, dy + 0.004, dz], tint: PALETTE.cork });

  // Hanging pothos: a cream bowl in a knotted cotton hanger, on a brass bracket.
  const [hx, hy, hz] = HOOK, rimY = hy - BOWL;
  kit.add('glaze', lathe([[0, -0.135], [0.05, -0.132], [0.105, -0.1], [0.132, -0.05], [0.138, 0], [0.128, 0.004], [0.12, -0.03]], 32), { at: [hx, rimY, hz], tint: (_, y) => (y < -0.085 ? '#bd6238' : '#ecdcb8') }); soil(hx, rimY - 0.022, hz, 0.122);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.6, X = Math.sin(a), Z = Math.cos(a); kit.add('cloth', cord([[hx, hy, hz], [hx + X * 0.05, hy - 0.2, hz + Z * 0.05], [hx + X * 0.143, rimY - 0.005, hz + Z * 0.143], [hx + X * 0.115, rimY - 0.1, hz + Z * 0.115], [hx, rimY - 0.155, hz]], 0.0052, { segments: 22, weave: 14 }), { tint: '#e2cfa3' }); kit.add('cloth', new SphereGeometry(0.0125, 8, 6), { at: [hx + X * 0.088, hy - 0.31, hz + Z * 0.088], tint: '#e2cfa3' }); }
  for (let i = 0; i < 7; i++) kit.add('cloth', cord([[hx, rimY - 0.15, hz], [hx + Math.sin(i * 0.9) * 0.012, rimY - 0.2, hz + Math.cos(i * 0.9) * 0.012], [hx + Math.sin(i * 0.9) * 0.02, rimY - 0.27, hz + Math.cos(i * 0.9) * 0.02]], 0.0045, { segments: 4, sides: 4, weave: 14 }), { tint: '#e2cfa3' });
  kit.add('metal', cord([[-4.21, hy + 0.12, hz], [-4.1, hy + 0.13, hz], [hx - 0.02, hy + 0.1, hz], [hx + 0.02, hy + 0.05, hz], [hx + 0.008, hy - 0.004, hz], [hx - 0.022, hy + 0.012, hz]], 0.0085, { segments: 26, sides: 8 }), { tint: PALETTE.brass }); kit.add('metal', disc(0.034, 0.012, 20), { at: [-4.212, hy + 0.12, hz], turn: [0, 0, Math.PI / 2], tint: PALETTE.brass });

  // On the bookcase: a small brass planter.
  const [sx, sy, sz] = ON_SHELF;
  kit.add('metal', lathe([[0, 0], [0.07, 0], [0.078, 0.008], [0.1, 0.07], [0.099, 0.125], [0.106, 0.14], [0.104, 0.148], [0.094, 0.146], [0.09, 0.12]], 32), { at: [sx, sy, sz], tint: PALETTE.brass }); soil(sx, sy + 0.128, sz, 0.09);
  return kit.build();
}

let parts: { greenery: BufferGeometry; pots: ReturnType<typeof buildPots> } | undefined;
export function Plants({ reduced }: { reduced: boolean }) {
  const { greenery, pots } = useMemo(() => (parts ??= { greenery: buildGreenery(), pots: buildPots() }), []);
  useFrame((_, dt) => { if (!reduced) time.value += Math.min(dt, 0.1); });
  return <><mesh geometry={greenery} material={foliageMaterial()} castShadow receiveShadow raycast={noRay} /><Assembled pieces={pots} shadowless={['metal']} /></>;
}
