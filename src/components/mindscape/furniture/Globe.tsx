// The globe on its round table, built in code: a turned mahogany pedestal, a top inlaid with a compass
// rose, and a brass-mounted globe tinted like an old atlas. The countries come from src/lib/countries.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, CanvasTexture, type Group, LatheGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2 } from 'three';
import type { Section } from '@/content/room';
import { drawWorldMap, loadCountries } from '@/lib/countries';
import { GLOBE } from '@/lib/furniture-shapes';
import { useHover } from '../RoomObjects';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cutout, disc, HitBox, Kit, PALETTE, type Vec } from './kit';

const { top: TOP, topR, thick, foot, centre, ball: R, ring: RING } = GLOBE, TILT = 0.41;
const lathe = (points: [number, number][], segments: number) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

function buildTable() {
  const kit = new Kit(93), WOOD = { tint: '#6a2f1e' }, under = TOP - thick;
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; kit.add('metal', new SphereGeometry(0.032, 14, 8).scale(1, 0.62, 1), { at: [Math.sin(a) * 0.19, 0.02, Math.cos(a) * 0.19], tint: PALETTE.brass }); }
  // Foot and column, turned in one piece.
  kit.wood(lathe([[0, 0.03], [foot.r - 0.02, 0.03], [foot.r, 0.042], [foot.r - 0.004, 0.056], [foot.r - 0.03, 0.066], [foot.r - 0.035, 0.078], [0.14, 0.094], [0.085, 0.118], [0.058, 0.15], [0.05, 0.17], [0.062, 0.185], [0.044, 0.2], [0.036, 0.23], [0.045, 0.28], [0.062, 0.335], [0.066, 0.365], [0.058, 0.4], [0.04, 0.43], [0.034, 0.46], [0.052, 0.476], [0.052, 0.488], [0.036, 0.502], [0.045, 0.535], [0.09, 0.565], [0.15, under], [0, under]], 32), { grain: 'y', ...WOOD });
  for (const [y, r] of [[0.172, 0.0535], [0.482, 0.0545]] as const) kit.add('metal', new TorusGeometry(r, 0.0045, 6, 28).rotateX(Math.PI / 2), { at: [0, y, 0], tint: PALETTE.brass });
  // Top, with a rounded edge and a groove beneath it.
  kit.wood(lathe([[0, under], [topR - 0.05, under], [topR - 0.036, under + 0.008], [topR - 0.012, under + 0.012], [topR, under + 0.024], [topR - 0.003, under + 0.038], [topR - 0.014, TOP - 0.002], [topR - 0.03, TOP], [0, TOP]], 48), { tint: '#7d4c2e' });
  // The inlay (let well into the top, so its thin parts don't shadow themselves): a dark ring, brass stringing, and a sixteen-pointed compass rose, half light and half dark on every point.
  const flat: Vec = [-Math.PI / 2, 0, 0], ring = (inner: number, outer: number, y: number) => lathe([[outer, y - 0.014], [outer, y], [inner, y], [inner, y - 0.014]], 48);
  kit.wood(ring(0.268, 0.29, TOP + 0.001), { tint: '#3d1a11' }); for (const r of [0.2665, 0.2915]) kit.add('metal', ring(r - 0.0016, r + 0.0016, TOP + 0.0016), { tint: PALETTE.brass });
  for (const [points, turn, long, wide, y] of [[8, Math.PI / 8, 0.205, 0.105, 0.0008], [4, Math.PI / 4, 0.235, 0.095, 0.0016], [4, 0, 0.262, 0.085, 0.0024]] as const) for (let i = 0; i < points; i++) {
    const a = turn + (i / points) * Math.PI * 2, w = wide * Math.sin(Math.PI / 8), d = wide * Math.cos(Math.PI / 8);
    for (const s of [-1, 1]) kit.wood(cutout(s < 0 ? [[0, 0], [0, long], [-w, d]] : [[0, 0], [w, d], [0, long]], 0.014), { at: [0, TOP + y - 0.0132, 0], turn: [flat[0], 0, a], grain: 'y', tint: s < 0 ? '#c99a5c' : '#4a2014' });
  }
  return kit.build();
}

