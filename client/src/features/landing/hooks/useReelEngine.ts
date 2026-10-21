"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { animate, useAnimationFrame, useMotionValue, useReducedMotion, useSpring, type MotionValue } from "framer-motion";
import { reelAngle, reelScene, REEL_SLOTS } from "../lib/reel-ring";
import { reelCamera, reelFacing, reelNearFade, reelPose } from "../lib/reel-entrance";
import { REELS } from "../lib/reel-data";

/** How long the loader takes to deal the cards out around the ring. */
export const FORMATION_DURATION = 2.6;
/** How long the reveal takes to open the ring up. */
export const EXPANSION_DURATION = 1.9;
/** How long the handover from loader to hero takes. */
export const HANDOFF_DURATION = 1.05;

/** How fast the ring turns on its own, in degrees per second. */
export const IDLE_SPIN = 3.4;
/** Degrees of turn per pixel of drag. */
export const DRAG_RATE = 0.42;
/** Degrees of turn per pixel of wheel. */
export const WHEEL_RATE = 0.16;

export type ReelPhase = "loading" | "revealing" | "live";

export type ReelEngine = {
  phase: ReelPhase;
  /** True when the visitor asked for less motion. The loader never shows. */
  reduced: boolean;
  /** 0 to 1, deals the cards out around the ring. */
  formation: MotionValue<number>;
  /** 0 to 1, opens the ring up and moves the camera inside it. */
  expansion: MotionValue<number>;
  /** 0 to 1, hands the page over from the loader to the hero. */
  entrance: MotionValue<number>;
  /** How many of the reels on show have their cover and preview ready. */
  ready: number;
  /** How many reels the wall holds. */
  total: number;
  /** The reel currently shown in each slot. */
  assignments: number[];
  /** Ends the entrance immediately. */
  skip: () => void;
  /** True when the last gesture turned the ring, so a click can be swallowed. */
  consumeDrag: () => boolean;
  /** Draws one frame right away, so the ring is placed before the first paint. */
  sync: () => void;
  /** Registers a card element so the frame loop can move it. */
  registerCard: (slot: number, element: HTMLElement | null) => void;
  /** Registers the preview clip of a card so it can be played and paused. */
  registerVideo: (slot: number, element: HTMLVideoElement | null) => void;
  /** Registers the stage, the ring and the scene they share. */
  registerStage: (element: HTMLDivElement | null) => void;
  registerRing: (element: HTMLDivElement | null) => void;
  /** Reports that a reel has its cover and preview ready. */
  markReelReady: (reelId: string) => void;
};

/**
 * Everything the ring needs to run.
 *
 * Two numbers drive the whole thing: `formation` deals the cards out and
 * `expansion` opens the ring up. Nothing else is animated by hand, so the
 * loader and the hero can never drift apart.
 */
