import type { ReelScene } from "./reel-ring";

const DEGREES = Math.PI / 180;

/**
 * The pose of a single card on the ring.
 *
 * `reelPose` is the only place that decides where a card is. The loader, the
 * reveal and the idle spin all read from it, so the entrance and the carousel
 * can never disagree about the state of the ring.
 */
export type ReelPose = {
  /** Offset from the ring centre on the horizontal axis, in pixels. */
  x: number;
  /** Offset from the ring centre on the vertical axis, in pixels. */
  y: number;
  /** Depth from the projection plane. Negative is further from the camera. */
  z: number;
  /** Rotation about the vertical axis, in degrees. */
  yaw: number;
  /** Scale of the card. */
  scale: number;
  /** 0 is invisible, 1 is fully painted. */
  appear: number;
  /** True when the card has passed behind the camera and cannot be seen. */
  behindCamera: boolean;
};

/**
 * How much of the formation timeline a single card spends swinging out.
 *
 * The remaining part is the gap between one card leaving and the next one
 * starting, so the deal travels around the ring instead of all at once.
 */
export const DEAL_WINDOW = 0.22;

/**
 * Where a card sits in the deal, from 0 to 1.
 *
 * The deal starts at the point nearest the camera and walks around the ring,
 * so the order is the angle measured from the front of the ring.
 */
export function reelOrder(angle: number): number {
  return ((((angle + 180) % 360) + 360) % 360) / 360;
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Pose of a card for a given formation and scene.
 *
 * At formation 0 every card is stacked at the front of the ring, so the stack
 * reads as a single card. As formation runs from 0 to 1 the cards are dealt
 * out one after another, each swinging out with an ease-out cubic, and each
 * fading in on the way so the waiting stack is never visible.
 *
 * At formation 1 the pose is simply the resting pose of the slot, and the
 * expansion values only move the ring, the camera and the card scale.
 */
export function reelPose(angle: number, formation: number, scene: ReelScene): ReelPose {
  const order = reelOrder(angle);

  // Each card owns a slice of the formation timeline, staggered by its place
  // in the deal.
  const progress = clamp01((formation - order * (1 - DEAL_WINDOW)) / DEAL_WINDOW);

  // Ease-out cubic: the card leaves the stack quickly and settles into place.
  const dealt = 1 - (1 - progress) ** 3;

  // Swing from the front of the ring (-180) out to the slot the card belongs to.
  const yaw = -180 + 360 * order * dealt;
  const radians = (yaw * Math.PI) / 180;

  const x = -Math.sin(radians) * scene.radius;
  const z = -Math.cos(radians) * scene.radius;

  return {
    x,
    y: 0,
    z,
    yaw,
    scale: scene.scale,
    // The first card of the deal is the top of the stack, so it is the one
    // card the visitor sees while the rest are still waiting. Every other card
    // fades in as it is dealt.
    appear: order < 1e-9 ? 1 : Math.min(1, progress * 2.5),
    behindCamera: z > reelCameraZ(scene.tilt, scene.perspective),
  };
}

/**
 * How far along the lens the camera sits.
 *
 * The eye of a CSS perspective is always on the view axis, so tilting the
 * ring moves the camera with it. A card past this depth is behind the viewer.
 */
export function reelCameraZ(tilt: number, perspective: number): number {
  return perspective * Math.cos((tilt * Math.PI) / 180);
}

/**
 * How much a card has faded as it comes past the camera.
 *
 * A card that sits between the camera and the projection plane is thrown
 * across the screen, so it is faded out long before it gets there. The
 * loader's own card sits well inside the lens and keeps its full opacity.
 */
export function reelNearFade(pose: Pick<ReelPose, "x" | "z">, scene: ReelScene): number {
  const tilt = scene.tilt * DEGREES;
  const roll = scene.roll * DEGREES;

  // The depth of the card once the ring has been tilted and rolled.
  const turned = pose.x * Math.sin(roll);
  const depth = turned * Math.sin(tilt) + pose.z * Math.cos(tilt);

  // How much bigger than life the card is drawn.
  const lens = scene.perspective / (scene.perspective - depth);

  return 1 - clamp01((lens - 1.8) / 1.2);
}

/**
 * The viewer position in ring space.
 *
 * The camera sits on the axis of the cylinder. Tilting the ring swings that
 * axis towards the viewer, which is what makes the loader look down into the
 * ring instead of straight at it.
 */
export function reelCamera(tilt: number, perspective: number): { x: number; y: number; z: number } {
  const radians = (tilt * Math.PI) / 180;
  return {
    x: 0,
    y: perspective * Math.sin(radians),
    z: perspective * Math.cos(radians),
  };
}

/**
 * How strongly a card faces the camera, from -1 to 1.
 *
 * The cards stand on the inside of the cylinder, so they all face the ring
 * centre. While the camera is outside the ring the near wall is seen from
 * behind, and its content has to be flipped or the visitor reads it mirrored.
 */
export function reelFacing(
  pose: Pick<ReelPose, "x" | "y" | "z" | "yaw">,
  camera: { x: number; y: number; z: number },
): number {
  const radians = (pose.yaw * Math.PI) / 180;
  const normal = { x: Math.sin(radians), y: 0, z: Math.cos(radians) };
  const toCamera = {
    x: camera.x - pose.x,
    y: camera.y - pose.y,
    z: camera.z - pose.z,
  };
  const length = Math.hypot(toCamera.x, toCamera.y, toCamera.z) || 1;
  return (normal.x * toCamera.x + normal.z * toCamera.z) / length;
}
