import { describe, expect, it } from "vitest";
import { reelAngle, reelScene, reelWrap, REEL_SLOTS } from "./reel-ring";
import {
  DEAL_WINDOW,
  reelCamera,
  reelCameraZ,
  reelFacing,
  reelNearFade,
  reelOrder,
  reelPose,
} from "./reel-entrance";

const LOADER = reelScene(0);
const REVEAL = reelScene(1);

/** Every world angle the ring can produce, one per slot. */
function slotAngles(angle = 0): number[] {
  return Array.from({ length: REEL_SLOTS }, (_, slot) => reelAngle(slot, angle));
}

describe("reelOrder", () => {
  it("starts the deal at the point nearest the camera", () => {
    expect(reelOrder(-180)).toBe(0);
    expect(reelOrder(180)).toBe(0);
  });

  it("walks around the ring from the front", () => {
    expect(reelOrder(-157.5)).toBeCloseTo(0.0625, 10);
    expect(reelOrder(0)).toBe(0.5);
    expect(reelOrder(157.5)).toBeCloseTo(0.9375, 10);
  });
});

describe("reelPose", () => {
  it("stacks every card at the front of the ring before the deal starts", () => {
    for (const angle of slotAngles()) {
      const pose = reelPose(angle, 0, LOADER);
      expect(pose.x).toBeCloseTo(0, 10);
      expect(pose.z).toBeCloseTo(LOADER.radius, 10);
      expect(pose.yaw).toBeCloseTo(-180, 10);
    }
  });

  it("shows one card while the rest of the stack is still waiting", () => {
    const visible = slotAngles().filter((angle) => reelPose(angle, 0, LOADER).appear > 0);
    expect(visible).toHaveLength(1);
    expect(visible[0]).toBe(-180);
  });

  it("puts every card on its own slot once the formation is done", () => {
    for (const angle of slotAngles()) {
      const pose = reelPose(angle, 1, LOADER);
      expect(pose.yaw).toBeCloseTo(reelWrap(angle), 10);
      expect(pose.appear).toBe(1);
    }
  });

  it("keeps the resting pose independent of the scene", () => {
    const inLoader = reelPose(-90, 1, LOADER);
    const inReveal = reelPose(-90, 1, REVEAL);
    expect(inLoader.yaw).toBeCloseTo(inReveal.yaw, 10);
    expect(inReveal.x).toBeCloseTo(REVEAL.radius, 10);
    expect(inReveal.z).toBeCloseTo(0, 10);
  });

  it("deals the cards one after another, in order around the ring", () => {
    const moved = reelPose(-157.5, 0.1, LOADER);
    const waiting = reelPose(-112.5, 0.1, LOADER);

    expect(moved.yaw).toBeGreaterThan(-180);
    expect(waiting.yaw).toBeCloseTo(-180, 10);
    expect(waiting.appear).toBe(0);
  });

  it("keeps the top of the stack at the front for the whole formation", () => {
    for (let step = 0; step <= 10; step += 1) {
      expect(reelPose(-180, step / 10, LOADER).yaw).toBeCloseTo(-180, 10);
    }
  });

  it("swings each card out with an ease-out cubic", () => {
    const order = reelOrder(-90);
    const progress = 0.5;
    const formation = order * (1 - DEAL_WINDOW) + progress * DEAL_WINDOW;
    const pose = reelPose(-90, formation, LOADER);

    const expectedDealt = 1 - (1 - progress) ** 3;
    expect(pose.yaw).toBeCloseTo(-180 + 360 * order * expectedDealt, 8);
  });

  it("never swings a card past the slot it belongs to", () => {
    for (const angle of slotAngles()) {
      const resting = reelWrap(angle);
      for (let step = 0; step <= 20; step += 1) {
        const pose = reelPose(angle, step / 20, LOADER);
        expect(pose.yaw).toBeGreaterThanOrEqual(-180 - 1e-9);
        expect(pose.yaw).toBeLessThanOrEqual(resting + 1e-9);
      }
    }
  });

  it("fades a card in as it is dealt", () => {
    const order = reelOrder(-90);
    const formation = order * (1 - DEAL_WINDOW) + 0.4 * DEAL_WINDOW;
    const pose = reelPose(-90, formation, LOADER);
    expect(pose.appear).toBe(1);

    const waiting = reelPose(-90, order * (1 - DEAL_WINDOW) * 0.5, LOADER);
    expect(waiting.appear).toBe(0);
  });

  it("keeps every card visible once the formation is done", () => {
    for (const angle of slotAngles()) {
      expect(reelPose(angle, 1, LOADER).appear).toBe(1);
      expect(reelPose(angle, 1, REVEAL).appear).toBe(1);
    }
  });

  it("puts the far centre at the back of the ring and the front card closest to the camera", () => {
    const far = reelPose(0, 1, LOADER);
    expect(far.z).toBeCloseTo(-LOADER.radius, 10);
    expect(far.x).toBeCloseTo(0, 10);

    const near = reelPose(-180, 1, LOADER);
    expect(near.z).toBeCloseTo(LOADER.radius, 10);
    expect(near.x).toBeCloseTo(0, 10);
  });

  it("keeps the whole ring in view while the camera is outside it", () => {
    for (const angle of slotAngles()) {
      expect(reelPose(angle, 1, LOADER).behindCamera).toBe(false);
    }
  });

  it("hides the near wall once the camera is inside the ring", () => {
    expect(reelPose(0, 1, REVEAL).behindCamera).toBe(false);
    expect(reelPose(-180, 1, REVEAL).behindCamera).toBe(true);
    expect(reelPose(180, 1, REVEAL).behindCamera).toBe(true);
  });

  it("takes the card scale from the scene", () => {
    expect(reelPose(0, 1, LOADER).scale).toBe(LOADER.scale);
    expect(reelPose(0, 1, REVEAL).scale).toBe(REVEAL.scale);
  });

  it("does not touch the scene it is given", () => {
    const scene = { ...LOADER };
    reelPose(-45, 0.5, scene);
    expect(scene).toEqual(LOADER);
  });

  it("returns the same pose for the same inputs", () => {
    const first = reelPose(-37.5, 0.42, LOADER);
    const second = reelPose(-37.5, 0.42, LOADER);
    expect(first).toEqual(second);
  });

  it("survives a formation outside the range", () => {
    expect(reelPose(-90, -3, LOADER).yaw).toBeCloseTo(-180, 10);
    expect(reelPose(-90, 9, LOADER).yaw).toBeCloseTo(reelWrap(-90), 10);
  });
});

