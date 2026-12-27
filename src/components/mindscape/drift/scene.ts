// Drift Desk in space: every project is a star cluster whose stars gather into its sign.
// Drag to drift, scroll or pinch to fly towards a point, and what was near slides out past you.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, PerspectiveCamera, PlaneGeometry,
  Points, Scene, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { places, SIGNS, type Point, type Sign } from '@/lib/drift-desk';

export interface DriftItem { sign: Sign; words: string[] }
/** Where a project is on screen: centre, radius, how far away, how solid. */
export interface Spot { x: number; y: number; r: number; far: number; solid: number; visible: boolean }
export interface DriftHandlers { onActive: (index: number) => void; onOpen: (index: number) => void; onFrame: (spots: Spot[]) => void }
export type DriftScene = ReturnType<typeof createDrift>;

const HOME = 14, FOV = 50, HALF = Math.tan(FOV * Math.PI / 360);
const TILT = [-0.32, 0.5, -0.5, 0.42, -0.45, 0.4, -0.4];
const HUES = [0.89, 0.81, 0.94, 0.78, 0.84, 0.87, 0.92];
const damp = (a: number, b: number, speed: number, dt: number) => b + (a - b) * Math.exp(-speed * dt);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const GLOW = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;

const NOISE = `
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}`;
const PLAIN = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY = `${NOISE}uniform float t;varying vec2 v;void main(){
  vec2 p=(v-.5)*vec2(9.,6.),q=vec2(fb(p+t*.01),fb(p+5.2));float a=fb(p*1.1+q*2.2),b=fb(p*.8-q*1.6+9.);
  float band=exp(-pow((v.y-.5)*5.-(v.x-.5)*3.,2.)*.5);vec3 c=vec3(.018,.006,.05);
  c+=vec3(.42,.06,.62)*smoothstep(.42,.86,a)*(.35+band);c+=vec3(.92,.12,.52)*smoothstep(.52,.9,b)*band*.62;c+=vec3(.08,.12,.5)*smoothstep(.4,.85,q.y)*.5;
  c*=1.-.55*smoothstep(.45,.75,fb(p*2.3+3.))*band;gl_FragColor=vec4(c*.62,1.);}`;
const HAZE = `${NOISE}uniform float a,z;uniform vec3 c;varying vec2 v;void main(){vec2 q=v-.5;float r=length(q)*2.,m=fb(q*5.+z);
  gl_FragColor=vec4(c*(.5+m),a*pow(max(0.,1.-r),2.)*smoothstep(.2,.75,m)*1.15);}`;
/** Stars. In a cluster each star also knows its place in the sign (`x`), and `f` gathers them there. */
const star = (cluster: boolean) => `attribute vec3 c;attribute float s,k;uniform float t,d;${cluster ? 'attribute vec3 x;attribute float on;uniform float f;' : ''}varying vec3 vc;varying float o;
void main(){vec3 q=position;o=.65+.35*sin(t*(.6+k*2.)+k*40.);vc=c;
${cluster ? 'float e=mix(on*.93,1.,f),w=smoothstep(k*.35,.65+k*.35,e),an=t*.05*(1.-w);q.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xy;q=mix(q,x,w);o*=mix(on>.5?1.25:.95,1.35,f);' : ''}
vec4 p=modelViewMatrix*vec4(q,1.);o*=smoothstep(.5,2.6,-p.z);gl_PointSize=min(s*d*(16./max(.4,-p.z)),60.*d);gl_Position=projectionMatrix*p;}`;
const STARLIGHT = `uniform float a;varying vec3 vc;varying float o;void main(){float r=length(gl_PointCoord-.5)*2.,g=exp(-r*r*5.)*.75+smoothstep(.32,0.,r);
  gl_FragColor=vec4(mix(vc,vec3(1.),smoothstep(.35,0.,r)*.75),g*o*a*smoothstep(1.,.8,r));}`;

interface Star { at: number[]; colour: number[]; size: number; sign?: number[]; on?: number }

