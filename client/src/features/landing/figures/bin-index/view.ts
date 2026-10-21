import { boxCorners, fitProjection, type Plan, type Point3, type Projection } from "@/components/iso/iso-kit";

export const WIDTH = 680;
export const HEIGHT = 430;
const PAD = 18;
export const AZIMUTH = 45;

/* ------------------------------------------------------------------ bench */

export const BENCH: Plan = { x: -152, y: -74, w: 304, d: 168, r: 12 };
export const BENCH_TOP = 0;
export const BENCH_UNDER = -9;
export const APRON_BOTTOM = -48;

/* ------------------------------------------------------------------- deck */

export const DECK: Plan = { x: -138, y: -60, w: 74, d: 70, r: 2 };
export const CARD_COUNT = 18;
export const CARD_PITCH = 3.4;
export const CARD_T = 2.2;
export const CARD_W = 64;
export const CARD_H = 30;
export const CARD_Z = 6;
export const CARD_X = -134;
export const DECK_Y0 = -54;

/** The five slots the comb takes, in the order it takes them. */
export const PICKED = [6, 7, 8, 9, 10];
/** The chunk the lens settles on: the best cosine score of the five. */
export const BEST = 8;

export const cardY = (index: number) => DECK_Y0 + index * CARD_PITCH;
export const cardPlan = (index: number): Plan => ({ x: CARD_X, y: cardY(index), w: CARD_W, d: CARD_T, r: 0.8 });

/* ------------------------------------------------------------------ comb */

export const SPINE_X = -138;
export const SPINE_W = 4;
export const TINE_W = 15;
export const TINE_D = 3;
export const TINE_Z0 = 2;
export const TINE_Z1 = CARD_Z;
export const COMB_TRAVEL = 150;
export const COMB_LIFT = 9;

/* The push rod: motor face to spine face, level with the comb. */
export const MOTOR_FACE_X = -145;
export const ROD_Y = -17;
export const ROD_Z = 2.7;

/* ----------------------------------------------------------------- stage */

export const STAGE: Plan = { x: 16, y: -46, w: 67, d: 32, r: 4 };
export const STAGE_TOP = CARD_Z;
export const STAGE_CHEEK = 80;

/* ------------------------------------------------------------------ lens */

export const LENS_X = 44;
export const LENS_Y = -17;
export const LENS_R = 9;
export const LENS_UP = 54;
export const LENS_DOWN = 45;
export const POST: Plan = { x: 88, y: -24, w: 5, d: 6, r: 1 };
export const POST_H = 64;
export const ARM: Plan = { x: 57, y: -21, w: 31, d: 4, r: 1 };
export const ARM_Z = 60;
export const SLIDE: Plan = { x: 58, y: -20, w: 3, d: 3, r: 0.5 };
export const SLIDE_Z0 = 26;
export const SHADE: Plan = { x: 76, y: -19, w: 12, d: 12, r: 6 };

/* ------------------------------------------------------------------ dial */

export const DIAL_X = 126;
export const DIAL_Y = 30;
export const DIAL_R = 17;
export const DIAL_TOP = 9;
export const DIAL_FROM = -225;
export const DIAL_SPAN = 270;
export const DIAL_FROM_RAD = (DIAL_FROM * Math.PI) / 180;
export const DIAL_SPAN_RAD = (DIAL_SPAN * Math.PI) / 180;

/* ---------------------------------------------------------------- answer */

export const ANSWER: Plan = { x: -50, y: 32, w: 64, d: 40, r: 2 };
export const ANSWER_TOP = 1.4;
export const FILE_DX = -90;
export const FILE_DZ = 1.4;
export const BEAM: Plan = { x: -54, y: 28, w: 72, d: 48, r: 1 };
export const BEAM_Z = 16;
export const PEN_Y = 52;
export const PEN_FROM = -44;
export const PEN_TO = 8;

/* ------------------------------------------------------------- file box */

export const BOX: Plan = { x: -146, y: 28, w: 70, d: 48, r: 3 };
export const BOX_TOP = 22;
export const BOX_WALL = 3;

/* --------------------------------------------------------------- stand */

export const QUESTION: Plan = { x: -120, y: 14, w: 36, d: 1.4, r: 0.6 };
export const QUESTION_Z = 6;
export const QUESTION_H = 24;

/* ------------------------------------------------------------- scan bar */

export const BAR: Plan = { x: -72, y: -58, w: 4, d: 4, r: 0.8 };
export const BAR_Y0 = -58;
export const BAR_Y1 = 6;

/* ------------------------------------------------------------ projection */

const points: Point3[] = [
  ...boxCorners(BENCH, APRON_BOTTOM, BENCH_TOP),
  ...boxCorners(BENCH, APRON_BOTTOM, BENCH_UNDER),
  ...boxCorners({ x: -146, y: 86, w: 292, d: 6, r: 0 }, APRON_BOTTOM, BENCH_UNDER),
  ...boxCorners({ x: -40, y: 92, w: 80, d: 1.6, r: 0 }, -42, -26),
  ...boxCorners(DECK, 0, 2),
  ...boxCorners({ x: DECK.x, y: DECK.y, w: DECK.w, d: 3, r: 0 }, 2, 38),
  ...boxCorners({ x: CARD_X, y: cardY(0), w: CARD_W, d: CARD_T, r: 0 }, CARD_Z, CARD_Z + CARD_H),
  ...boxCorners({ x: CARD_X, y: cardY(17), w: CARD_W, d: CARD_T, r: 0 }, CARD_Z, CARD_Z + CARD_H),
  ...boxCorners({ x: SPINE_X, y: cardY(6), w: SPINE_W, d: 4, r: 0 }, 2, 14),
  ...boxCorners({ x: SPINE_X + COMB_TRAVEL, y: cardY(6), w: SPINE_W, d: 4, r: 0 }, 2, 14),
  ...boxCorners(STAGE, 0, STAGE_TOP),
  ...boxCorners({ x: STAGE_CHEEK, y: STAGE.y, w: 3, d: STAGE.d, r: 0 }, STAGE_TOP, STAGE_TOP + 9),
  ...boxCorners(POST, 0, POST_H),
  ...boxCorners(ARM, ARM_Z, ARM_Z + 4),
  ...boxCorners(SLIDE, SLIDE_Z0, ARM_Z),
  ...boxCorners({ x: LENS_X - LENS_R, y: LENS_Y - 1, w: LENS_R * 2, d: 2, r: 0 }, LENS_DOWN, LENS_UP),
  ...boxCorners({ x: 70, y: -25, w: 12, d: 12, r: 0 }, 54, 60),
  ...boxCorners({ x: DIAL_X - DIAL_R, y: DIAL_Y - DIAL_R, w: DIAL_R * 2, d: DIAL_R * 2, r: 0 }, 0, DIAL_TOP),
  ...boxCorners(BEAM, 0, BEAM_Z + 4),
  ...boxCorners(ANSWER, 0, ANSWER_TOP),
  ...boxCorners(BOX, 0, BOX_TOP),
  ...boxCorners({ x: QUESTION.x, y: QUESTION.y, w: QUESTION.w, d: QUESTION.d, r: 0 }, QUESTION_Z, QUESTION_Z + QUESTION_H),
  ...boxCorners(BAR, CARD_Z, CARD_Z + CARD_H),
];

export const P: Projection = fitProjection(points, WIDTH, HEIGHT, { pad: PAD, azimuth: AZIMUTH });
