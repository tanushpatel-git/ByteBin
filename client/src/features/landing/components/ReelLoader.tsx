"use client";

import { motion, useTransform } from "framer-motion";
import { Code2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useScramble } from "../hooks/useScramble";
import { useReelEntrance } from "./ReelEntrance";
import ReelCounter from "./ReelCounter";

type Flight = { x: number; y: number; scale: number; originX: number; originY: number };

/**
 * The loader.
 *
 * It is the same scene as the hero, seen from the outside: the ring is still
 * dealing its cards out while the wall loads. The brand flies into the header
 * and the counter keeps count of the reels that are really ready.
 */
export default function ReelLoader() {
  const { phase, entrance, ready, total, skip } = useReelEntrance();
  const brandRef = useRef<HTMLDivElement | null>(null);
  const brandTextRef = useRef<HTMLSpanElement | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);

  const caption = useScramble("Loading Reels", phase === "loading");
  const backdropOpacity = useTransform(entrance, [0, 0.55, 1], [1, 0.18, 0]);
  const uiOpacity = useTransform(entrance, [0, 0.74, 1], [1, 1, 0]);

  // Measure the header wordmark once the reveal starts, then fly the loader
  // brand onto it.
  useEffect(() => {
    if (phase !== "revealing") return;

    const target = document.querySelector("[data-reel-wordmark]");
    const brand = brandRef.current;
    const brandText = brandTextRef.current;
    if (!(target instanceof HTMLElement) || !brand || !brandText) return;

    const to = target.getBoundingClientRect();
    const from = brandText.getBoundingClientRect();
    const container = brand.getBoundingClientRect();
    if (!to.width || !from.height) return;

    setFlight({
      x: to.left - from.left,
      y: to.top - from.top,
      scale: to.height / from.height,
      originX: from.left - container.left,
      originY: from.top - container.top,
    });
  }, [phase]);

  const flying = flight !== null;
  const brandAnimation = flying
    ? { x: flight.x, y: flight.y, scale: flight.scale, opacity: [1, 1, 0] as number[] }
    : { opacity: phase === "live" ? 0 : 1 };

  return (
    <>
      <motion.div className="reel-loader__backdrop" style={{ opacity: backdropOpacity }} aria-hidden="true" />

      <motion.div className="reel-loader" style={{ opacity: uiOpacity }}>
        <motion.div
          ref={brandRef}
          className="reel-loader__brand"
          style={flight ? { transformOrigin: `${flight.originX}px ${flight.originY}px` } : undefined}
          initial={{ opacity: 1 }}
          animate={brandAnimation}
          transition={
            flying
              ? { duration: 0.85, ease: [0.22, 1, 0.36, 1], times: [0, 0.74, 1] }
              : { duration: 0.25, ease: "easeOut" }
          }
        >
          <span className="reel-loader__brand-mark" aria-hidden="true">
            <Code2 size={55} strokeWidth={1.6} />
          </span>
          <span ref={brandTextRef} className="reel-loader__brand-text">
            ByteBin
          </span>
        </motion.div>

        <motion.div
          className="reel-loader__panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="reel-loader__caption" aria-live="polite">
            <span aria-hidden="true">{caption}</span>
            <span className="sr-only">Loading reels</span>
          </p>
          <ReelCounter value={ready} total={total} />
        </motion.div>

        <motion.button
          type="button"
          className="reel-loader__skip"
          style={{ pointerEvents: phase === "live" ? "none" : "auto" }}
          onClick={skip}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          Skip intro
        </motion.button>
      </motion.div>
    </>
  );
}
