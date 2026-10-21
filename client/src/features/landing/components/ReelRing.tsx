"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { REELS, type Reel } from "../lib/reel-data";
import { useReelEntrance } from "./ReelEntrance";

/** One reel on the wall. It is a real link, so it can be tabbed to and opened. */
function ReelCard({ slot, reel }: { slot: number; reel: Reel }) {
  const { registerCard, registerVideo, markReelReady } = useReelEntrance();
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [coverReady, setCoverReady] = useState(!reel.cover);
  const [videoReady, setVideoReady] = useState(!reel.video);

  useLayoutEffect(() => {
    registerCard(slot, cardRef.current);
    return () => registerCard(slot, null);
  }, [registerCard, slot]);

  useLayoutEffect(() => {
    registerVideo(slot, videoRef.current);
    return () => registerVideo(slot, null);
  }, [registerVideo, slot]);

  // The ring only opens once every card on show is really ready.
  useEffect(() => {
    if (coverReady && videoReady) markReelReady(reel.id);
  }, [coverReady, markReelReady, reel.id, videoReady]);

  return (
    <a
      ref={cardRef}
      href={reel.href}
      className="reel-card"
      data-reel-card=""
      data-reel-slot={slot}
    >
      <span className="reel-card__media" aria-hidden="true">
        {reel.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={reel.cover}
            alt=""
            className="reel-card__cover"
            onLoad={() => setCoverReady(true)}
          />
        ) : (
          <span
            className="reel-card__placeholder"
            style={{
              backgroundImage: `linear-gradient(155deg, ${reel.tint[0]} 0%, ${reel.tint[1]} 100%)`,
            }}
          />
        )}
        {reel.video ? (
          <video
            ref={videoRef}
            className="reel-card__video"
            src={reel.video}
            poster={reel.cover}
            muted
            loop
            playsInline
            preload="auto"
            onCanPlay={() => setVideoReady(true)}
          />
        ) : null}
      </span>
      <span className="reel-card__scrim" aria-hidden="true" />
      <span className="reel-card__note" aria-hidden="true">
        {reel.note}
      </span>
      <span className="sr-only">{reel.title}</span>
    </a>
  );
}

/**
 * The wall.
 *
 * The stage holds the perspective, the ring holds the turn. The cards are
 * moved by the engine on every frame, so nothing here animates on its own.
 */
export default function ReelRing() {
  const { assignments, registerRing, registerStage, sync, consumeDrag, phase } = useReelEntrance();

  // Put the ring in place before the first paint, so it never shows up empty.
  useLayoutEffect(() => {
    sync();
  }, [sync]);

  // A turn of the ring is not a click on a card.
  const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!consumeDrag()) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={registerStage}
      className="reel-stage"
      data-reel-stage=""
      style={{ pointerEvents: phase === "live" ? "auto" : "none" }}
      onClickCapture={onClickCapture}
    >
      <div ref={registerRing} className="reel-ring" data-reel-ring="">
        {assignments.map((index, slot) => {
          const reel = REELS[index % REELS.length];
          return <ReelCard key={`${reel.id}-${slot}`} slot={slot} reel={reel} />;
        })}
      </div>
    </div>
  );
}
