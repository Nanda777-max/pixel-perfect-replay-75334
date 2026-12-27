// The bookcase in 3D. A chosen book slides out, comes to you and opens its front cover, away from the pages,
// onto its title page and my notes. Its pages are only printed once it is taken out.
import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, Group, HemisphereLight, Mesh, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, PointLight, Raycaster, Scene, SpotLight, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { existingImage } from '@/content/media';
import { arrange, DEPTH, lookOf, OPEN_ANGLE, type Book, type Shelf } from '@/lib/bookshelf';
import { block, buildCase, CASE_DEPTH, put, ROW } from './case';
import { printCover, printNotes, printSpine, printTitlePage } from './prints';

/** Where a book is on screen, for the real button that lies over it. */
export interface Outline { x: number; y: number; w: number; h: number }
export interface Insets { top: number; bottom: number }
export interface BookcaseOptions { compact: boolean; insets: Insets; onPick: (index: number | null) => void; onFrame: (books: Outline[]) => void }
export type BookcaseScene = ReturnType<typeof createBookcase>;

const FOV = 26, HALF = Math.tan(FOV * Math.PI / 360), BOARD = 0.018;
/** Rows seen at once in a tall bookcase; the rest scroll. */
const SEEN = 4;
const damp = (a: number, b: number, speed: number, dt: number) => b + (a - b) * Math.exp(-speed * dt);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function createBookcase(el: HTMLElement, canvas: HTMLCanvasElement, books: Book[], { compact, insets, onPick, onFrame }: BookcaseOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.1, 80), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const room = new RoomEnvironment(), maker = new PMREMGenerator(renderer), surroundings = maker.fromScene(room, 0.03); scene.environment = surroundings.texture; scene.environmentIntensity = 0.34; room.dispose(); maker.dispose();

  const width = compact ? 2.2 : 2.92, shelves: (Shelf | null)[] = arrange(books, width, compact ? { margin: 0.08, thicker: 1.1 } : {}); while (shelves.length < 3) shelves.push(null);
  const { group: casing, materials, top, floor } = buildCase(shelves, width); scene.add(casing);
  const lamp = new SpotLight('#ffe0ae', 46, 0, 0.62, 0.7, 1.7); lamp.position.set(-1.7, top + 2.1, 5.2); lamp.target.position.set(0.1, top * 0.42, 0); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(compact ? 1024 : 2048); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.012;
  const reading = new PointLight('#fff2dc', 0, 7, 1.2); scene.add(lamp, lamp.target, reading, new HemisphereLight('#fff1da', '#5a2f1c', 0.55));

  // One book: two boards, a rounded spine and a block of pages. It stands with its spine towards +z, and its front board turns on a hinge there.
  const loader = new TextureLoader(), pictures: Texture[] = [];
  const bind = (index: number, w: number, h: number) => {
    const book = books[index]!, look = lookOf(book, index), g = new Group(), cloth = new MeshStandardMaterial({ color: look.cloth, roughness: 0.8 }), blank = new MeshStandardMaterial({ color: '#fbf4e2', roughness: 0.95 });
    put(g, block(BOARD, h, DEPTH, 0.006), cloth, -w / 2 + BOARD / 2); put(g, new BoxGeometry(w - 2 * BOARD, h - 0.05, DEPTH - 0.03), materials.pages, 0, 0, -0.008);
    const hinge = new Group(); hinge.position.set(w / 2 - BOARD / 2, 0, DEPTH / 2); g.add(hinge); put(hinge, block(BOARD, h, DEPTH, 0.006), cloth, 0, 0, -DEPTH / 2);
    const front = put(hinge, new PlaneGeometry(DEPTH - 0.012, h - 0.012), cloth, BOARD / 2 + 0.0012, 0, -DEPTH / 2); front.rotation.y = Math.PI / 2; front.castShadow = false;
    const inside = put(hinge, new PlaneGeometry(DEPTH - 0.02, h - 0.03), blank, -BOARD / 2 - 0.0012, 0, -DEPTH / 2); inside.rotation.y = -Math.PI / 2;
    const curve = new CylinderGeometry(1, 1, h, 16, 1, true, -Math.PI / 2, Math.PI); curve.scale(w / 2 + 0.003, 1, 0.05); const spine = put(g, curve, cloth, 0, 0, DEPTH / 2);
    const page = put(g, new PlaneGeometry(DEPTH - 0.045, h - 0.055), blank, w / 2 - BOARD + 0.0015, 0, -0.01); page.rotation.y = Math.PI / 2; page.castShadow = false;
    g.traverse(o => { o.userData['book'] = index; });
    const notes = printNotes(book, compact); let inked = false, shown = -1;
    return {
      group: g, hinge, pages: notes.length,
      printSpine() { spine.material = printSpine(book, look, w / h, index % 3); },
      printFront() {
        const src = existingImage(book.cover); if (!src) { front.material = printCover(book, look); return; }
        loader.load(src, t => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; pictures.push(t); front.material = new MeshStandardMaterial({ map: t, roughness: 0.55 }); }, undefined, () => { front.material = printCover(book, look); });
      },
      printPages(n: number) {
        if (!inked) { inked = true; inside.material = new MeshStandardMaterial({ map: printTitlePage(book, look), roughness: 0.95 }); }
        if (n !== shown && notes[n]) { shown = n; const old = page.material as MeshStandardMaterial; page.material = new MeshStandardMaterial({ map: notes[n]!(), roughness: 0.95 }); if (old !== blank) { old.map?.dispose(); old.dispose(); } }
      },
    };
  };
  const stock = shelves.flatMap((shelf, row) => (shelf?.books ?? []).map((s, j) => {
    const made = bind(s.index, s.width, s.height); scene.add(made.group);
    return { ...made, index: s.index, w: s.width, h: s.height, row, facing: s.facing, out: 0, open: 0, lift: 0,
      at: new Vector3(s.x - width / 2, floor(row) + s.height / 2 + 0.001, s.facing ? 0.06 : CASE_DEPTH / 2 - DEPTH / 2 - 0.1 - (j * 37 % 3) * 0.012), turn: s.facing ? -Math.PI / 2 + 0.12 : 0 };
  })).sort((a, b) => a.index - b.index);
  type Item = (typeof stock)[number];
  // Printing takes a moment, so it is spread over the first frames: what can be seen first, then the other covers.
  const jobs: (() => void)[] = [...stock.map(b => b.printSpine), ...stock.filter(b => b.facing).map(b => b.printFront), ...stock.filter(b => !b.facing).map(b => b.printFront)];

  let W = 0, H = 0, running = true, raf = 0, last = performance.now(), chosen: number | null = null, page = 0, hover = -1, scroll = 0, ready = false;
  const lean = { x: 0, y: 0, sx: 0, sy: 0 }, eye = new Vector3(), aim = new Vector3(), v = new Vector3(), goalEye = new Vector3(), goalAim = new Vector3();
  const rows = shelves.length, all = rows <= SEEN;

  function frameUp() {
    const free = Math.max(80, H - insets.top - insets.bottom), need = all ? top + 0.95 : SEEN * ROW + 0.3;
    const distance = Math.max(need / 2 / HALF * H / free, (width + (compact ? 0.5 : 0.62)) / 2 / HALF / camera.aspect) * 1.02 + CASE_DEPTH / 2;
    const reach = (rows - SEEN) * ROW / 2 + 0.3; scroll = all ? 0 : clamp(scroll, -reach, reach); const y = top / 2 + 0.1 - scroll;
    goalEye.set(0, y + 0.1, distance); goalAim.set(0, y, 0);
    camera.setViewOffset(W, H, 0, (insets.bottom - insets.top) / 2, W, H);
  }
  const size = () => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const first = !W; W = w; H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false); camera.aspect = W / H; frameUp(); if (first) { eye.copy(goalEye); aim.copy(goalAim); }
  };
  const watch = new ResizeObserver(size); watch.observe(el);
  const toWorld = (x: number, y: number, z: number) => { v.set(x / W * 2 - 1, 1 - y / H * 2, 0.5).unproject(camera).sub(camera.position); return v.multiplyScalar((z - camera.position.z) / v.z).add(camera.position); };

  function place(b: Item, dt: number, still: boolean) {
    const mine = b.index === chosen, h = b.at;
    b.out = damp(b.out, mine || b.open > 0.35 ? 1 : 0, still ? 1e3 : 5.5, dt); // it closes before it goes back
    b.open = damp(b.open, mine && b.out > 0.8 ? 1 : 0, still ? 1e3 : 4.4, dt); b.lift = damp(b.lift, hover === b.index && !mine ? 1 : 0, still ? 1e3 : 10, dt);
    const pull = Math.min(1, b.out * 2.2), f = Math.max(0, (b.out - 0.3) / 0.7), e = f * f * (3 - 2 * f), g = b.group;
    g.position.set(h.x, h.y + b.lift * 0.015, h.z + b.lift * 0.09 + pull * 0.5 * (1 - e)); g.rotation.y = b.turn; let scale = 1;
    if (e > 0.001) {
      if (mine) b.printPages(page);
      const z = 2.2, unit = HALF * (camera.position.z - z) * 2 / H, free = H - insets.top - insets.bottom, tall = Math.min(free * 0.95, W * 0.94 / (compact ? 1.04 : 2.06) / DEPTH * b.h) * unit, big = tall / b.h;
      const to = toWorld(W / 2, insets.top + free / 2, z); if (!compact) to.x += b.open * DEPTH * big * 0.5; // an open book is twice as wide, so its spine moves to the middle
      if (mine) { reading.position.set(to.x - 0.7, to.y + 0.9, z + 2.6); reading.intensity = 3.2 * e; }
      g.position.lerp(to, e); g.rotation.y = b.turn * (1 - e) - Math.PI / 2 * e; scale = 1 + (big - 1) * e;
    }
    g.scale.setScalar(scale); b.hinge.rotation.y = b.open * OPEN_ANGLE;
  }

  const outlines: Outline[] = books.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  function frame(now: number) {
    raf = running ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), still = calm.matches; last = now; if (!W) return;
    for (let spent = performance.now(); jobs.length && performance.now() - spent < 9;) jobs.shift()!();
    const speed = still ? 1e3 : 4.4; for (const a of ['x', 'y', 'z'] as const) { eye[a] = damp(eye[a], goalEye[a], speed, dt); aim[a] = damp(aim[a], goalAim[a], speed, dt); }
    lean.sx = damp(lean.sx, still ? 0 : lean.x, 3, dt); lean.sy = damp(lean.sy, still ? 0 : lean.y, 3, dt);
    camera.position.set(eye.x + lean.sx * 0.42, eye.y + lean.sy * 0.22, eye.z); camera.lookAt(aim.x + lean.sx * 0.05, aim.y, 0); camera.updateMatrixWorld();
    if (chosen === null) reading.intensity = damp(reading.intensity, 0, 6, dt);
    let away = 0; for (const b of stock) { place(b, dt, still); away = Math.max(away, b.out); }
    lamp.intensity = 46 - 22 * away; el.style.setProperty('--away', away.toFixed(2));
    for (const b of stock) {
      const unit = H / 2 / HALF / Math.max(0.1, camera.position.z - b.at.z - 0.3), o = outlines[b.index]!; v.set(b.at.x, b.at.y, b.at.z + 0.3).project(camera);
      o.x = (v.x + 1) / 2 * W; o.y = (1 - v.y) / 2 * H; o.w = (b.facing ? DEPTH : b.w) * unit; o.h = b.h * unit;
    }
    renderer.render(scene, camera); onFrame(outlines); if (!ready) { ready = true; el.dataset['ready'] = 'true'; }
  }

  // Pointing and choosing. On a phone the spines are slim, so a near miss takes the closest book on that shelf.
  const ray = new Raycaster(), off = new AbortController(), listen = { signal: off.signal }; let down: { x: number; y: number; scroll: number } | null = null, dragged = false;
  const local = (e: MouseEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const hit = (e: MouseEvent) => {
    const p = local(e); ray.setFromCamera(new Vector2(p.x / W * 2 - 1, 1 - p.y / H * 2), camera);
    const found = ray.intersectObjects(stock.map(b => b.group), true)[0]?.object.userData['book'] as number | undefined; if (found !== undefined) return found;
    let best = -1, gap = 16; outlines.forEach((o, i) => { if (Math.abs(p.y - o.y) > o.h / 2 + 8) return; const d = Math.abs(p.x - o.x) - o.w / 2; if (d < gap) { gap = d; best = i; } }); return best;
  };
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, scroll }; dragged = false; }, listen);
  canvas.addEventListener('pointermove', e => {
    if (down && e.buttons && !all && chosen === null) { const d = e.clientY - down.y; if (Math.abs(d) > 7) dragged = true; if (dragged) { scroll = down.scroll - d * HALF * eye.z * 2 / H; frameUp(); } }
    if (e.pointerType !== 'mouse') return; const p = local(e); lean.x = p.x / W * 2 - 1; lean.y = 1 - p.y / H * 2; hover = chosen === null ? hit(e) : -1; canvas.style.cursor = hover >= 0 || chosen !== null ? 'pointer' : 'default';
  }, listen);
  canvas.addEventListener('pointerleave', () => { hover = -1; lean.x = lean.y = 0; }, listen);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (all || chosen !== null) return; scroll += clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * 0.006; frameUp(); }, { ...listen, passive: false });
  canvas.addEventListener('click', e => { down = null; if (dragged) return; if (chosen !== null) { onPick(null); return; } const i = hit(e); if (i >= 0) onPick(i); }, listen); // any click puts an open book back
  raf = requestAnimationFrame(frame);

  return {
    /** Take a book out and open it at one of its pages, or put it back with null. */
    show(index: number | null, at = 0) { chosen = index; page = at; hover = -1; const b = stock.find(s => s.index === index); if (b && !all) { scroll = top / 2 - (floor(b.row) + ROW / 2); frameUp(); } },
    pagesOf: (index: number) => stock.find(s => s.index === index)?.pages ?? 1,
    dispose() {
      running = false; cancelAnimationFrame(raf); off.abort(); watch.disconnect(); jobs.length = 0;
      scene.traverse(o => { const m = o as Mesh<BufferGeometry, MeshStandardMaterial | MeshStandardMaterial[]>; m.geometry?.dispose(); for (const x of [m.material ?? []].flat()) { x.map?.dispose(); x.metalnessMap?.dispose(); x.dispose(); } });
      pictures.forEach(t => t.dispose()); surroundings.dispose(); lamp.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
