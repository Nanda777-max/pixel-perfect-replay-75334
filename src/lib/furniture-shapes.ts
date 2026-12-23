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
