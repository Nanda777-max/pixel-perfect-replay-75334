// Procedural surfaces for the furniture built in code: wood, leather and woven cloth, drawn once into
// small canvases and shared by every piece. Nothing is downloaded.
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';

/** Repeatable random numbers, so the furniture looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Smooth noise (0–1) over a grid of cols × rows cells that wraps at its edges, so textures tile. */
function tileNoise(cols: number, rows: number, seed: number) {
  const random = seeded(seed); const grid = Float32Array.from({ length: cols * rows }, random);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (u: number, v: number) => {
    const x = u * cols, y = v * rows; const x0 = Math.floor(x), y0 = Math.floor(y); const fx = smooth(x - x0), fy = smooth(y - y0);
    const at = (i: number, j: number) => grid[(((j % rows) + rows) % rows) * cols + (((i % cols) + cols) % cols)]!;
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
}

type Pixel = [number, number, number];
/** Fills a size × size canvas from a function of u, v (0–1) returning 0–1 channels. */
function paintTexture(size: number, colour: boolean, pixel: (u: number, v: number) => Pixel) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(size, size); const d = image.data;
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
      const [r, g, b] = pixel(x / size, y / size); d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255; d[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }
  return asTexture(canvas, colour);
}
function asTexture(canvas: HTMLCanvasElement, colour: boolean) {
  const t = new CanvasTexture(canvas); t.colorSpace = colour ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}

const once = <T,>(make: () => T) => { let value: T | undefined; return () => (value ??= make()); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Wood, with the grain running along u. `map` is pale, so each board's own tint decides the species;
 * `surface` carries the pores (red, used as bump) and the sheen (green, used as roughness).
 */
export const woodTextures = once(() => {
  const drift = tileNoise(2, 5, 11), wobble = tileNoise(5, 16, 12), fibre = tileNoise(6, 190, 13), pores = tileNoise(40, 256, 14), cloud = tileNoise(3, 3, 15);
  const grain = (u: number, v: number) => {
    const rings = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (v * 9 + drift(u, v) * 2.4 + wobble(u, v) * 0.5));
    const pore = Math.max(0, pores(u, v) - 0.72) / 0.28;
    return { ring: rings ** 2 * (0.35 + 0.65 * drift(u + 0.31, v)), fibre: fibre(u, v), pore }; // rings fade in and out along the board
  };
  return {
    map: paintTexture(512, true, (u, v) => {
      const g = grain(u, v); const dark = Math.min(1, g.ring * 0.42 + g.fibre * 0.26 + g.pore * 0.26 + (cloud(u, v) - 0.5) * 0.24);
      return [lerp(1, 0.6, dark), lerp(0.985, 0.51, dark), lerp(0.96, 0.44, dark)];
    }),
    surface: paintTexture(512, false, (u, v) => {
      const g = grain(u, v);
      return [1 - g.pore * 0.75 - g.fibre * 0.16, 0.44 + g.ring * 0.12 + g.pore * 0.3, 0];
    }),
  };
});

/** Fine pebbled hide, used as bump. */
export const leatherGrain = once(() => {
  const big = tileNoise(34, 34, 21), small = tileNoise(88, 88, 22);
  return paintTexture(256, false, (u, v) => { const h = 0.62 * Math.abs(big(u, v) * 2 - 1) + 0.38 * small(u, v); return [h, h, h]; });
});

/** A plain over-and-under weave: `map` is pale so the cloth takes its tint, `bump` raises the threads. */
export const clothTextures = once(() => {
  const N = 32; const slub = tileNoise(8, 48, 31), slub2 = tileNoise(48, 8, 32);
  const weave = (u: number, v: number) => {
    const x = u * N, y = v * N; const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
    const across = Math.sin(Math.PI * (x % 1)), along = Math.sin(Math.PI * (y % 1));
    return (over ? 0.55 + 0.45 * along : 0.2 + 0.45 * across) * (0.82 + 0.18 * (over ? slub(u, v) : slub2(u, v)));
  };
  return {
    map: paintTexture(256, true, (u, v) => { const h = 0.72 + 0.28 * weave(u, v); return [h, h, h]; }),
    bump: paintTexture(256, false, (u, v) => { const h = weave(u, v); return [h, h, h]; }),
  };
});

/** A leaf seen from above (across = u, base to tip = v): `map` has pale veins on a slightly mottled blade, `bump` presses them in. */
export const leafTextures = once(() => {
  const mottle = tileNoise(9, 9, 61), fine = tileNoise(60, 60, 62);
  const vein = (u: number, v: number) => {
    const side = Math.abs(u - 0.5) * 2; const rib = Math.max(0, 1 - side / (0.075 * (1.15 - v)));
    const branch = ((v - side * 0.13) * 9 + 9) % 1, line = Math.max(0, 1 - Math.min(branch, 1 - branch) / 0.075) * (1 - side * 0.75);
    return Math.max(rib, line * 0.6);
  };
  return {
    map: paintTexture(256, true, (u, v) => { const k = 0.74 + 0.1 * mottle(u, v) + 0.05 * fine(u, v), g = k + (1 - k) * vein(u, v); return [g * (0.96 + 0.04 * vein(u, v)), g, g * 0.94]; }),
    bump: paintTexture(256, false, (u, v) => { const h = 0.8 - 0.55 * vein(u, v) + 0.12 * fine(u, v); return [h, h, h]; }),
  };
});

/** The desk's leather writing surface: mottled hide, a tooled gold line and a row of stitches. */
export const writingLeather = once(() => {
  const W = 1024, H = 512; const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = '#2f6049'; g.fillRect(0, 0, W, H);
    const random = seeded(7);
    for (let i = 0; i < 90; i++) { // worn and darker patches
      const x = random() * W, y = random() * H, r = 50 + random() * 120; const patch = g.createRadialGradient(x, y, 0, x, y, r); const c = random() > 0.5 ? '92,150,118' : '18,44,33';
      patch.addColorStop(0, `rgba(${c},.10)`); patch.addColorStop(1, `rgba(${c},0)`); g.fillStyle = patch; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const frame = (inset: number, radius: number) => { g.beginPath(); g.roundRect(inset, inset, W - inset * 2, H - inset * 2, radius); g.stroke(); };
    g.strokeStyle = 'rgba(12,30,22,.55)'; g.lineWidth = 10; frame(3, 10);                                  // turned edge
    g.setLineDash([13, 8]); g.lineCap = 'round'; g.strokeStyle = 'rgba(10,26,19,.5)'; g.lineWidth = 5; frame(19, 12);
    g.strokeStyle = '#e8d3a0'; g.lineWidth = 3.4; frame(18, 12); g.setLineDash([]);                         // waxed thread
    g.strokeStyle = '#c9a052'; g.lineWidth = 3; frame(40, 8); g.lineWidth = 1.4; frame(48, 6);              // gold tooling
  }
  return asTexture(canvas, true);
});
