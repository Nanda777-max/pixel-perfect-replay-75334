// Content-driven room objects: the desk portrait, the poster wall and the glass sheets.
// Personal content comes from src/content/*, never from here. Furniture lives in ./furniture.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { CanvasTexture, CylinderGeometry, DoubleSide, Group, PlaneGeometry, SRGBColorSpace, Texture, TextureLoader } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SceneLabel } from './SceneLabel';
import { posters, posterLayout, type PosterSlot } from '@/content/posters';
import { existingImage, portraitImage } from '@/content/media';
import type { Section } from '@/content/room';
import { fontsReady } from './frameArt';
import { drawSheet, SHEETS, type Sheet } from './glassArt';

type Vec = [number, number, number];
/** Warm 2700–3000 K lamp colour. */
export const WARM_LIGHT = '#ffb46b';

/** Loads an image as a texture without ever throwing; returns null while missing or broken. */
export function useSafeTexture(url: string | null | undefined) {
  const [texture, setTexture] = useState<Texture | null>(null);
  useEffect(() => {
    if (!url) { setTexture(null); return; }
    let live = true; let loaded: Texture | null = null;
    new TextureLoader().load(url, t => { if (!live) { t.dispose(); return; } t.colorSpace = SRGBColorSpace; t.anisotropy = 4; loaded = t; setTexture(t); }, undefined, () => live && setTexture(null));
    return () => { live = false; loaded?.dispose(); };
  }, [url]);
  return texture;
}
const aspectOf = (t: Texture | null) => (t?.image ? (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height : null);

/** Crop a texture to fill a frame of the given aspect without stretching. `focus` is the part to keep, 0 (top) to 1 (bottom). */
function coverCrop(texture: Texture, frameAspect: number, focus = 0.5) {
  const a = aspectOf(texture) ?? frameAspect;
  if (a > frameAspect) { texture.repeat.set(frameAspect / a, 1); texture.offset.set((1 - frameAspect / a) / 2, 0); }
  else { texture.repeat.set(1, a / frameAspect); texture.offset.set(0, (1 - a / frameAspect) * (1 - focus)); }
  texture.needsUpdate = true;
}

/** Hover state and a pointer cursor for something clickable. */
export function useHover(active = true) {
  const [hover, setHover] = useState(false);
  return {
    hover,
    bind: active ? {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; },
      onPointerOut: () => { setHover(false); document.body.style.cursor = 'auto'; },
    } : {},
  };
}

/** Drawn placeholder art so empty frames still look intentional. */
function placeholderTexture(kind: 'portrait' | 'poster', tint: string, seed = 0) {
  const c = document.createElement('canvas'); c.width = 256; c.height = kind === 'portrait' ? 320 : 384;
  const g = c.getContext('2d')!; g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 0.18; g.fillStyle = '#2f3a2c';
  if (kind === 'portrait') { g.beginPath(); g.arc(128, 128, 52, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(128, 320, 100, 110, 0, Math.PI, 0); g.fill(); }
  else { g.beginPath(); g.arc(128 + (seed % 2 ? 30 : -30), 150, 70, 0, Math.PI * 2); g.fill(); g.fillRect(40, 290, 176, 10); g.fillRect(70, 312, 116, 6); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

// ── Desk portrait ────────────────────────────────────────────────────────────
export function PortraitFrame({ position, rotation, onSelect }: { position: Vec; rotation: number; onSelect: (id: Section) => void }) {
  const photo = useSafeTexture(portraitImage());
  const placeholder = useMemo(() => placeholderTexture('portrait', '#c9d6bf'), []);
  const W = 0.3, H = 0.375;
  const map = useMemo(() => { if (!photo) return placeholder; coverCrop(photo, W / H); return photo; }, [photo, placeholder]);
  const { hover, bind } = useHover();
  return <group position={position} rotation={[0, rotation, 0]} onClick={e => { e.stopPropagation(); onSelect('about'); }} {...bind}>
    <group rotation={[-0.16, 0, 0]} position={[0, H / 2 + 0.03, 0]}>
      <mesh castShadow><boxGeometry args={[W + 0.05, H + 0.05, 0.025]} /><meshStandardMaterial color="#6b4f37" roughness={0.7} /></mesh>
      <mesh position={[0, 0, 0.0135]}><planeGeometry args={[W, H]} /><meshStandardMaterial map={map} roughness={0.85} /></mesh>
    </group>
    <mesh position={[0, 0.17, -0.09]} rotation={[0.45, 0, 0]}><boxGeometry args={[0.04, 0.34, 0.015]} /><meshStandardMaterial color="#6b4f37" /></mesh>
    {hover && <SceneLabel position={[0, H + 0.25, 0]}><div className="tooltip-label">A little about me</div></SceneLabel>}
  </group>;
}

// ── Poster wall ──────────────────────────────────────────────────────────────
/** A sheet of paper: flat on the wall, with one bottom corner starting to lift. */
function sheet(w: number, h: number, seed: number) {
  const g = new PlaneGeometry(w, h, 14, 18); const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), down = 0.5 - p.getY(i) / h; // -1..1 across, 0 (top) to 1 (bottom)
    const corner = Math.max(0, down * 1.5 - 0.5) ** 2 * Math.abs(x) ** 3;
    p.setZ(i, 0.004 + down * 0.004 + corner * ((x > 0) === (seed % 2 === 0) ? 0.034 : 0.012));
  }
  g.computeVertexNormals(); return g;
}
const pin = new CylinderGeometry(0.009, 0.011, 0.008, 14).rotateX(Math.PI / 2);

function PaperPoster({ index, slot, onSelect }: { index: number; slot: PosterSlot; onSelect: (id: Section, index?: number) => void }) {
  const poster = posters[index]!; const { width: w, height: h } = slot;
  const image = useSafeTexture(existingImage(poster.image));
  const placeholder = useMemo(() => placeholderTexture('poster', index % 2 ? '#e9c9bd' : '#efe0a8', index), [index]);
  const map = useMemo(() => { if (image) coverCrop(image, w / h, poster.focus); return image ?? placeholder; }, [image, placeholder, w, h, poster.focus]);
  const paper = useMemo(() => sheet(w, h, index), [w, h, index]); useEffect(() => () => paper.dispose(), [paper]);
  const { hover, bind } = useHover(); const group = useRef<Group>(null);
  useFrame((_, dt) => { if (group.current) { const p = group.current.position; p.z += ((hover ? 0.05 : 0) - p.z) * (1 - Math.exp(-10 * Math.min(dt, 0.05))); } });
  return <group position={[slot.x, slot.y, 0]} onClick={e => { e.stopPropagation(); onSelect('posters', index); }} {...bind}>
    <group ref={group}>
      <mesh geometry={paper} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.62} side={DoubleSide} /></mesh>
      {[-1, 1].map(side => <mesh key={side} geometry={pin} position={[side * (w / 2 - 0.03), h / 2 - 0.03, 0.008]}><meshStandardMaterial color="#c9a052" metalness={0.8} roughness={0.35} /></mesh>)}
    </group>
    {hover && <SceneLabel position={[0, h / 2 + 0.16, 0.1]}><div className="tooltip-label">{poster.title || 'Little influences'}</div></SceneLabel>}
  </group>;
}
export function PosterWall({ position, onSelect }: { position: Vec; onSelect: (id: Section, index?: number) => void }) {
  const slots = useMemo(() => posterLayout(posters.map(p => p.shape ?? 'portrait')), []);
  return <group position={position} rotation={[0, Math.PI / 2, 0]}>{slots.map((slot, i) => <PaperPoster key={posters[i]?.id ?? i} index={i} slot={slot} onSelect={onSelect} />)}</group>;
}

