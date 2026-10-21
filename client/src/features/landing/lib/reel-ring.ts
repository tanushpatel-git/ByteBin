/**
 * Geometry of the reel cylinder.
 *
 * The cylinder is a ring of vertical cards standing on the inside of a circle.
 * Angles are degrees. 0 degrees is the far centre of the ring, +180 and -180
 * are the point nearest the camera.
 *
 * Everything in this module is pure so the shape of the ring can be reasoned
 * about (and tested) without a DOM.
 */

/** How many cards the cylinder holds at once. */
export const REEL_SLOTS = 16;

/** Card size in pixels. 270 x 480 is 9:16. */
export const REEL_CARD_WIDTH = 270;
export const REEL_CARD_HEIGHT = 480;

/** The shared scene at expansion 0: a small ring seen from above and outside. */
export const REEL_SCENE_START = {
  radius: 460,
  perspective: 1000,
  tilt: -22,
  roll: -20,
  scale: 0.52,
} as const;

/**
 * The shared scene at expansion 1: a wide ring, camera level and inside it.
 *
 * The lens gets wider as the ring grows, so the far wall stays readable when
 * the camera ends up inside the cylinder.
 */
export const REEL_SCENE_END = {
  radius: 1800,
  perspective: 1400,
  tilt: 0,
  roll: 0,
  scale: 2.3,
} as const;

/** The five values that are shared by every card of the ring. */
export type ReelScene = {
  /** Distance from the ring centre to a card, in pixels. */
  radius: number;
  /** CSS perspective distance, in pixels. */
  perspective: number;
  /** Rotation of the ring about the horizontal axis, in degrees. */
  tilt: number;
  /** Dutch angle of the ring about the view axis, in degrees. */
  roll: number;
  /** Scale applied to a card. */
  scale: number;
};

export function clampReel(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clampReel(value, 0, 1);
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Wrap any angle into [-180, 180). */
export function reelWrap(angle: number): number {
  return ((((angle + 180) % 360) + 360) % 360) - 180;
}

/** Resting angle of a slot in ring space, in degrees. */
export function reelRestAngle(slot: number, slots: number = REEL_SLOTS): number {
  return (slot * 360) / slots;
}

/**
 * World angle of a slot once the ring has turned by `angle`.
 *
 * The ring turns as one piece, so every slot keeps its offset from its
 * neighbours and the cards stay evenly spaced however far it is turned.
 */
export function reelAngle(slot: number, angle: number, slots: number = REEL_SLOTS): number {
  return reelWrap(reelRestAngle(slot, slots) + angle);
}

/**
 * Interpolate the shared scene between the loader pose and the reveal pose.
 *
 * `expansion` is the single value that drives the reveal: 0 is the small ring
 * seen from above and outside, 1 is the wide ring with the camera inside it.
 */
export function reelScene(expansion: number): ReelScene {
  const amount = clamp01(expansion);
  return {
    radius: lerp(REEL_SCENE_START.radius, REEL_SCENE_END.radius, amount),
    perspective: lerp(REEL_SCENE_START.perspective, REEL_SCENE_END.perspective, amount),
    tilt: lerp(REEL_SCENE_START.tilt, REEL_SCENE_END.tilt, amount),
    roll: lerp(REEL_SCENE_START.roll, REEL_SCENE_END.roll, amount),
    scale: lerp(REEL_SCENE_START.scale, REEL_SCENE_END.scale, amount),
  };
}
