// The desk chair, built in code: channelled teal leather in a bentwood walnut hoop, on a five-legged
// star base with brass castors. Press it and drag to roll it round the room; the castors swivel and
// turn, and it coasts, bumps and pushes the ball. The movement itself is in src/lib/chair-physics.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { type Group, type InstancedMesh, LatheGeometry, Matrix4, Object3D, Plane, Ray, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ROOM, turned } from '@/lib/ball-physics';
import { chairFloor, coastChair, newChair, pullChair } from '@/lib/chair-physics';
import { CHAIR } from '@/lib/furniture-shapes';
import { roomTilt, tiltHold } from '@/lib/room-tilt';
import { feltGravity } from '../gravity';
import { SceneLabel } from '../SceneLabel';
import { Assembled, cord, cushion, cutout, disc, HitBox, Kit, material, noRay, PALETTE, reshape, rim, type Vec } from './kit';

const { count: LEGS, reach: REACH, wheel: WHEEL } = CHAIR.castors;
const TEAL = '#1d5560', PIPING = '#d9a441';

function buildBase() {
  const kit = new Kit(51);
  for (let i = 0; i < LEGS; i++) { // walnut legs with brass tips, falling away from the hub
    const a = (i / LEGS) * Math.PI * 2, side: Vec = [0, a - Math.PI / 2, 0]; const [x, z] = [Math.sin(a), Math.cos(a)];
    const leg = cutout([[0.03, 0.15], [0.2, 0.146], [0.34, 0.112], [0.34, 0.146], [0.2, 0.2], [0.05, 0.238]], 0.052).translate(0, 0, -0.026);
    kit.wood(leg, { turn: side, grain: 'x', tint: PALETTE.walnut });
    kit.add('metal', new RoundedBoxGeometry(0.062, 0.044, 0.07, 2, 0.014), { at: [x * REACH, 0.128, z * REACH], turn: [0, a, 0], tint: PALETTE.brass });
  }
  kit.wood(new LatheGeometry([[0, 0.13], [0.05, 0.13], [0.066, 0.146], [0.066, 0.225], [0.05, 0.246], [0, 0.246]].map(([x, y]) => new Vector2(x, y)), 24), { grain: 'y', tint: PALETTE.walnutDark });
  kit.add('metal', disc(0.054, 0.016, 28), { at: [0, 0.25, 0], tint: PALETTE.brass });
  kit.add('matte', disc(0.041, 0.2, 24), { at: [0, 0.345, 0], tint: PALETTE.ink });
  kit.add('metal', disc(0.046, 0.014, 24), { at: [0, 0.445, 0], tint: PALETTE.brass });
  kit.add('metal', disc(0.026, 0.16, 20), { at: [0, 0.51, 0], tint: PALETTE.steel });
  return kit.build();
}

const BACK_W = 0.62, BACK_H = 0.66, SEAT_W = 0.72, SEAT_D = 0.68;
/** Where the back sits, and how far it leans. */
const BACK_AT: Vec = [0, 1.085, -0.345], LEAN: Vec = [-0.13, 0, 0];
/** The back wraps gently round the sitter and curves in at the waist. */
const wrap = (x: number, y: number, z: number): Vec => [x, y, z + 0.42 * x * x + 0.05 * Math.cos((y / BACK_H) * Math.PI * 1.6)];
/** The seat dips in the middle and rolls over at the front (towards -y before it is laid flat). */
const saddle = (x: number, y: number, z: number): Vec => [x, y, z - 0.022 * Math.max(0, 1 - (x / 0.3) ** 2) * Math.max(0, 1 - (y / 0.3) ** 2) - 0.5 * Math.max(0, -y - 0.2) ** 2 * 5];

