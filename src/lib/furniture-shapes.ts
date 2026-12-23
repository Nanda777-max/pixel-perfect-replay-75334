// Sizes of the furniture built in code, in room units (about twice real life). The 3D models and the
// ball's collision boxes both read from here, so a piece can't be reshaped without its collider.

/** The desk: `x`/`z` is its centre on the floor; everything else is measured from there. */
export const DESK = {
  x: -1.65, z: -2.35,
  width: 2.64, depth: 1.4, height: 1.38,
  /** Underside of the top slab, and of the rails joining the legs just below it. */
  slab: 1.27, rail: 1.05,
  /** Leg centres, and half a leg's thickness at the top and at the floor (the legs taper). */
  legX: 1.21, legZ: 0.59, legTop: 0.075, legFoot: 0.05,
  /** The bars between the legs: high enough for the ball to roll underneath. */
  stretcher: { y: 0.44, height: 0.07, half: 0.028 },
  /** The box the drawer slides in, hanging below the top on the left. */
  housing: { minX: -1.155, maxX: -0.36, minZ: -0.07, maxZ: 0.655, bottom: 0.925 },
  drawer: { x: -0.7725, y: 1.075, front: 0.66, width: 0.715, height: 0.21, slide: 0.574 },
  /** The canvas bag hanging from a hook on the right-hand side. */
  bag: { x: 1.335, z: 0.06, halfX: 0.05, halfZ: 0.2, bottom: 0.5, top: 0.96 },
} as const;

/** Half a desk leg's thickness at height `y`. */
export const deskLegHalf = (y: number) => DESK.legFoot + (DESK.legTop - DESK.legFoot) * Math.min(1, Math.max(0, y / DESK.slab));

/** The mahogany bookcase, facing the room. `shelves` are the heights things stand on. */
export const SHELF = { x: 3.2, z: -2.5, width: 1.16, depth: 0.62, height: 2.6, cornice: 0.05, shelves: [0.3, 0.86, 1.42, 1.98] } as const;

/**
 * The desk chair, facing its own +z. `parts` are the upright cylinders it is made of for collisions
 * (offsets from its centre, turning with the seat), so it can roll under the desk until its back
 * meets the edge, and the ball can roll between them.
 */
export const CHAIR = {
  x: -1.55, z: -0.9, yaw: Math.PI + 0.2, height: 1.42,
  /** Distance of the castors from the middle, and the radius of their wheels. */
  castors: { count: 5, reach: 0.36, wheel: 0.05 },
  parts: [
    { dx: 0, dz: 0, r: 0.42, bottom: 0, top: 0.2 },        // star base
    { dx: 0, dz: 0, r: 0.07, bottom: 0.2, top: 0.6 },      // column
    { dx: 0, dz: 0, r: 0.46, bottom: 0.6, top: 1.02 },     // seat and arms
    { dx: -0.2, dz: -0.3, r: 0.17, bottom: 1.02, top: 1.42 }, { dx: 0.2, dz: -0.3, r: 0.17, bottom: 1.02, top: 1.42 }, // back
  ],
} as const;

/** The wingback armchair and its round footstool; `body` and `stool` are measured from x/z, before the turn. */
export const LOUNGE = {
  x: 1.7, z: 1.35, yaw: -0.6, height: 1.3,
  body: { z: -0.2, halfX: 0.53, halfZ: 0.49, seat: 0.66 },
  stool: { z: 0.66, r: 0.29, height: 0.38 },
} as const;

/** Floor plants: where the pot stands, and how wide and tall the pot is. */
export const POTS = {
  window: { x: -3.65, z: -2.5, r: 0.23, height: 0.4 },
  corner: { x: 3.6, z: 2.6, r: 0.24, height: 0.42 },
  easel: { x: -3.8, z: 2.85, r: 0.21, height: 0.46 },
} as const;

/** The record console, facing the room, and the turntable standing on it. */
export const RECORDS = { x: 3.15, z: 0.45, width: 1.12, depth: 0.6, height: 0.8, leg: 0.13, player: { width: 0.84, depth: 0.56, height: 0.15 } } as const;

/** The round table with the globe: a turned foot and column, open enough for the ball to reach under the top. */
export const GLOBE = { x: 2.5, z: 2.3, top: 0.64, topR: 0.33, thick: 0.05, foot: { r: 0.25, height: 0.1 }, column: 0.066, centre: 1.02, ball: 0.22, ring: 0.25 } as const;

/** The two-drawer keepsake cabinet, its back to the left wall. `width` runs along the wall. */
export const CABINET = { x: -3.98, z: -1.35, width: 0.62, depth: 0.46, height: 0.78, drawers: [0.56, 0.24], slide: 0.3 } as const;

/**
 * The easel, turned towards the room; everything is measured in its own directions (+z faces the painter).
 * Two front legs and one behind, a tray, the canvas, and a palette hanging from the tray.
 */
export const EASEL = {
  x: -3.45, z: 0.55, yaw: 0.5, height: 2.14,
  legs: { x: 0.47, z: 0.06, topX: 0.12, lean: 0.075 }, back: { z: -0.62, topZ: -0.12, topY: 1.98 }, bar: 0.5,
  tray: { y: 0.8, z: 0.075, width: 1.08, depth: 0.16 }, canvas: { width: 0.84, height: 1.05 }, palette: { x: -0.23, y: 0.585, z: 0.175 },
} as const;