describe("reelFacing", () => {
  it("turns the far card towards a level camera inside the ring", () => {
    const pose = reelPose(0, 1, REVEAL);
    expect(reelFacing(pose, { x: 0, y: 0, z: REVEAL.perspective })).toBeGreaterThan(0.9);
  });

  it("turns the near card away from a camera outside the ring", () => {
    const pose = reelPose(-180, 1, LOADER);
    const camera = { x: 0, y: LOADER.perspective * Math.sin((-22 * Math.PI) / 180), z: LOADER.perspective * Math.cos((-22 * Math.PI) / 180) };
    expect(reelFacing(pose, camera)).toBeLessThan(0);
  });
});

describe("reelCamera", () => {
  it("puts a level camera straight in front of the ring", () => {
    const camera = reelCamera(0, 1400);
    expect(camera.x).toBeCloseTo(0, 10);
    expect(camera.y).toBeCloseTo(0, 10);
    expect(camera.z).toBeCloseTo(1400, 10);
  });

  it("lifts the camera when the ring is tilted", () => {
    const camera = reelCamera(-22, 1000);
    expect(camera.y).toBeLessThan(0);
    expect(camera.z).toBeCloseTo(reelCameraZ(-22, 1000), 10);
  });
});

describe("reelCameraZ", () => {
  it("is the full depth of the lens when the ring is level", () => {
    expect(reelCameraZ(0, 1400)).toBeCloseTo(1400, 10);
  });

  it("moves closer as the ring is tilted towards the viewer", () => {
    expect(reelCameraZ(-22, 1000)).toBeLessThan(1000);
  });
});

describe("reelNearFade", () => {
  it("keeps the loader's own card at full opacity", () => {
    const pose = reelPose(-180, 1, LOADER);
    expect(reelNearFade(pose, LOADER)).toBe(1);
  });

  it("keeps the far wall readable", () => {
    const pose = reelPose(0, 1, REVEAL);
    expect(reelNearFade(pose, REVEAL)).toBe(1);
  });

  it("fades a card out before it is thrown across the screen", () => {
    const pose = reelPose(-135, 1, REVEAL);
    expect(reelNearFade(pose, REVEAL)).toBe(0);
  });

  it("never turns a card back on halfway through the reveal", () => {
    const half = reelScene(0.5);
    const pose = reelPose(-180, 1, half);
    expect(reelNearFade(pose, half)).toBe(0);
  });
});
