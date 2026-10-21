import { iso, lineOnTop, pathOf, translateAlong, type Flat } from "@/components/iso/iso-kit";
import type { Pose } from "./model";
import {
  ANSWER_TOP,
  BAR_Y0,
  DIAL_FROM_RAD,
  DIAL_R,
  DIAL_SPAN_RAD,
  DIAL_TOP,
  DIAL_X,
  DIAL_Y,
  LENS_R,
  LENS_X,
  LENS_Y,
  MOTOR_FACE_X,
  P,
  PEN_FROM,
  PEN_TO,
  PEN_Y,
  ROD_Y,
  ROD_Z,
  SPINE_X,
} from "./view";

const INK_STEPS = 96;

const HUB_R = 1.9;

export interface Frame {
  carry: string;
  lens: string;
  answer: string;
  pen: string;
  bar: string;
  rod: string;
  needle: string;
  ink: string;
  scan: string;
}

const inkPoints = (): Flat[] => {
  const points: Flat[] = [];
  for (let step = 0; step <= INK_STEPS; step++) {
    const u = step / INK_STEPS;
    const x = PEN_FROM + (PEN_TO - PEN_FROM) * u;
    const y = PEN_Y + 1.5 * Math.sin(u * Math.PI * 15);
    points.push(iso([x, y, ANSWER_TOP + 0.06], P));
  }
  return points;
};

const INK = inkPoints();

export function frameOf(pose: Pose): Frame {
  const { combDx, combDz, lensZ, scan, needle: score, ink, penLift, answerDx, answerDz, barY } = pose;

  const angle = DIAL_FROM_RAD + score * DIAL_SPAN_RAD;
  const reach = DIAL_R - 2.8;
  const tipX = DIAL_X + Math.sin(angle) * reach;
  const tipY = DIAL_Y - Math.cos(angle) * reach;
  const rootX = DIAL_X + Math.sin(angle) * HUB_R;
  const rootY = DIAL_Y - Math.cos(angle) * HUB_R;

  const half = Math.sqrt(Math.max(0, LENS_R * LENS_R - scan * scan));

  const written = Math.max(2, Math.round(INK.length * ink));
  const penX = PEN_FROM + (PEN_TO - PEN_FROM) * ink;

  return {
    carry: translateAlong(P, [combDx, 0, combDz]),
    lens: translateAlong(P, [0, 0, lensZ]),
    answer: translateAlong(P, [answerDx, 0, answerDz]),
    pen: translateAlong(P, [penX, 0, penLift]),
    bar: translateAlong(P, [0, barY - BAR_Y0, 0]),
    rod: pathOf([iso([MOTOR_FACE_X, ROD_Y, ROD_Z], P), iso([SPINE_X + combDx, ROD_Y, ROD_Z + combDz], P)]),
    needle: lineOnTop([rootX, rootY], [tipX, tipY], DIAL_TOP + 0.35, P),
    ink: pathOf(INK.slice(0, written)),
    scan: lineOnTop([LENS_X - half, LENS_Y], [LENS_X + half, LENS_Y], scan, P),
  };
}
