// The desk lamp, built in code: a glazed stoneware base on a walnut foot, brass fittings, and a pleated
// linen shade that glows when it is switched on. Clicking it turns it on and off.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, CylinderGeometry, DoubleSide, LatheGeometry, MeshStandardMaterial, type PointLight, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useHover, WARM_LIGHT } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cord, disc, HitBox, Kit, PALETTE, type Vec } from './kit';
import { clothTextures } from './textures';

const HEIGHT = 0.67, SHADE = { bottom: 0.338, top: 0.606, wide: 0.17, narrow: 0.118 };
const lathe = (points: [number, number][], segments: number) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

function buildLamp() {
  const kit = new Kit(103), { bottom, top, wide, narrow } = SHADE;
  kit.wood(lathe([[0, 0], [0.084, 0], [0.09, 0.007], [0.088, 0.016], [0.07, 0.022], [0, 0.022]], 28), { grain: 'x', tint: PALETTE.walnutDark });
  kit.add('metal', new TorusGeometry(0.063, 0.0045, 6, 28).rotateX(Math.PI / 2), { at: [0, 0.025, 0], tint: PALETTE.brass });
  // The body: a deep blue glaze that breaks to cream round the shoulder, with two fine bands.
  const glaze = (_: number, y: number) => (y > 0.196 && y < 0.226 ? '#dcc99c' : (y > 0.172 && y < 0.182) || (y > 0.238 && y < 0.246) ? '#b06a2c' : y < 0.04 ? '#a8855a' : '#17434f');
  kit.add('glaze', lathe([[0.048, 0.022], [0.06, 0.034], [0.066, 0.04], [0.082, 0.066], [0.0935, 0.1], [0.097, 0.13], [0.0935, 0.158], [0.088, 0.172], [0.083, 0.182], [0.074, 0.196], [0.05, 0.226], [0.041, 0.238], [0.036, 0.246], [0.031, 0.258], [0.03, 0.268], [0, 0.27]], 32), { tint: glaze });
  // Brass collar, stem and socket, the pull chain, and the frame that carries the shade.
  kit.add('metal', lathe([[0, 0.268], [0.032, 0.268], [0.032, 0.276], [0.014, 0.282], [0.009, 0.29], [0.009, 0.318], [0.02, 0.324], [0.021, 0.37], [0.016, 0.378], [0, 0.378]], 20), { tint: PALETTE.brass });
  kit.add('metal', cord([[0.02, 0.335, 0.012], [0.05, 0.33, 0.034], [0.058, 0.31, 0.04], [0.058, 0.26, 0.04]], 0.0022, { segments: 14, sides: 5 }), { tint: PALETTE.brass }); kit.add('metal', new SphereGeometry(0.0085, 10, 8), { at: [0.058, 0.254, 0.04], tint: PALETTE.brass });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; kit.add('metal', cord([[0, top + 0.012, 0], [Math.sin(a) * narrow * 0.55, top + 0.008, Math.cos(a) * narrow * 0.55], [Math.sin(a) * narrow, top - 0.004, Math.cos(a) * narrow]], 0.0026, { segments: 6, sides: 5 }), { tint: PALETTE.brass }); }
  kit.add('metal', lathe([[0, 0], [0.012, 0], [0.012, 0.006], [0.005, 0.012], [0.012, 0.026], [0.013, 0.034], [0.008, 0.044], [0, 0.05]], 16), { at: [0, top + 0.012, 0], tint: PALETTE.brass });
  // Braid round both edges of the shade.
  for (const [r, y] of [[wide, bottom], [narrow, top]] as const) kit.add('matte', new TorusGeometry(r, 0.0048, 5, 48).rotateX(Math.PI / 2), { at: [0, y, 0], tint: '#8a5a24' });
  return kit.build();
}

/** The pleated shade and the bulb inside it, as one shape: both light up together. */
function buildShade() {
  const { bottom, top, wide, narrow } = SHADE, PLEATS = 44; const g = new CylinderGeometry(narrow, wide, top - bottom, PLEATS * 2, 1, true).translate(0, (top + bottom) / 2, 0), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (i % (PLEATS * 2 + 1) % 2) { p.setX(i, p.getX(i) * 0.962); p.setZ(i, p.getZ(i) * 0.962); }
  const pleats = g.toNonIndexed(); pleats.computeVertexNormals();
  const bulb = new SphereGeometry(0.034, 14, 10).scale(1, 1.2, 1).translate(0, 0.412, 0).toNonIndexed(), uv = bulb.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.36);
  return mergeGeometries([pleats, bulb])!;
}

/** Lit from inside, linen is brightest level with the bulb and falls off towards its edges. */
function glow() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d');
  if (g) { const fade = g.createLinearGradient(0, 0, 0, 64); for (const [at, v] of [[0, 128], [0.35, 200], [0.64, 255], [0.85, 220], [1, 170]] as const) fade.addColorStop(at, `rgb(${v},${v},${v})`); g.fillStyle = fade; g.fillRect(0, 0, 4, 64); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

let parts: { base: ReturnType<typeof buildLamp>; shade: ReturnType<typeof buildShade> } | undefined;
const lampParts = () => (parts ??= { base: buildLamp(), shade: buildShade() });
const HIT: { min: Vec; max: Vec }[] = [{ min: [-0.165, SHADE.bottom, -0.165], max: [0.165, HEIGHT, 0.165] }, { min: [-0.095, 0, -0.095], max: [0.095, SHADE.bottom, 0.095] }];

export function WarmLamp({ position, on, onToggle, reduced }: { position: Vec; on: boolean; onToggle: () => void; reduced: boolean }) {
  const { base, shade } = useMemo(lampParts, []);
  const linen = useMemo(() => { const weave = clothTextures().map.clone(); weave.repeat.set(26, 7); return new MeshStandardMaterial({ map: weave, color: '#e3d2ac', emissive: WARM_LIGHT, emissiveMap: glow(), emissiveIntensity: 0, roughness: 0.95, side: DoubleSide }); }, []);
  useEffect(() => () => { linen.map?.dispose(); linen.emissiveMap?.dispose(); linen.dispose(); }, [linen]);
  const light = useRef<PointLight>(null); const level = useRef(on ? 1 : 0);
  useFrame((_, dt) => {
    const target = on ? 1 : 0; level.current = reduced ? target : level.current + (target - level.current) * (1 - Math.exp(-5 * Math.min(dt, 0.05)));
    if (light.current) light.current.intensity = level.current * 16;
    linen.emissiveIntensity = level.current * 0.95;
  });
  const { hover, bind } = useHover();
  return <group position={position} onClick={e => { e.stopPropagation(); onToggle(); }} {...bind}>
    <Assembled pieces={base} shadowless={['metal', 'matte', 'wood']} />
    <mesh geometry={shade} material={linen} castShadow receiveShadow raycast={() => null} />
    <pointLight ref={light} position={[0, HEIGHT * 0.72, 0.05]} color={WARM_LIGHT} intensity={0} distance={4.2} decay={1.5} />
    {HIT.map((h, i) => <HitBox key={i} {...h} />)}
    {hover && <SceneLabel position={[0, HEIGHT + 0.13, 0]}><div className="tooltip-label">{on ? 'Switch the lamp off' : 'Switch the lamp on'}</div></SceneLabel>}
  </group>;
}