function buildSeat() {
  const kit = new Kit(53);
  // Under the seat: the swivel plate and its height lever.
  kit.add('metal', new RoundedBoxGeometry(0.24, 0.036, 0.26, 1, 0.01), { at: [0, 0.592, -0.02], tint: '#8d8f8c' });
  kit.add('metal', cord([[0.1, 0.588, 0.03], [0.24, 0.584, 0.04], [0.35, 0.594, 0.05]], 0.0085, { segments: 10 }), { tint: PALETTE.steel });
  kit.add('matte', disc(0.0165, 0.07, 14), { at: [0.375, 0.596, 0.052], turn: [0, 0, Math.PI / 2 + 0.1], tint: PALETTE.ink });
  // Seat: walnut pan, leather cushion with channels running front to back, contrast piping.
  kit.board([SEAT_W - 0.05, 0.034, SEAT_D - 0.05], { at: [0, 0.627, 0.005], radius: 0.016, smooth: 2, grain: 'x' });
  const flat: Vec = [-Math.PI / 2, 0, 0], onSeat: Vec = [0, 0.694, 0.01];
  kit.add('leather', reshape(cushion(SEAT_W, SEAT_D, 0.15, { edge: 0.42, corner: 0.08, segments: [36, 12], ribs: 6, weave: 5 }), saddle), { at: onSeat, turn: flat, tint: TEAL });
  kit.add('leather', rim(SEAT_W, SEAT_D, 0.08, 0.0085, saddle), { at: onSeat, turn: flat, tint: PIPING });
  // Back: the same leather on both sides, held in a bent walnut hoop.
  kit.add('leather', reshape(cushion(BACK_W, BACK_H, 0.12, { edge: 0.4, corner: 0.09, segments: [36, 14], ribs: 6, bothSides: true, weave: 5 }), wrap), { at: BACK_AT, turn: LEAN, tint: TEAL });
  kit.wood(rim(BACK_W + 0.02, BACK_H + 0.02, 0.09, 0.0205, wrap, 8), { at: BACK_AT, turn: LEAN, grain: 'y', tint: PALETTE.walnut });
  for (const s of [-1, 1]) {
    // Brass stays from under the seat up to the hoop.
    kit.add('metal', cord([[s * 0.15, 0.612, -0.22], [s * 0.15, 0.606, -0.35], [s * 0.155, 0.66, -0.418], [s * 0.16, 0.8, -0.396]], 0.0125, { segments: 18, sides: 8 }), { tint: PALETTE.brass });
    // Arms: a brass loop with a walnut rest and a leather pad.
    const x = s * 0.415;
    kit.add('metal', cord([[s * 0.3, 0.614, -0.16], [s * 0.4, 0.62, -0.165], [x, 0.7, -0.17], [x, 0.93, -0.15], [x, 0.965, -0.1]], 0.0125, { segments: 22, sides: 8 }), { tint: PALETTE.brass });
    kit.add('metal', cord([[s * 0.3, 0.614, 0.1], [s * 0.4, 0.62, 0.105], [x, 0.7, 0.12], [x, 0.93, 0.13], [x, 0.965, 0.08]], 0.0125, { segments: 22, sides: 8 }), { tint: PALETTE.brass });
    kit.board([0.074, 0.026, 0.4], { at: [x, 0.974, 0], radius: 0.012, smooth: 3 });
    kit.add('leather', new RoundedBoxGeometry(0.062, 0.03, 0.27, 2, 0.013), { at: [x, 0.996, 0.02], tint: TEAL });
  }
  return kit.build();
}

/** One castor, twin wheels and a hood, rolling towards +z with its axle trailing behind the stem. */
const TRAIL = 0.02;
function buildCastor() {
  const wheels = new Kit(55), hood = new Kit(56);
  for (const s of [-1, 1]) {
    wheels.add('metal', disc(WHEEL, 0.02, 22), { at: [s * 0.0165, 0, 0], turn: [0, 0, Math.PI / 2], tint: '#33302c' });
    wheels.add('metal', disc(WHEEL * 0.56, 0.024, 18), { at: [s * 0.0165, 0, 0], turn: [0, 0, Math.PI / 2], tint: PALETTE.brass });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; wheels.add('metal', disc(0.0052, 0.026, 8), { at: [s * 0.0165, Math.sin(a) * 0.0165, Math.cos(a) * 0.0165], turn: [0, 0, Math.PI / 2], tint: '#33302c' }); }
  }
  hood.add('metal', new RoundedBoxGeometry(0.03, 0.05, 0.04, 1, 0.008), { at: [0, 0.085, -TRAIL * 0.4], tint: PALETTE.brass });
  hood.add('metal', disc(0.011, 0.04, 10), { at: [0, 0.108, 0], tint: PALETTE.steel });
  hood.add('metal', disc(0.0085, 0.066, 10), { at: [0, WHEEL, -TRAIL], turn: [0, 0, Math.PI / 2], tint: PALETTE.steel });
  return { wheels: wheels.build()[0]!.geometry, hood: hood.build()[0]!.geometry };
}

