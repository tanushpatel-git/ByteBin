import {
  cylinder,
  insetPlan,
  knurl,
  lineOnTop,
  planOutline,
  pointsAt,
  radialTicks,
  ring,
  sideMatrix,
  sideRing,
  slabOf,
  topTicks,
  type SolidPaths,
} from "@/components/iso/iso-kit";
import {
  ANSWER,
  ANSWER_TOP,
  ARM,
  ARM_Z,
  BAR,
  BEAM,
  BEAM_Z,
  BENCH,
  BOX,
  BOX_TOP,
  BOX_WALL,
  CARD_COUNT,
  CARD_H,
  CARD_T,
  CARD_W,
  CARD_X,
  CARD_Z,
  DECK,
  DIAL_FROM_RAD,
  DIAL_R,
  DIAL_SPAN_RAD,
  DIAL_TOP,
  DIAL_X,
  DIAL_Y,
  LENS_R,
  MOTOR_FACE_X,
  LENS_X,
  LENS_Y,
  P,
  PEN_Y,
  POST,
  POST_H,
  ROD_Y,
  ROD_Z,
  QUESTION,
  QUESTION_H,
  QUESTION_Z,
  SLIDE,
  SLIDE_Z0,
  SPINE_W,
  SPINE_X,
  STAGE,
  STAGE_CHEEK,
  STAGE_TOP,
  TINE_D,
  TINE_W,
  TINE_Z0,
  TINE_Z1,
  cardPlan,
  cardY,
} from "./view";
import { PICKED } from "./view";

/* ------------------------------------------------------------------ bench */

const LEG_AT: Array<[number, number]> = [
  [-134, -56],
  [-134, 76],
  [134, -56],
  [134, 76],
];

export const BENCH_ART = {
  top: slabOf(BENCH, -9, 9, P, 12, 1.2),
  aprons: [
    slabOf({ x: -146, y: 86, w: 292, d: 6, r: 1 }, -48, 39, P),
    slabOf({ x: -146, y: -68, w: 292, d: 6, r: 1 }, -48, 39, P),
    slabOf({ x: -146, y: -68, w: 6, d: 154, r: 1 }, -48, 39, P),
    slabOf({ x: 140, y: -68, w: 6, d: 154, r: 1 }, -48, 39, P),
  ],
  legs: LEG_AT.map(([x, y]) => [cylinder(x, y, 5.5, -40, 31, P, 20, 0.6), cylinder(x, y, 8.5, -48, 8, P, 20, 0.6)]),
  shelf: slabOf({ x: -124, y: -46, w: 248, d: 96, r: 6 }, -30, 4, P, 6),
  groove: planOutline(insetPlan(BENCH, 7), 0, P, 12),
  screws: pointsAt(
    [
      [-145, -67, 0],
      [145, -67, 0],
      [-145, 87, 0],
      [145, 87, 0],
    ],
    P,
  ),
  plate: slabOf({ x: -40, y: 92, w: 80, d: 1.6, r: 0.6 }, -42, 16, P, 3),
  plateText: sideMatrix([0, 93.6], -38, P, "left"),
};

/* ------------------------------------------------------------------- deck */

export const DECK_ART = {
  floor: slabOf(DECK, 0, 2, P, 4),
  backWall: slabOf({ x: DECK.x, y: DECK.y, w: DECK.w, d: 2, r: 1 }, 2, 36, P, 3),
  backRail: slabOf({ x: CARD_X, y: cardY(0) - 4, w: CARD_W + 4, d: 4, r: 1 }, 2, 4, P, 3),
  frontRail: slabOf({ x: CARD_X, y: cardY(17) + CARD_T, w: CARD_W + 4, d: 4, r: 1 }, 2, 4, P, 3),
};

export const CARD_ART: SolidPaths[] = Array.from({ length: CARD_COUNT }, (_, index) => slabOf(cardPlan(index), CARD_Z, CARD_H, P, 4, 0.4));

export const CARD_EDGE = Array.from({ length: CARD_COUNT }, (_, index) => planOutline(cardPlan(index), CARD_Z + CARD_H, P, 4));

/* ------------------------------------------------------------------ comb */