// ── Glass sheets (education, journey, research) ─────────────────────────────
/** A sheet's print as a texture, drawn once the site fonts have loaded. */
function usePrint(sheet: Sheet) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null);
  useEffect(() => {
    let live = true; let made: CanvasTexture | null = null;
    void fontsReady().then(() => drawSheet(sheet)).then(c => { if (!live) return; made = new CanvasTexture(c); made.colorSpace = SRGBColorSpace; made.anisotropy = 8; setTexture(made); });
    return () => { live = false; made?.dispose(); };
  }, [sheet]);
  return texture;
}
const stud = new CylinderGeometry(0.014, 0.014, 0.12, 14).rotateX(Math.PI / 2), cap = new CylinderGeometry(0.029, 0.029, 0.02, 24).rotateX(Math.PI / 2);
const STAND = 0.12; // how far the glass stands off the wall

/** A coloured sheet of glass on four brass studs. A photo, once there is one, takes the place of the print. */
export function GlassSheet({ id, position, label, photo, onSelect }: { id: keyof typeof SHEETS; position: Vec; label: string; photo: string; onSelect: (id: Section) => void }) {
  const sheet = SHEETS[id], { width: w, height: h, tint } = sheet;
  const print = usePrint(sheet), image = useSafeTexture(existingImage(photo));
  const map = useMemo(() => { if (image) coverCrop(image, w / h); return image ?? print; }, [image, print, w, h]);
  const glass = useMemo(() => new RoundedBoxGeometry(w, h, 0.026, 3, 0.012), [w, h]); useEffect(() => () => glass.dispose(), [glass]);
  const group = useRef<Group>(null);
  const { hover, bind } = useHover();
  useFrame((_, dt) => { if (!group.current) return; const k = 1 - Math.exp(-10 * Math.min(dt, 0.05)), g = group.current; g.scale.setScalar(g.scale.x + ((hover ? 1.04 : 1) - g.scale.x) * k); g.position.z += ((hover ? 0.05 : 0) - g.position.z) * k; });
  return <group position={position} onClick={e => { e.stopPropagation(); onSelect(id); }} {...bind}><group ref={group}>
    <mesh geometry={glass} position={[0, 0, STAND]} castShadow><meshPhysicalMaterial color={tint} roughness={0.12} transparent opacity={0.88} clearcoat={1} clearcoatRoughness={0.06} /></mesh>
    {/* The key makes a fresh material once the print arrives: one compiled without a picture never shows it. */}
    {map && <mesh key={map.uuid} position={[0, 0, STAND + 0.0145]}><planeGeometry args={image ? [w - 0.04, h - 0.04] : [w, h]} /><meshStandardMaterial map={map} transparent roughness={0.4} emissive="#fff3d6" emissiveMap={map} emissiveIntensity={hover ? 0.4 : 0.22} /></mesh>}
    {[-1, 1].flatMap(a => [-1, 1].map(b => <group key={`${a}${b}`} position={[a * (w / 2 - 0.055), b * (h / 2 - 0.055), 0]}>
      <mesh geometry={stud} position={[0, 0, STAND / 2]}><meshStandardMaterial color="#c9a052" metalness={0.8} roughness={0.35} /></mesh>
      <mesh geometry={cap} position={[0, 0, STAND + 0.022]}><meshStandardMaterial color="#c9a052" metalness={0.8} roughness={0.35} /></mesh>
    </group>))}
    {hover && <SceneLabel position={[0, h / 2 + 0.18, 0.15]}><div className="tooltip-label">{label}</div></SceneLabel>}
  </group></group>;
}