let parts: { base: ReturnType<typeof buildBase>; seat: ReturnType<typeof buildSeat>; castor: ReturnType<typeof buildCastor> } | undefined;
const chairParts = () => (parts ??= { base: buildBase(), seat: buildSeat(), castor: buildCastor() });

/** What can be grabbed, kept close to the chair's real outline so the drawer and rug behind it stay reachable. */
const SEAT_HITS: { min: Vec; max: Vec }[] = [
  { min: [-0.37, 0.58, -0.35], max: [0.37, 0.79, 0.37] }, { min: [-0.46, 0.93, -0.21], max: [-0.37, 1.02, 0.21] }, { min: [0.37, 0.93, -0.21], max: [0.46, 1.02, 0.21] },
];
const BACK_HITS: { min: Vec; max: Vec }[] = [[0.02, -0.075], [-0.045, 0.025]].map(([w, h]) => ({ min: [-BACK_W / 2 - w!, -BACK_H / 2 - h!, -0.05], max: [BACK_W / 2 + w!, BACK_H / 2 + h!, 0.08] })); // two, crossed: its corners are round
const BASE_HIT: { min: Vec; max: Vec } = { min: [-0.36, 0, -0.36], max: [0.36, 0.26, 0.36] };

export function DeskChair({ reduced }: { reduced: boolean }) {
  const { base, seat, castor } = useMemo(chairParts, []);
  const root = useRef<Group>(null), seatRef = useRef<Group>(null), baseRef = useRef<Group>(null), wheels = useRef<InstancedMesh>(null), hoods = useRef<InstancedMesh>(null);
  const { camera, gl, raycaster } = useThree();
  const controls = useThree(s => s.controls) as unknown as OrbitControlsImpl | null;
  const [hover, setHover] = useState(false); const [held, setHeld] = useState(false);
  const sim = useMemo(() => ({ chair: newChair(), drag: null as null | { pointer: number; grab: { x: number; z: number }; target: Vector3; moved: boolean }, settled: false }), []);
  const tmp = useMemo(() => ({ ndc: new Vector2(), ray: new Ray(), inv: new Matrix4(), plane: new Plane(new Vector3(0, 1, 0), 0), hit: new Vector3(), gravity: new Vector3(), part: new Object3D() }), []);

  useEffect(() => {
    const el = gl.domElement;
    const move = (e: PointerEvent) => {
      const d = sim.drag; if (!d || e.pointerId !== d.pointer) return;
      const r = el.getBoundingClientRect(); tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(tmp.ndc, camera);
      // The chair lives inside the (possibly tilted) room, so find the pointer in the room's own frame.
      tmp.ray.copy(raycaster.ray); const room = root.current?.parent; if (room) tmp.ray.applyMatrix4(tmp.inv.copy(room.matrixWorld).invert());
      if (!tmp.ray.intersectPlane(tmp.plane, tmp.hit)) return; // pointing above the horizon
      d.target.set(Math.min(ROOM.maxX + 1, Math.max(ROOM.minX - 1, tmp.hit.x)), 0, Math.min(ROOM.maxZ + 1, Math.max(ROOM.minZ - 1, tmp.hit.z))); d.moved = true;
    };
    const up = (e: PointerEvent) => {
      const d = sim.drag; if (!d || e.pointerId !== d.pointer) return;
      sim.drag = null; setHeld(false); tiltHold.active = false; document.body.style.cursor = 'auto'; if (controls) controls.enabled = !roomTilt.isOn();
      if (reduced) { sim.chair.v.set(0, 0, 0); sim.chair.spin = 0; } sim.settled = false;
      if (!d.moved) return; // letting go after a drag must not count as a click on whatever is behind
      const swallow = (c: MouseEvent) => c.stopPropagation(); window.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', swallow, true), 0);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [camera, controls, gl, raycaster, reduced, sim, tmp]);

  const grab = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation(); const room = root.current?.parent; if (!room || sim.drag) return;
    const c = sim.chair, at = room.worldToLocal(tmp.hit.copy(e.point)); tmp.plane.constant = -at.y; // pulled along at the height it was grabbed
    sim.drag = { pointer: e.pointerId, grab: turned(at.x - c.p.x, at.z - c.p.z, -c.seat), target: at.clone(), moved: false };
    setHeld(true); tiltHold.active = true; if (controls) controls.enabled = false; document.body.style.cursor = 'grabbing';
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20), c = sim.chair; let moving = true;
    if (sim.drag) pullChair(c, sim.drag.grab, sim.drag.target, dt);
    else { moving = coastChair(c, dt, feltGravity(camera, tmp.gravity)); if (!moving && sim.settled) return; }
    if (!root.current || !seatRef.current || !baseRef.current || !wheels.current || !hoods.current) return;
    const floor = chairFloor(c), y = root.current.position.y; const next = reduced ? floor : y + (floor - y) * (1 - Math.exp(-18 * dt)); // up onto the rug
    root.current.position.set(c.p.x, next, c.p.z); seatRef.current.rotation.y = c.seat; baseRef.current.rotation.y = c.base;
    c.castors.forEach((w, i) => {
      const a = (i / LEGS) * Math.PI * 2, p = tmp.part; p.rotation.set(0, w.heading, 0, 'YXZ'); p.position.set(Math.sin(a) * REACH, 0, Math.cos(a) * REACH); p.updateMatrix(); hoods.current!.setMatrixAt(i, p.matrix);
      p.position.x -= Math.sin(w.heading) * TRAIL; p.position.y = WHEEL; p.position.z -= Math.cos(w.heading) * TRAIL; p.rotation.x = w.roll; p.updateMatrix(); wheels.current!.setMatrixAt(i, p.matrix);
    });
    hoods.current.instanceMatrix.needsUpdate = true; wheels.current.instanceMatrix.needsUpdate = true;
    sim.settled = !moving && Math.abs(floor - next) < 1e-4;
  });

  const metal = material('metal');
  return <group ref={root} position={[CHAIR.x, 0, CHAIR.z]} onPointerDown={grab} onClick={e => e.stopPropagation()}
    onPointerOver={e => { e.stopPropagation(); setHover(true); if (!sim.drag) document.body.style.cursor = 'grab'; }} onPointerOut={() => { setHover(false); if (!sim.drag) document.body.style.cursor = 'auto'; }}>
    <group ref={baseRef}>
      <Assembled pieces={base} />
      <instancedMesh ref={hoods} args={[castor.hood, metal, LEGS]} raycast={noRay} frustumCulled={false} castShadow />
      <instancedMesh ref={wheels} args={[castor.wheels, metal, LEGS]} raycast={noRay} frustumCulled={false} castShadow />
    </group>
    <HitBox {...BASE_HIT} />
    <group ref={seatRef} rotation={[0, CHAIR.yaw, 0]}>
      <Assembled pieces={seat} />
      {SEAT_HITS.map((h, i) => <HitBox key={i} {...h} />)}
      <group position={BACK_AT} rotation={LEAN}>{BACK_HITS.map((h, i) => <HitBox key={i} {...h} />)}</group>
    </group>
    {hover && !held && <SceneLabel position={[0, CHAIR.height + 0.2, 0]}><div className="tooltip-label">Drag me around the room</div></SceneLabel>}
  </group>;
}
