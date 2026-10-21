"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useReelEngine, type ReelEngine } from "../hooks/useReelEngine";
import ReelLoader from "./ReelLoader";

const ReelContext = createContext<ReelEngine | null>(null);

/** The state of the ring. Only available inside the entrance. */
export function useReelEntrance(): ReelEngine {
  const engine = useContext(ReelContext);
  if (!engine) throw new Error("useReelEntrance has to be used inside the reel entrance.");
  return engine;
}

/**
 * The entrance.
 *
 * The loader and the hero are the same scene. This holds the motion values
 * they share, so the loader hands the page over to the hero without a reset.
 */
export default function ReelEntrance({ children }: { children: ReactNode }) {
  const engine = useReelEngine();

  return (
    <ReelContext.Provider value={engine}>
      {children}
      <ReelLoader />
    </ReelContext.Provider>
  );
}
