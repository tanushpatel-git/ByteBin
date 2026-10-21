/**
 * The reels that fill the ring.
 *
 * A reel is a link with a title and, once the real content exists, a cover
 * image and a muted preview clip. Both are optional on purpose: with neither
 * of them the card falls back to a generated placeholder, so the wall is
 * usable long before there is any artwork to show.
 */
export type Reel = {
  id: string;
  /** Label for the visitor. It is also the accessible name of the card link. */
  title: string;
  /** Where the card leads. */
  href: string;
  /** Poster image for the card. Falls back to a placeholder when missing. */
  cover?: string;
  /** Muted preview clip played while the card faces the camera. */
  video?: string;
  /** Two colours used by the placeholder cover. */
  tint: [string, string];
  /** Short line printed on the card. */
  note: string;
};

const TINTS: [string, string][] = [
  ["#2b3038", "#59626f"],
  ["#3a3126", "#8a7458"],
  ["#26333a", "#5c7d86"],
  ["#332a34", "#7b6376"],
  ["#2f3327", "#79855f"],
  ["#392c2c", "#8c6560"],
  ["#2a2f3d", "#5d6a8e"],
  ["#33301f", "#8f8449"],
];

const NOTES = [
  "One command, one deploy",
  "Reading the diff together",
  "The trick that finally worked",
  "Refactoring under a deadline",
  "Notes from the first build",
  "Why the test finally passed",
  "A library worth keeping",
  "Two minutes on a Friday",
];

const TITLES = [
  "Ship the small thing first",
  "Read the diff, not the blame",
  "The trick that finally worked",
  "Refactoring under a deadline",
  "Notes from the first build",
  "Why the test finally passed",
  "A library worth keeping",
  "Two minutes on a Friday",
  "Naming things out loud",
  "The bug was the config",
  "Start with the boring path",
  "What the profiler said",
  "Delete it and see",
  "A queue instead of a loop",
  "Small diffs, short lives",
  "The build that stayed green",
  "One more refactor",
  "Reading the logs out loud",
  "Write it down first",
  "The upgrade that broke it",
  "Half a fix is still a fix",
  "Copy it, then make it yours",
  "A cache with a short memory",
  "The last mile of the API",
];

export const REELS: Reel[] = TITLES.map((title, index) => ({
  id: `reel-${index + 1}`,
  title,
  href: index % 3 === 0 ? "/register" : index % 3 === 1 ? "#workspace" : "#ai-tools",
  tint: TINTS[index % TINTS.length],
  note: NOTES[index % NOTES.length],
}));
