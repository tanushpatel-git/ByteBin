import { describe, expect, it } from "vitest";
import {
  REEL_SCENE_END,
  REEL_SCENE_START,
  REEL_SLOTS,
  reelAngle,
  reelRestAngle,
  reelScene,
  reelWrap,
} from "./reel-ring";

describe("reelWrap", () => {
  it("keeps angles that are already inside the range", () => {
    expect(reelWrap(0)).toBe(0);
    expect(reelWrap(90)).toBe(90);
    expect(reelWrap(-90)).toBe(-90);
  });

  it("folds the far side of the circle into [-180, 180)", () => {
    expect(reelWrap(180)).toBe(-180);
    expect(reelWrap(181)).toBe(-179);
    expect(reelWrap(-181)).toBe(179);
    expect(reelWrap(360)).toBe(0);
    expect(reelWrap(540)).toBe(-180);
  });

  it("folds negative turns", () => {
    expect(reelWrap(-360)).toBe(0);
    expect(reelWrap(-540)).toBe(-180);
    expect(reelWrap(22.5)).toBe(22.5);
  });
});

describe("reelRestAngle", () => {
  it("spaces the slots evenly around the circle", () => {
    expect(reelRestAngle(0)).toBe(0);
    expect(reelRestAngle(1)).toBe(22.5);
    expect(reelRestAngle(8)).toBe(180);
    expect(reelRestAngle(15)).toBe(337.5);
  });
});

describe("reelAngle", () => {
  it("puts slot zero at the far centre when the ring has not turned", () => {
    expect(reelAngle(0, 0)).toBe(0);
  });

  it("puts slot eight at the point nearest the camera", () => {
    expect(reelAngle(8, 0)).toBe(-180);
  });

  it("turns every slot by the same amount", () => {
    expect(reelAngle(0, 22.5)).toBe(22.5);
    expect(reelAngle(1, 22.5)).toBe(45);
    expect(reelAngle(8, 22.5)).toBe(-157.5);
  });

  it("keeps the spacing between neighbours after a turn", () => {
    const turned = [0, 1, 2, 3].map((slot) => reelAngle(slot, 137));
    expect(turned).toEqual([137, 159.5, -178, -155.5]);
    for (let index = 1; index < turned.length; index += 1) {
      expect(reelWrap(turned[index] - turned[index - 1])).toBe(22.5);
    }
  });

  it("returns a value inside [-180, 180) for any turn", () => {
    for (const turn of [-1000, -37.5, 0, 91, 360, 1234]) {
      for (let slot = 0; slot < REEL_SLOTS; slot += 1) {
        const value = reelAngle(slot, turn);
        expect(value).toBeGreaterThanOrEqual(-180);
        expect(value).toBeLessThan(180);
      }
    }
  });
});

describe("reelScene", () => {
  it("starts at the loader pose", () => {
    expect(reelScene(0)).toEqual({
      radius: 460,
      perspective: 1000,
      tilt: -22,
      roll: -20,
      scale: 0.52,
    });
  });

  it("ends at the reveal pose", () => {
    expect(reelScene(1)).toEqual({
      radius: 1800,
      perspective: 1400,
      tilt: 0,
      roll: 0,
      scale: 2.3,
    });
  });

  it("interpolates every shared value halfway", () => {
    const half = reelScene(0.5);
    expect(half.radius).toBe((REEL_SCENE_START.radius + REEL_SCENE_END.radius) / 2);
    expect(half.perspective).toBe((REEL_SCENE_START.perspective + REEL_SCENE_END.perspective) / 2);
    expect(half.tilt).toBe((REEL_SCENE_START.tilt + REEL_SCENE_END.tilt) / 2);
    expect(half.roll).toBe((REEL_SCENE_START.roll + REEL_SCENE_END.roll) / 2);
    expect(half.scale).toBe((REEL_SCENE_START.scale + REEL_SCENE_END.scale) / 2);
  });

  it("clamps outside the range instead of overshooting", () => {
    expect(reelScene(-4)).toEqual(reelScene(0));
    expect(reelScene(9)).toEqual(reelScene(1));
  });

  it("grows the radius and ends with the camera inside the ring", () => {
    const start = reelScene(0);
    const end = reelScene(1);
    expect(end.radius).toBeGreaterThan(start.radius);
    expect(end.perspective).toBeLessThan(end.radius);
  });
});
