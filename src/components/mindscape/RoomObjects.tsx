// Content-driven room objects: the desk portrait, the poster wall and the framed displays.
// Personal content comes from src/content/*, never from here. Furniture lives in ./furniture.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { CanvasTexture, Group, SRGBColorSpace, Texture, TextureLoader } from 'three';
import { SceneLabel } from './SceneLabel';
import { posters, posterLayout } from '@/content/posters';
import { existingImage, portraitImage } from '@/content/media';
import type { Section } from '@/content/room';
import { fontsReady } from './frameArt';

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

/** Crop a texture to fill a frame of the given aspect, centred, without stretching. */
function coverCrop(texture: Texture, frameAspect: number) {
  const a = aspectOf(texture) ?? frameAspect;
  if (a > frameAspect) { texture.repeat.set(frameAspect / a, 1); texture.offset.set((1 - frameAspect / a) / 2, 0); }
  else { texture.repeat.set(1, a / frameAspect); texture.offset.set(0, (1 - a / frameAspect) / 2); }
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
function PosterFrame({ index, slot, onSelect }: { index: number; slot: { x: number; y: number; width: number; height: number }; onSelect: (id: Section, index?: number) => void }) {
  const poster = posters[index]!;
  const image = useSafeTexture(existingImage(poster.image));
  const placeholder = useMemo(() => placeholderTexture('poster', index % 2 ? '#e9c9bd' : '#efe0a8', index), [index]);
  const a = aspectOf(image) ?? 2 / 3;
  // Fit the frame to the image's own aspect inside its slot: no stretching, no cropping.
  const [w, h] = a > slot.width / slot.height ? [slot.width, slot.width / a] : [slot.height * a, slot.height];
  const { hover, bind } = useHover();
  return <group position={[slot.x, slot.y, 0]} onClick={e => { e.stopPropagation(); onSelect('posters', index); }} {...bind}>
    <mesh castShadow><boxGeometry args={[w + 0.07, h + 0.07, 0.04]} /><meshStandardMaterial color="#6b4f37" roughness={0.7} /></mesh>
    <mesh position={[0, 0, 0.021]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={image ?? placeholder} roughness={0.8} /></mesh>
    {hover && <SceneLabel position={[0, h / 2 + 0.2, 0.1]}><div className="tooltip-label">{poster.title || 'Little influences'}</div></SceneLabel>}
  </group>;
}
export function PosterWall({ position, onSelect }: { position: Vec; onSelect: (id: Section, index?: number) => void }) {
  const slots = useMemo(() => posterLayout(posters.length), []);
  return <group position={position} rotation={[0, Math.PI / 2, 0]}>{slots.map((slot, i) => <PosterFrame key={posters[i]?.id ?? i} index={i} slot={slot} onSelect={onSelect} />)}</group>;
}

// ── Framed displays (education, journey, research) ──────────────────────────
/** A canvas drawing as a texture, redrawn once the site fonts have loaded. */
export function useDrawnTexture(draw: () => HTMLCanvasElement) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null);
  useEffect(() => {
    let live = true; let made: CanvasTexture | null = null;
    fontsReady().then(() => { if (!live) return; made = new CanvasTexture(draw()); made.colorSpace = SRGBColorSpace; made.anisotropy = 8; setTexture(made); });
    return () => { live = false; made?.dispose(); };
  }, [draw]);
  return texture;
}

export function FramedDisplay({ id, position, label, draw, photo, onSelect }: { id: Section; position: Vec; label: string; draw: () => HTMLCanvasElement; photo: string; onSelect: (id: Section) => void }) {
  const art = useDrawnTexture(draw);
  const image = useSafeTexture(existingImage(photo));
  const W = 0.85, H = 0.57;
  const map = useMemo(() => { if (image) coverCrop(image, W / H); return image ?? art; }, [image, art]);
  const group = useRef<Group>(null);
  const { hover, bind } = useHover();
  useFrame((_, dt) => { if (group.current) { const s = group.current.scale.x + ((hover ? 1.04 : 1) - group.current.scale.x) * (1 - Math.exp(-10 * Math.min(dt, 0.05))); group.current.scale.setScalar(s); } });
  return <group ref={group} position={position} onClick={e => { e.stopPropagation(); onSelect(id); }} {...bind}>
    <mesh castShadow receiveShadow><boxGeometry args={[1, 0.72, 0.08]} /><meshStandardMaterial color={hover ? '#b98a5c' : '#9a6b45'} roughness={0.6} /></mesh>
    <mesh position={[0, 0, 0.041]}><boxGeometry args={[0.9, 0.62, 0.01]} /><meshStandardMaterial color="#f4ecd8" roughness={0.9} /></mesh>
    {/* The key makes a fresh material once the picture arrives: one compiled without a picture never shows it. */}
    <mesh position={[0, 0, 0.047]}><planeGeometry args={[W, H]} /><meshStandardMaterial key={map ? 'picture' : 'blank'} map={map} color={map ? '#ffffff' : '#f4ecd8'} roughness={0.8} emissive="#fff3d6" emissiveIntensity={hover ? 0.12 : 0} /></mesh>
    {hover && <SceneLabel position={[0, 0.55, 0.1]}><div className="tooltip-label">{label}</div></SceneLabel>}
  </group>;
}