export const COMB_ART = {
  spine: slabOf({ x: SPINE_X, y: cardY(PICKED[0]), w: SPINE_W, d: cardY(PICKED[4]) + TINE_D - cardY(PICKED[0]), r: 1 }, 2, 12, P, 3),
  tines: PICKED.map((index) => slabOf({ x: SPINE_X + SPINE_W, y: cardY(index), w: TINE_W, d: TINE_D, r: 0.6 }, TINE_Z0, TINE_Z1 - TINE_Z0, P, 3)),
  cap: slabOf({ x: SPINE_X - 1.2, y: cardY(PICKED[0]) - 1, w: SPINE_W + 2.4, d: cardY(PICKED[4]) + TINE_D + 2 - cardY(PICKED[0]), r: 1 }, 14, 3, P, 3),
  pin: pointsAt([[SPINE_X, ROD_Y, ROD_Z]], P)[0] as [number, number],
};

export const MOTOR_ART = {
  block: slabOf({ x: -152, y: -26, w: 7, d: 9, r: 0 }, 0, 14, P, 3),
  band: planOutline({ x: -150, y: -24, w: 4, d: 5, r: 0.6 }, 14, P, 3),
  pin: pointsAt([[MOTOR_FACE_X, ROD_Y, ROD_Z]], P)[0] as [number, number],
};

/* ----------------------------------------------------------------- stage */

export const STAGE_ART = {
  slab: slabOf(STAGE, 0, STAGE_TOP, P, 6, 0.8),
  backStop: slabOf({ x: STAGE.x, y: STAGE.y, w: STAGE.w, d: 3, r: 1 }, STAGE_TOP, 9, P, 3),
  rightCheek: slabOf({ x: STAGE_CHEEK, y: STAGE.y, w: 3, d: STAGE.d, r: 1 }, STAGE_TOP, 9, P, 3),
  slots: PICKED.map((index) => lineOnTop([STAGE.x, cardY(index)], [STAGE_CHEEK, cardY(index)], STAGE_TOP, P)),
  post: slabOf(POST, 0, POST_H, P, 3, 0.6),
  postFoot: slabOf({ x: 85, y: -27, w: 11, d: 12, r: 1 }, 0, 3, P, 3),
  arm: slabOf(ARM, ARM_Z, 4, P, 3),
  slide: slabOf(SLIDE, SLIDE_Z0, ARM_Z - SLIDE_Z0, P, 3),
  shade: cylinder(76, -19, 6, 54, 6, P, 18, 0.5),
  bulb: pointsAt([[76, -19, 53]], P)[0] as [number, number],
};

/* ------------------------------------------------------------------ lens */

export const LENS_ART = {
  bezel: sideRing([LENS_X, LENS_Y, 0], LENS_R, "y", P, 40),
  glass: sideRing([LENS_X, LENS_Y, 0], LENS_R - 2.2, "y", P, 40),
  hub: sideRing([LENS_X, LENS_Y, 0], 1.9, "y", P, 16),
  collar: slabOf({ x: 56, y: -21, w: 7, d: 6, r: 1 }, -3, 6, P, 3),
  link: slabOf({ x: 52, y: -19, w: 5, d: 3, r: 0.6 }, -1.5, 3, P, 3),
};

/* ------------------------------------------------------------------ dial */

export const DIAL_ART = {
  base: cylinder(DIAL_X, DIAL_Y, DIAL_R + 1.4, 0, 1.6, P, 48, 0.4),
  puck: cylinder(DIAL_X, DIAL_Y, DIAL_R, 1.6, DIAL_TOP - 1.6, P, 48, 0.8),
  knurl: knurl(DIAL_X, DIAL_Y, DIAL_R, 1.7, DIAL_TOP - 0.1, 56, P, 0.1),
  bezel: ring(DIAL_X, DIAL_Y, DIAL_R - 1.2, DIAL_TOP, P, 48),
  face: ring(DIAL_X, DIAL_Y, DIAL_R - 2.8, DIAL_TOP + 0.1, P, 48),
  ticks: radialTicks(DIAL_X, DIAL_Y, DIAL_R - 2.8, 50, 5, DIAL_TOP + 0.2, [1.1, 2.4], P, DIAL_FROM_RAD, DIAL_SPAN_RAD),
  hub: ring(DIAL_X, DIAL_Y, 1.9, DIAL_TOP + 0.4, P, 16),
};

