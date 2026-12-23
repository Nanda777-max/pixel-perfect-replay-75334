import { existingImage } from '@/content/media';

const still = (name: string) => existingImage(`/images/room/${name}.webp`);

/**
 * A picture of the room from its opening camera position, shown while the 3D room gets ready behind it.
 * Each one is cut around the middle of the view, so the live room fades in exactly on top (see .room-still in
 * styles.css). The three views match the three camera positions in CameraRig: wide, tall phone, low landscape.
 */
export function RoomStill() {
  const wide = still('wide'), tall = still('tall'), low = still('low');
  if (!wide) return null;
  return <picture className="room-still" aria-hidden="true">
    {low && <source media="(max-height:520px) and (orientation:landscape)" srcSet={low} />}
    {tall && <source media="(max-width:639px)" srcSet={tall} />}
    <img src={wide} alt="" fetchPriority="high" draggable={false} />
  </picture>;
}
