import { BAR_Y0, BAR_Y1, BEST, COMB_LIFT, COMB_TRAVEL, FILE_DX, FILE_DZ, LENS_DOWN, LENS_UP } from "./view";

/* --------------------------------------------------------------- the truth */

export const CHUNK_CHARS = 1200;
export const CHUNK_OVERLAP = 200;
export const TOP_K = 5;
export const EMBED_DIM = 768;
export const BEST_SCORE = 0.87;
export const KEPT_MESSAGES = 40;
export const KEPT_DAYS = 7;
export const QUESTION_CHARS = 8000;

export interface Chunk {
  index: number;
  path: string;
  chars: number;
  score?: number;
}

/** Eighteen chunks of one file, five of which the retriever scores highest. */
export const CHUNKS: Chunk[] = [
  { index: 0, path: "src/features/rag/rag.controller.js", chars: CHUNK_CHARS },
  { index: 1, path: "src/features/rag/rag.service.js", chars: CHUNK_CHARS },
  { index: 2, path: "src/features/rag/rag.llm.js", chars: CHUNK_CHARS },
  { index: 3, path: "src/features/chat/chat.controller.js", chars: CHUNK_CHARS },
  { index: 4, path: "src/features/chat/chat.service.js", chars: CHUNK_CHARS },
  { index: 5, path: "src/features/workspace/workspace.controller.js", chars: CHUNK_CHARS },
  { index: 6, path: "src/features/rag/rag.retriever.js", chars: CHUNK_CHARS, score: 0.71 },
  { index: 7, path: "src/features/rag/rag.splitter.js", chars: CHUNK_CHARS, score: 0.76 },
  { index: 8, path: "src/features/rag/rag.embeddings.js", chars: CHUNK_CHARS, score: BEST_SCORE },
  { index: 9, path: "src/features/rag/rag.context.js", chars: CHUNK_CHARS, score: 0.79 },
  { index: 10, path: "src/features/rag/rag.sources.js", chars: CHUNK_CHARS, score: 0.74 },
  { index: 11, path: "src/features/search/search.service.js", chars: CHUNK_CHARS },
  { index: 12, path: "src/features/ai/ai.provider.js", chars: CHUNK_CHARS },
  { index: 13, path: "src/features/files/files.controller.js", chars: CHUNK_CHARS },
  { index: 14, path: "src/features/repo/repo.service.js", chars: CHUNK_CHARS },
  { index: 15, path: "src/features/editor/editor.controller.js", chars: CHUNK_CHARS },
  { index: 16, path: "src/features/teams/teams.controller.js", chars: CHUNK_CHARS },
  { index: 17, path: "src/db/migrations/0001_init.sql", chars: CHUNK_CHARS },
];

export const BEST_CHUNK = CHUNKS.find((chunk) => chunk.index === BEST) as Chunk;

/* --------------------------------------------------------------- timeline */

export type Phase = "index" | "retrieve" | "read" | "answer" | "store" | "reset";

export const LOOP = 15.5;
/** The still frame the figure rests on: the answer just written, score held. */
export const CALM = 9.8;

export const READOUT: Record<Phase, string> = {
  index: `${CHUNKS.length} chunks · ${CHUNK_CHARS} chars each`,
  retrieve: `picked ${TOP_K} of ${CHUNKS.length} · cosine top-${TOP_K}`,
  read: `best ${BEST_SCORE.toFixed(2)} · ${EMBED_DIM}-d`,
  answer: `answer drafted from ${TOP_K} chunks`,
  store: `filed · ${KEPT_MESSAGES} kept, ${KEPT_DAYS} days`,
  reset: `${CHUNKS.length} chunks · ${CHUNK_CHARS} chars each`,
};

export interface Pose {
  phase: Phase;
  barY: number;
  barOn: boolean;
  combDx: number;
  combDz: number;
  lensZ: number;
  scan: number;
  needle: number;
  ink: number;
  penLift: number;
  answerDx: number;
  answerDz: number;
  lit: boolean;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = (u: number) => u * u * (3 - 2 * u);
const span = (t: number, from: number, to: number) => smooth(clamp((t - from) / (to - from)));

const INDEX_END = 2.4;
const LIFT_UP = 2.6;
const HAUL = 3;
const HAUL_END = 4.6;
const LIFT_DOWN = 5;
const READ = 5.4;
const LENS_LOW = 6;
const READ_END = 7.2;
const LENS_BACK = 7.6;
const WRITE = 7.8;
const WRITE_END = 9.8;
const PEN_UP = 10.2;
const FILE = 10.4;
const FILE_END = 11.4;
const UNFILE = 11.8;
const UNFILE_END = 12.4;
const HOME = 12.4;
const HOME_END = 14.4;

export function phaseOf(t: number): Phase {
  if (t < INDEX_END) return "index";
  if (t < READ) return "retrieve";
  if (t < WRITE) return "read";
  if (t < FILE) return "answer";
  if (t < HOME) return "store";
  return "reset";
}

export function poseAt(t: number): Pose {
  const time = ((t % LOOP) + LOOP) % LOOP;

  const indexing = time < INDEX_END;
  const barY = BAR_Y0 + (BAR_Y1 - BAR_Y0) * (time / INDEX_END);

  const combDx = COMB_TRAVEL * (span(time, HAUL, HAUL_END) - span(time, HOME, HOME_END));
  const combDz = COMB_LIFT * (span(time, LIFT_UP, HAUL) - span(time, HAUL_END, LIFT_DOWN));

  const lensZ = LENS_UP - (LENS_UP - LENS_DOWN) * span(time, READ, LENS_LOW) + (LENS_UP - LENS_DOWN) * span(time, READ_END, LENS_BACK);

  const needle = Math.max(0, BEST_SCORE * (span(time, LENS_LOW, READ_END) - span(time, HOME, HOME + 0.9)));

  const scan = 7 - 14 * span(time, READ, READ_END);

  const written = span(time, WRITE, WRITE_END);
  const cleared = span(time, UNFILE_END - 0.4, UNFILE_END);
  const ink = clamp(written - cleared);

  const penDown = span(time, WRITE - 0.6, WRITE) - span(time, WRITE_END, PEN_UP);
  const penLift = 4 * (1 - clamp(penDown));

  const liftUp = span(time, FILE, FILE + 0.5);
  const lower = span(time, UNFILE, UNFILE + 0.5);
  const slideIn = span(time, FILE + 0.5, FILE_END);
  const slideOut = span(time, UNFILE + 0.5, UNFILE_END);
  const answerDx = FILE_DX * (slideIn - slideOut);
  const answerDz = FILE_DZ * (liftUp - lower);

  return {
    phase: phaseOf(time),
    barY: indexing ? barY : 0,
    barOn: indexing,
    combDx,
    combDz,
    lensZ,
    scan,
    needle,
    ink,
    penLift: Math.max(0, penLift),
    answerDx,
    answerDz,
    lit: time >= INDEX_END && time < READ,
  };
}