/** The stand, measured from the table top: a turned base, and a brass arm that holds the globe by its poles. */
function buildStand() {
  const kit = new Kit(95), y = centre - TOP;
  kit.wood(lathe([[0, 0.002], [0.112, 0.002], [0.124, 0.012], [0.12, 0.026], [0.098, 0.034], [0.07, 0.04], [0.036, 0.056], [0.024, 0.078], [0.034, 0.094], [0.03, 0.106], [0.018, 0.116], [0, 0.118]], 32), { grain: 'y', tint: '#4a2117' });
  kit.add('metal', new TorusGeometry(0.0985, 0.004, 6, 36).rotateX(Math.PI / 2), { at: [0, 0.0345, 0], tint: PALETTE.brass }); kit.add('metal', disc(0.0125, 0.03, 14), { at: [0, 0.124, 0], tint: PALETTE.brass });
  const place = { at: [0, y, 0] as Vec, turn: [0, 0, TILT] as Vec, tint: PALETTE.brass };
  // The arm runs from the north pole round the far side to the south pole, passing the stand on its way.
  kit.add('metal', new TorusGeometry(RING, 0.0075, 6, 44, Math.PI + 0.24).scale(1, 1, 2).rotateZ(Math.PI / 2 - 0.12), place);
  for (let i = 1; i < 12; i++) { const a = Math.PI / 2 + (i / 12) * Math.PI, r = RING + 0.0075; kit.add('metal', new BoxGeometry(0.003, i % 3 ? 0.0016 : 0.003, i % 3 ? 0.013 : 0.02).rotateZ(a).translate(Math.cos(a) * r, Math.sin(a) * r, 0), { ...place, tint: '#6b4a1c' }); } // degrees
  for (const s of [-1, 1]) { kit.add('metal', disc(0.005, RING - R + 0.02, 8).translate(0, s * (RING + R) / 2, 0), place); kit.add('metal', new SphereGeometry(0.0135, 12, 8).translate(0, s * (RING + 0.016), 0), place); kit.add('metal', disc(0.024, 0.004, 16).translate(0, s * (R + 0.001), 0), place); }
  return kit.build();
}

/** The world map, aged: warm paper tones and a fine grid of latitude and longitude. */
function atlas(map: HTMLCanvasElement) {
  const g = map.getContext('2d'), w = map.width, h = map.height; if (!g) return map;
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e2bf82'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(70,45,22,.26)'; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i < 24; i++) { g.moveTo((i / 24) * w + 0.5, h / 12); g.lineTo((i / 24) * w + 0.5, h - h / 12); }
  for (let i = 1; i < 12; i++) { g.moveTo(0, (i / 12) * h + 0.5); g.lineTo(w, (i / 12) * h + 0.5); } g.stroke();
  g.strokeStyle = 'rgba(150,50,24,.65)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); // the equator
  return map;
}

let parts: { table: ReturnType<typeof buildTable>; stand: ReturnType<typeof buildStand> } | undefined;
const globeParts = () => (parts ??= { table: buildTable(), stand: buildStand() });
const sphere = new SphereGeometry(R, 48, 32);
const BASE_HIT: { min: Vec; max: Vec } = { min: [-0.12, 0, -0.12], max: [0.12, 0.14, 0.12] };

export function GlobeTable({ onSelect, reduced }: { onSelect: (id: Section) => void; reduced: boolean }) {
  const { table, stand } = useMemo(globeParts, []);
  const [map, setMap] = useState<CanvasTexture | null>(null); const globe = useRef<Group>(null);
  useEffect(() => {
    let live = true, made: CanvasTexture | null = null;
    loadCountries().then(f => { if (!live) return; made = new CanvasTexture(atlas(drawWorldMap(f))); made.colorSpace = SRGBColorSpace; made.anisotropy = 4; setMap(made); }).catch(() => {});
    return () => { live = false; made?.dispose(); };
  }, []);
  useFrame((_, dt) => { if (globe.current && !reduced) globe.current.rotation.y += Math.min(dt, 0.05) * 0.12; });
  const { hover, bind } = useHover();
  return <group position={[GLOBE.x, 0, GLOBE.z]}>
    <Assembled pieces={table} shadowless={['metal']} />
    <group position={[0, TOP, 0]} onClick={e => { e.stopPropagation(); onSelect('travel'); }} {...bind}>
      <Assembled pieces={stand} />
      <group position={[0, centre - TOP, 0]} rotation={[0, 0, TILT]}>
        <group ref={globe}><mesh geometry={sphere} castShadow><meshStandardMaterial key={map ? 'map' : 'blank'} map={map} color={map ? '#ffffff' : '#b9a878'} roughness={0.42} /></mesh></group>
      </group>
      <HitBox {...BASE_HIT} />
      {hover && <SceneLabel position={[0, 0.8, 0]}><div className="tooltip-label">A world of memories</div></SceneLabel>}
    </group>
  </group>;
}