/* ---------------------------------------------------------------- answer */

export const ANSWER_ART = {
  beam: slabOf(BEAM, BEAM_Z, 4, P, 4, 0.6),
  legs: [
    slabOf({ x: BEAM.x, y: BEAM.y, w: 4, d: 4, r: 0.6 }, 0, BEAM_Z, P, 3),
    slabOf({ x: BEAM.x, y: BEAM.y + BEAM.d - 4, w: 4, d: 4, r: 0.6 }, 0, BEAM_Z, P, 3),
    slabOf({ x: BEAM.x + BEAM.w - 4, y: BEAM.y, w: 4, d: 4, r: 0.6 }, 0, BEAM_Z, P, 3),
    slabOf({ x: BEAM.x + BEAM.w - 4, y: BEAM.y + BEAM.d - 4, w: 4, d: 4, r: 0.6 }, 0, BEAM_Z, P, 3),
  ],
  card: slabOf(ANSWER, 0, ANSWER_TOP, P, 6, 0.4),
  border: planOutline(insetPlan(ANSWER, 4), ANSWER_TOP, P, 6),
};

/* ------------------------------------------------------------------- pen */

export const PEN_ART = {
  carriage: slabOf({ x: -3.5, y: PEN_Y - 5, w: 7, d: 10, r: 1 }, BEAM_Z - 1, 9, P, 3),
  barrel: cylinder(0, PEN_Y, 2.6, 4, 12, P, 20, 0.4),
  tip: cylinder(0, PEN_Y, 1.1, ANSWER_TOP, 2.6, P, 16, 0.3),
};

/* ------------------------------------------------------------- file box */

export const BOX_ART = {
  floor: slabOf(BOX, 0, 1.4, P, 6, 0.4),
  frontWall: slabOf({ x: BOX.x, y: BOX.y, w: BOX.w, d: BOX_WALL, r: 1 }, 1.4, BOX_TOP - 1.4, P, 3),
  backWall: slabOf({ x: BOX.x, y: BOX.y + BOX.d - BOX_WALL, w: BOX.w, d: BOX_WALL, r: 1 }, 1.4, BOX_TOP - 1.4, P, 3),
  farWall: slabOf({ x: BOX.x, y: BOX.y + BOX_WALL, w: BOX_WALL, d: BOX.d - BOX_WALL * 2, r: 1 }, 1.4, BOX_TOP - 1.4, P, 3),
  filed: [
    slabOf({ x: BOX.x + 4, y: BOX.y + 4, w: 54, d: 38, r: 1 }, 1.4, 1.2, P, 4),
    slabOf({ x: BOX.x + 6, y: BOX.y + 6, w: 52, d: 36, r: 1 }, 2.8, 1.2, P, 4),
  ],
};

/* --------------------------------------------------------------- stand */

export const STAND_ART = {
  base: slabOf({ x: -124, y: 12, w: 44, d: 9, r: 1 }, 0, 2, P, 3),
  card: slabOf(QUESTION, QUESTION_Z, QUESTION_H, P, 4, 0.4),
  clip: slabOf({ x: -124, y: 12.5, w: 9, d: 2.6, r: 0.6 }, 2, 7, P, 3),
  lines: [
    lineOnTop([QUESTION.x + 5, QUESTION.y + QUESTION.d], [QUESTION.x + 22, QUESTION.y + QUESTION.d], QUESTION_Z + 4, P),
    lineOnTop([QUESTION.x + 5, QUESTION.y + QUESTION.d], [QUESTION.x + 28, QUESTION.y + QUESTION.d], QUESTION_Z + 9, P),
    lineOnTop([QUESTION.x + 5, QUESTION.y + QUESTION.d], [QUESTION.x + 18, QUESTION.y + QUESTION.d], QUESTION_Z + 14, P),
  ],
};

/* ------------------------------------------------------------- scan bar */

export const BAR_ART = {
  blade: slabOf(BAR, CARD_Z, CARD_H, P, 3),
};

/* ---------------------------------------------------------- travel marks */

export const TRAVEL_ART = {
  /** The ruler along the front edge of the pen beam. */
  beamTicks: topTicks(BEAM.x + 6, BEAM.x + BEAM.w - 6, 4, 5, BEAM.y, BEAM_Z + 4, [1, 2.2], P, "x"),
};