export function createDrift(el: HTMLElement, canvas: HTMLCanvasElement, items: DriftItem[], { onActive, onOpen, onFrame }: DriftHandlers) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x04010c);
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.1, 120);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const small = el.clientWidth < 700, ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spread = () => (random() + random() + random() + random() - 2) / 1.15;
  const shared = { t: { value: 0 }, d: { value: ratio } };
  const tint = (h: number, s: number, l: number) => new Color().setHSL(h, s, l).toArray();

  const cloud = (stars: Star[]) => {
    const g = new BufferGeometry(); const put = (name: string, size: number, of: (s: Star) => number[]) => g.setAttribute(name, new Float32BufferAttribute(stars.flatMap(of), size));
    put('position', 3, s => s.at); put('c', 3, s => s.colour); put('s', 1, s => [s.size]); put('k', 1, () => [random()]);
    if (stars[0]?.sign) { put('x', 3, s => s.sign!); put('on', 1, s => [s.on ?? 0]); }
    return g;
  };

  // The sky far behind, and loose stars all the way through.
  const sky = new Mesh(new PlaneGeometry(190, 124), new ShaderMaterial({ depthWrite: false, uniforms: shared, vertexShader: PLAIN, fragmentShader: SKY }));
  sky.renderOrder = -5; scene.add(sky);
  const loose = new Points(cloud(Array.from({ length: small ? 1300 : 2800 }, () => {
    const z = -58 + random() * 70;
    return { at: [(random() - 0.5) * (26 + (12 - z) * 1.2), (random() - 0.5) * (18 + (12 - z) * 0.9), z], colour: random() > 0.5 ? tint(0.78 + random() * 0.14, 0.9, 0.78) : [0.92, 0.94, 1], size: 1.1 + random() ** 5 * 4.4 };
  })), new ShaderMaterial({ ...GLOW, uniforms: { ...shared, a: { value: 0.9 } }, vertexShader: star(false), fragmentShader: STARLIGHT }));
  loose.frustumCulled = false; scene.add(loose);

  /** A technology's name, floating near its project. */
  const word = (text: string) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!; const font = '500 34px "DM Sans",system-ui,sans-serif';
    g.font = font; c.width = Math.ceil(g.measureText(text).width) + 58; c.height = 64; g.font = font; g.textBaseline = 'middle';
    const dot = g.createRadialGradient(18, 32, 0, 18, 32, 17); dot.addColorStop(0, '#fff'); dot.addColorStop(0.25, '#ff9be8'); dot.addColorStop(1, '#ff4fd800');
    g.fillStyle = dot; g.fillRect(0, 14, 36, 36); g.fillStyle = '#f3d9ff'; g.fillText(text, 44, 34);
    const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
    const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false })); s.scale.set(c.width / 64 * 0.34, 0.34, 1); return s;
  };

  const clusters = items.map(({ sign, words }, i) => {
    const group = new Group(); scene.add(group);
    const strokes: { a: Point; b: Point; upTo: number }[] = []; let total = 0;
    for (const line of SIGNS[sign] as Point[][]) line.slice(1).forEach((b, j) => { const a = line[j]!; total += Math.hypot(b[0] - a[0], b[1] - a[1]); strokes.push({ a, b, upTo: total }); });
    const hue = HUES[i % HUES.length]!, arms = 2 + i % 3, flat = 0.35 + (i % 4) * 0.14, turn = i * 1.1, n = small ? 1300 : 2400;
    const gather = { value: 0 }, solid = { value: 1 }, haze = { value: 1 };
    const stars = new Points(cloud(Array.from({ length: n }, (_, j) => {
      const along = random() * total, s = strokes.find(q => q.upTo >= along) ?? strokes[strokes.length - 1]!, m = random(), on = j < n / 2 ? 1 : 0;
      const place = [s.a[0] + (s.b[0] - s.a[0]) * m + spread() * 0.022, s.a[1] + (s.b[1] - s.a[1]) * m + spread() * 0.022, spread() * 0.12];
      const r = random() ** 0.75 * 1.85, angle = (j % arms) / arms * Math.PI * 2 + r * 2.1 + spread() * 0.42 / (r + 0.35), x = Math.cos(angle) * r, y = Math.sin(angle) * r * flat;
      return {
        at: [x * Math.cos(turn) - y * Math.sin(turn) + spread() * 0.1, x * Math.sin(turn) + y * Math.cos(turn) + spread() * 0.1, Math.sin(angle) * r * 0.6 + spread() * 0.2], sign: place, on,
        colour: tint((hue + (random() - 0.5) * 0.13 + 1) % 1, 1, on ? 0.76 : 0.6 + random() * 0.14), size: on ? 1.7 + random() * 1.5 : 1.2 + random() ** 3 * 4.6,
      };
    })), new ShaderMaterial({ ...GLOW, uniforms: { ...shared, a: solid, f: gather }, vertexShader: star(true), fragmentShader: STARLIGHT }));
    stars.frustumCulled = false;
    const cloudlet = new Mesh(new PlaneGeometry(6.4, 6.4), new ShaderMaterial({ ...GLOW, uniforms: { a: haze, z: { value: i * 9.1 }, c: { value: new Color().setHSL(hue, 1, 0.52) } }, vertexShader: PLAIN, fragmentShader: HAZE }));
    cloudlet.position.z = -0.5; group.add(cloudlet, stars);
    const labels = words.map((w, j) => {
      const s = word(w), a = (words.length > 1 ? -12 + 204 * j / (words.length - 1) : 90) * Math.PI / 180, r = 1.95 + (j % 2) * 0.55;
      s.position.set(Math.cos(a) * r * 1.22, Math.sin(a) * r * 0.95 + 0.1, 0.7 - (j * 2 % 5) * 1.5); group.add(s); return s;
    });
    return { group, labels, at: new Vector3(), hot: 0, show(hot: number, o: number) { gather.value = hot; solid.value = o; haze.value = o * (0.75 + hot * 0.45); } };
  });

  let W = 0, H = 0, tall = false, running = false, raf = 0, last = 0, time = 0, active = -1, held = false, dragging = false;
  let flight: { index: number; t: number; back: { x: number; y: number; z: number } } | null = null;
  const now = { x: 0, y: 0, z: HOME }, goal = { x: 0, y: 0, z: HOME }, lean = { x: 0, y: 0, sx: 0, sy: 0 };
  const home = () => ({ x: 0, y: 0, z: HOME }), screen = new Vector3();
  const spots: Spot[] = items.map(() => ({ x: 0, y: 0, r: 0, far: 1, solid: 0, visible: false }));

  function size() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h || (w === W && h === H)) return;
    const first = !W, t = w / h < 0.95; W = w; H = h;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); sky.scale.x = Math.max(1, camera.aspect / 1.5);
    if (first || t !== tall) { tall = t; Object.assign(goal, home()); Object.assign(now, goal); }
    places(items.length, tall).forEach(([x, y, far], i) => clusters[i]!.at.set(x * HALF * far * camera.aspect, y * HALF * far, HOME - far));
  }
  const limit = () => { goal.x = clamp(goal.x, tall ? -8 : -15, tall ? 8 : 15); goal.y = clamp(goal.y, -12, 12); goal.z = clamp(goal.z, -17, 20); };
  function setActive(index: number, keep = false) { held = index >= 0 && keep; if (index === active) return; active = index; if (index >= 0) { lean.x = lean.sx; lean.y = lean.sy; } onActive(index); }
  /** Glide along the line under the cursor, or between two fingers: what is there comes to you. */
  function glide(depth: number, x: number, y: number) {
    const from = goal.z; goal.z += depth; limit(); const k = (from - goal.z) * HALF;
    goal.x += (x / W * 2 - 1) * k * camera.aspect; goal.y += (1 - y / H * 2) * k; limit();
  }

  function frame(stamp: number) {
    raf = running ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (stamp - last) / 1000 || 0.016), still = calm.matches; last = stamp; if (!still) time += dt;
    size(); if (!W) return;
    const speed = still ? 1e3 : flight ? 4.4 : dragging ? 16 : 4.2;
    now.x = damp(now.x, goal.x, speed, dt); now.y = damp(now.y, goal.y, speed, dt); now.z = damp(now.z, goal.z, speed, dt);
    lean.sx = damp(lean.sx, still || dragging ? 0 : lean.x, 3, dt); lean.sy = damp(lean.sy, still || dragging ? 0 : lean.y, 3, dt);
    camera.position.set(now.x + lean.sx * (tall ? 0.4 : 1.15), now.y + lean.sy * (tall ? 0.4 : 0.75), now.z); camera.rotation.set(-lean.sy * 0.012, lean.sx * 0.018, 0); camera.updateMatrixWorld();
    shared.t.value = time; sky.position.set(camera.position.x * 0.7, camera.position.y * 0.7, -62 + (camera.position.z - HOME) * 0.6);
    const pixels = H / 2 / HALF;
    clusters.forEach((c, i) => {
      const g = c.group, spot = spots[i]!, far = now.z - c.at.z, tilt = TILT[i % TILT.length]!;
      g.position.copy(c.at); if (!still) { g.position.x += Math.sin(time * 0.23 + i * 2) * 0.14; g.position.y += Math.sin(time * 0.31 + i * 1.7) * 0.13; }
      c.hot = damp(c.hot, i === active || flight?.index === i ? 1 : 0, still ? 1e3 : 5, dt);
      const solid = clamp((far - 0.5) / 1.1, 0, 1) * clamp(1.22 - far / 48, 0.5, 1) * (active >= 0 && i !== active ? 0.62 : 1);
      g.rotation.y = (1 - c.hot * 0.85) * (tilt + Math.sin(time * 0.25 + i) * 0.22) + lean.sx * 0.14; g.rotation.x = -lean.sy * 0.12 + (1 - c.hot) * TILT[(i + 3) % TILT.length]! * 0.3;
      g.scale.setScalar((tall ? 0.86 : 1.08) * (1 + c.hot * 0.1)); g.visible = solid > 0.01; c.show(c.hot, solid);
      for (const s of c.labels) s.material.opacity = solid * clamp(1 - far / 40, 0.2, 0.62) * (1 + c.hot * 0.6);
      screen.copy(g.position).project(camera);
      const x = (screen.x + 1) / 2 * W, y = (1 - screen.y) / 2 * H, r = pixels / Math.max(0.1, far) * 1.2 * g.scale.x;
      Object.assign(spot, { x, y, r, far, solid, visible: far > 1 && solid > 0.05 && x > -r && x < W + r && y > -r && y < H + r });
    });
    renderer.render(scene, camera); onFrame(spots);
    if (flight && (flight.t += dt) > 0.72) { const f = flight; flight = null; Object.assign(goal, f.back); Object.assign(now, f.back); el.classList.remove('is-flying'); onOpen(f.index); }
  }

  // Hands: drag to drift, wheel or pinch to go deeper, and small mouse moves lean the view.
  const fingers = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0, touch = false;
  const local = (e: MouseEvent) => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const pair = () => { const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }]; return { gap: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const off = new AbortController(), listen = { signal: off.signal };
  el.addEventListener('pointerdown', e => {
    if ((e.target as Element).closest('.dd-ui') || e.button) return;
    touch = e.pointerType !== 'mouse'; fingers.set(e.pointerId, local(e)); if (fingers.size === 1) moved = 0; if (fingers.size === 2) { pinch = pair().gap; moved = 99; }
  }, listen);
  window.addEventListener('pointermove', e => {
    if (!running || !W) return;
    const was = fingers.get(e.pointerId), p = local(e);
    // While a card is open the view holds still, so the card doesn't slide away from the mouse going to it.
    if (e.pointerType === 'mouse' && active < 0) { const inside = p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H; lean.x = inside ? p.x / W * 2 - 1 : 0; lean.y = inside ? 1 - p.y / H * 2 : 0; }
    if (!was) return;
    const dx = p.x - was.x, dy = p.y - was.y; moved += Math.abs(dx) + Math.abs(dy); fingers.set(e.pointerId, p);
    if (fingers.size === 2) { const two = pair(); setActive(-1); glide((pinch - two.gap) * 0.075, two.x, two.y); pinch = two.gap; return; }
    if (moved > 7) { if (!dragging) { dragging = true; el.classList.add('is-drag'); setActive(-1); } const unit = 22 * HALF / H; goal.x -= dx * unit; goal.y += dy * unit; limit(); }
  }, listen);
  const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (!fingers.size) { dragging = false; el.classList.remove('is-drag'); } };
  window.addEventListener('pointerup', lift, listen); window.addEventListener('pointercancel', lift, listen);
  el.addEventListener('wheel', e => {
    if ((e.target as Element).closest('.dd-gist')) return;
    e.preventDefault(); setActive(-1); const p = local(e); glide(clamp(e.deltaY * (e.deltaMode ? 18 : 1) * (e.ctrlKey ? 6 : 1), -160, 160) * 0.019, p.x, p.y);
  }, { ...listen, passive: false });

  return {
    start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); fingers.clear(); dragging = false; el.classList.remove('is-drag'); },
    setActive,
    /** Bring a project close enough to read, and keep it there. */
    goTo(index: number) { const p = clusters[index]!.at; goal.x = p.x + (tall ? 0 : 1.5); goal.y = p.y - (tall ? 1.15 : 0.1); goal.z = p.z + (tall ? 6.2 : 6.6); setActive(index, true); },
    /** Fly into a project, then open it. */
    open(index: number) {
      if (flight) return; if (calm.matches) { onOpen(index); return; }
      const p = clusters[index]!.at; flight = { index, t: 0, back: { ...goal } }; setActive(-1); Object.assign(goal, { x: p.x, y: p.y, z: p.z + 1.7 }); el.classList.add('is-flying');
    },
    home() { setActive(-1); Object.assign(goal, home()); },
    zoom(depth: number) { goal.z += depth; limit(); },
    pan(x: number, y: number) { setActive(-1); goal.x += x; goal.y += y; limit(); },
    get active() { return active; }, get held() { return held; }, get dragged() { return moved > 7; }, get touch() { return touch; }, get goal() { return { ...goal }; },
    dispose() {
      running = false; cancelAnimationFrame(raf); off.abort();
      scene.traverse(o => { const m = o as Mesh<BufferGeometry, ShaderMaterial | SpriteMaterial>; m.geometry?.dispose(); if (m.material) { if ('map' in m.material) m.material.map?.dispose(); m.material.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