export function useReelEngine(): ReelEngine {
  const reduceMotion = useReducedMotion();
  const reduced = reduceMotion === true;

  const formation = useMotionValue(0);
  const expansion = useMotionValue(0);
  const entrance = useMotionValue(0);

  // The visitor turns a target angle, the visible angle follows it through a
  // spring, so the ring never snaps to a new position.
  const targetAngle = useMotionValue(0);
  const angle = useSpring(targetAngle, { stiffness: 90, damping: 20, mass: 0.9 });

  const [phase, setPhase] = useState<ReelPhase>("loading");
  const [formed, setFormed] = useState(false);
  const [assignments, setAssignments] = useState<number[]>(() =>
    REELS.slice(0, REEL_SLOTS).map((_, index) => index),
  );
  const [readyReels, setReadyReels] = useState<string[]>([]);

  const phaseRef = useRef<ReelPhase>("loading");
  const assignmentsRef = useRef(assignments);
  const readyRef = useRef<string[]>([]);
  const revealStarted = useRef(false);

  const cardsRef = useRef<(HTMLElement | null)[]>([]);
  const videosRef = useRef<(HTMLVideoElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const hiddenSlots = useRef(new Set<number>());
  const hoveredRef = useRef<HTMLElement | null>(null);
  const frameCount = useRef(0);

  const written = useRef(new Map<string, string>());
  const dragged = useRef(false);

  useEffect(() => {
    assignmentsRef.current = assignments;
  }, [assignments]);
  useEffect(() => {
    readyRef.current = readyReels;
  }, [readyReels]);

  const changePhase = useCallback((next: ReelPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const consumeDrag = useCallback(() => {
    const wasDragging = dragged.current;
    dragged.current = false;
    return wasDragging;
  }, []);

  /** Writes to the DOM only when the value actually changed. */
  const write = useCallback((key: string, value: string, apply: () => void) => {
    if (written.current.get(key) === value) return;
    written.current.set(key, value);
    apply();
  }, []);

  const markReelReady = useCallback((reelId: string) => {
    setReadyReels((previous) => (previous.includes(reelId) ? previous : [...previous, reelId]));
  }, []);

  const registerCard = useCallback((slot: number, element: HTMLElement | null) => {
    cardsRef.current[slot] = element;
    // A card that was replaced starts from nothing, so its old place in the
    // write cache has to go.
    if (element) {
      written.current.delete(`card:${slot}:transform`);
      written.current.delete(`card:${slot}:opacity`);
      written.current.delete(`card:${slot}:visibility`);
    }
  }, []);

  const registerVideo = useCallback((slot: number, element: HTMLVideoElement | null) => {
    videosRef.current[slot] = element;
  }, []);

  const registerStage = useCallback((element: HTMLDivElement | null) => {
    stageRef.current = element;
  }, []);

  const registerRing = useCallback((element: HTMLDivElement | null) => {
    ringRef.current = element;
  }, []);

  const formationControls = useRef<{ stop: () => void } | null>(null);
  const expansionControls = useRef<{ stop: () => void } | null>(null);
  const entranceControls = useRef<{ stop: () => void } | null>(null);

  const skip = useCallback(() => {
    formationControls.current?.stop();
    expansionControls.current?.stop();
    entranceControls.current?.stop();
    formation.set(1);
    expansion.set(1);
    entrance.set(1);
    setFormed(true);
    changePhase("live");
  }, [changePhase, entrance, expansion, formation]);

  // Deal the cards out while the assets load.
  useEffect(() => {
    if (reduced) {
      // Less motion means no loader, so the scene is simply placed where it
      // ends up. The reveal never runs, there is nothing to reveal.
      formation.set(1);
      expansion.set(1);
      entrance.set(1);
      const frame = requestAnimationFrame(() => changePhase("live"));
      return () => cancelAnimationFrame(frame);
    }

    const controls = animate(formation, 1, {
      duration: FORMATION_DURATION,
      ease: "linear",
      onComplete: () => setFormed(true),
    });
    formationControls.current = controls;

    return () => controls.stop();
  }, [changePhase, entrance, expansion, formation, reduced]);

  // Open the ring only when the cards are dealt and the real assets are ready.
  const poolReady = useMemo(() => {
    return assignments.every((index) => readyReels.includes(REELS[index % REELS.length].id));
  }, [assignments, readyReels]);

  useEffect(() => {
    if (reduced || !formed || !poolReady || revealStarted.current) return;
    revealStarted.current = true;
    changePhase("revealing");

    expansionControls.current = animate(expansion, 1, {
      duration: EXPANSION_DURATION,
      ease: [0.5, 0, 0.15, 1],
    });

    // The header, the frame and the headline start while the cards are still
    // settling. The steps overlap, they are not queued.
    entranceControls.current = animate(entrance, 1, {
      duration: HANDOFF_DURATION,
      ease: [0.22, 1, 0.36, 1],
      onComplete: () => changePhase("live"),
    });
  }, [changePhase, entrance, expansion, formed, poolReady, reduced]);

  // Escape and Tab end the entrance, so the visitor is never held by it.
  useEffect(() => {
    if (phase === "live" || reduced) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Tab") return;
      // Escape is swallowed, but Tab keeps moving the focus, so the page stays
      // reachable while the entrance ends.
      if (event.key === "Escape") event.preventDefault();
      skip();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, reduced, skip]);

  // Scrolling does nothing while the entrance plays, so a stray wheel flick
  // cannot cut the animation short.
  useEffect(() => {
    if (phase === "live" || reduced) return;

    // The event is stopped as well as prevented, so the smooth scroll never
    // sees it and the page cannot move under the entrance.
    const block = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const blocking: AddEventListenerOptions = { passive: false, capture: true };
    const blockKeys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // Keys that belong to a control are left alone, so the skip button can
      // still be pressed with the space bar.
      if (target?.closest("a, button, input, textarea, select, [contenteditable]")) return;
      if (["Space", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
        event.preventDefault();
      }
    };

    window.addEventListener("wheel", block, blocking);
    window.addEventListener("touchmove", block, blocking);
    window.addEventListener("keydown", blockKeys, { capture: true });

    return () => {
      window.removeEventListener("wheel", block, blocking);
      window.removeEventListener("touchmove", block, blocking);
      window.removeEventListener("keydown", blockKeys, { capture: true });
    };
  }, [phase, reduced]);

  // Drag, wheel and swipe turn the ring.
  useEffect(() => {
    if (reduced) return;

    let pointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let travelled = 0;

    const onPointerDown = (event: PointerEvent) => {
      if (phaseRef.current !== "live") return;
      pointerId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      travelled = 0;
      dragged.current = false;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      travelled += Math.abs(dx);

      // Only a horizontal gesture turns the ring, so vertical scrolling still works.
      if (Math.abs(dx) > Math.abs(dy)) {
        targetAngle.set(targetAngle.get() + dx * DRAG_RATE);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      pointerId = null;
      dragged.current = travelled > 8;
    };

    const onWheel = (event: WheelEvent) => {
      if (phaseRef.current !== "live") return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      targetAngle.set(targetAngle.get() + delta * WHEEL_RATE);
    };

    const onPointerMoveStage = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointermove", onPointerMoveStage, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onPointerMoveStage);
    };
  }, [reduced, targetAngle]);

  /** Draws one frame of the ring. Every write is checked first, so a ring that
   * has stopped turning stops touching the DOM. */
  const renderFrame = useCallback(
    (seconds: number) => {
      if (phaseRef.current !== "loading") {
        targetAngle.set(targetAngle.get() + IDLE_SPIN * seconds);
      }

      const scene = reelScene(expansion.get());
      const camera = reelCamera(scene.tilt, scene.perspective);
      const turn = angle.get();
      const progress = formation.get();

      const ring = ringRef.current;
      if (ring) {
        // The ring is lifted by the height of its tilt, so the card at the
        // front stays in the middle of the stage while the camera looks down
        // into the cylinder.
        const lift = scene.radius * Math.sin((scene.tilt * Math.PI) / 180);
        write("ring:lift", `${lift}`, () => ring.style.setProperty("--reel-lift", `${lift.toFixed(2)}px`));
        write("ring:tilt", `${scene.tilt}`, () => ring.style.setProperty("--reel-tilt", `${scene.tilt}deg`));
        write("ring:roll", `${scene.roll}`, () => ring.style.setProperty("--reel-roll", `${scene.roll}deg`));
        write("ring:scale", `${scene.scale}`, () => ring.style.setProperty("--reel-scale", `${scene.scale}`));
      }

      const stage = stageRef.current;
      if (stage) {
        write("stage:perspective", `${scene.perspective}`, () =>
          stage.style.setProperty("--reel-perspective", `${scene.perspective}px`),
        );
      }

      const live = phaseRef.current === "live";

      for (let slot = 0; slot < REEL_SLOTS; slot += 1) {
        const element = cardsRef.current[slot];
        if (!element) continue;

        const pose = reelPose(reelAngle(slot, turn), progress, scene);
        const facing = reelFacing(pose, camera);

        // The cards stand on the inside of the cylinder, so the near wall is
        // seen from behind while the camera is outside the ring.
        const flip = facing < 0 ? 180 : 0;
        const transform = `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, ${pose.z.toFixed(2)}px) rotateY(${(pose.yaw + flip).toFixed(2)}deg) scale(var(--reel-scale, 1))`;

        write(`card:${slot}:transform`, transform, () => {
          element.style.transform = transform;
        });

        // A card that is about to pass the camera fades out, so it is never
        // thrown across the page.
        const fade = reelNearFade(pose, scene);
        const opacity = (pose.appear * fade).toFixed(3);
        write(`card:${slot}:opacity`, opacity, () => {
          element.style.opacity = opacity;
        });

        const hidden = pose.behindCamera || pose.appear <= 0.001 || fade <= 0.002;
        write(`card:${slot}:visibility`, `${hidden}`, () => {
          element.style.visibility = hidden ? "hidden" : "visible";
        });

        // Only the cards that face the camera play their preview.
        const video = videosRef.current[slot];
        if (video) {
          const shouldPlay = live && !hidden && facing > 0.2;
          const playing = !video.paused;
          if (shouldPlay && video.paused) {
            void video.play().catch(() => undefined);
          } else if (!shouldPlay && playing) {
            video.pause();
          }
        }

        // A card that has passed the back of the cylinder is out of sight, so it
        // picks up the next reel and shows it when it comes round again. The
        // slot is remembered rather than the element, because a card that took
        // a new reel is a new element.
        const wasHidden = hiddenSlots.current.has(slot);
        if (pose.behindCamera && !wasHidden) {
          hiddenSlots.current.add(slot);
          const current = assignmentsRef.current[slot] ?? 0;
          for (let step = 1; step <= REELS.length; step += 1) {
            const candidate = (current + step) % REELS.length;
            if (readyRef.current.includes(REELS[candidate].id)) {
              setAssignments((previous) => {
                const next = [...previous];
                next[slot] = candidate;
                return next;
              });
              break;
            }
          }
        } else if (!pose.behindCamera && wasHidden) {
          hiddenSlots.current.delete(slot);
        }
      }

      // Hover is worked out every third frame instead of on every move.
      frameCount.current += 1;
      if (frameCount.current % 3 !== 0) return;

      const point = pointerRef.current;
      if (!point) return;

      const under = document.elementFromPoint(point.x, point.y);
      const card = (under?.closest("[data-reel-card]") as HTMLElement | null) ?? null;
      if (card === hoveredRef.current) return;

      hoveredRef.current?.removeAttribute("data-reel-hover");
      card?.setAttribute("data-reel-hover", "true");
      hoveredRef.current = card;
    },
    [angle, expansion, formation, targetAngle, write],
  );

  useAnimationFrame((_time, delta) => {
    renderFrame(Math.min(0.05, delta / 1000));
  });

  const sync = useCallback(() => {
    renderFrame(0);
  }, [renderFrame]);

  const ready = useMemo(() => {
    return assignments.filter((index) => readyReels.includes(REELS[index % REELS.length].id)).length;
  }, [assignments, readyReels]);

  return {
    phase,
    reduced,
    formation,
    expansion,
    entrance,
    ready,
    total: REEL_SLOTS,
    assignments,
    skip,
    consumeDrag,
    sync,
    registerCard,
    registerVideo,
    registerStage,
    registerRing,
    markReelReady,
  };
}
