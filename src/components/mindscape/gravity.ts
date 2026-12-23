import { type Camera, Vector3 } from 'three';
import { GRAVITY, roomGravity } from '@/lib/ball-physics';
import { motion } from '@/lib/motion';
import { tiltApplied } from '@/lib/room-tilt';

const right = new Vector3(), forward = new Vector3();
/**
 * Gravity as felt inside the room: tipped by the room tilt actually drawn this frame, plus the
 * phone's tilt (relative to how the screen is looking at the room). Camera orbit never enters here.
 */
export function feltGravity(camera: Camera, out: Vector3) {
  const t = motion.get(); camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); right.set(-forward.z, 0, forward.x);
  return roomGravity(GRAVITY, tiltApplied.x, tiltApplied.z, out).addScaledVector(right, t.tiltX * GRAVITY * 0.7).addScaledVector(forward, -t.tiltY * GRAVITY * 0.7);
}
