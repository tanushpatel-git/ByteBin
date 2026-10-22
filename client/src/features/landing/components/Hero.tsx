"use client";

import { motion, useTransform } from "framer-motion";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { ArrowRight } from "lucide-react";
import HighlightsGrid from "./HighlightsGrid";
import ReelRing from "./ReelRing";
import { useReelEntrance } from "./ReelEntrance";

export default function Hero() {
  const { entrance, phase } = useReelEntrance();

  // The message comes in below the ring after its entrance completes.
  const contentOpacity = useTransform(entrance, [0, 0.58, 1], [0, 0, 1]);
  const contentLift = useTransform(entrance, [0, 0.58, 1], [36, 36, 0]);

  return (
    <>
      <section id="home" className="premium-reel-hero relative min-h-[min(690px,calc(100svh-82px))] overflow-hidden border-b border-[#bdbdb8]">
        <ReelRing />
      </section>

      <motion.section
        className="premium-copy-section border-b border-[#bdbdb8]"
        style={{ opacity: contentOpacity, y: contentLift, pointerEvents: phase === "live" ? "auto" : "none" }}
        aria-labelledby="landing-title"
      >
        <div className="premium-copy-grid mx-auto grid w-[min(100%-48px,1370px)] grid-cols-[1.05fr_.95fr] items-center gap-8 py-16 lm-760:w-[min(100%-32px,680px)] lm-760:grid-cols-1 lm-760:gap-7 lm-760:py-12">
          <div className="max-w-[680px]">
            <p className="mb-7 flex items-center gap-3 text-[12px] font-medium tracking-[.13em] text-[#5e5e59] uppercase lm-430:mb-5 lm-430:text-[11px]">
              <span className="size-2 rounded-full bg-[#27c5b5] shadow-[0_0_0_4px_rgba(39,197,181,.13)]" />A calmer space to create with code
            </p>

            <h1 id="landing-title" className="premium-display m-0 text-[clamp(58px,6.5vw,94px)] leading-[.95] font-normal tracking-[-.065em] text-[#111111] lm-760:text-[clamp(54px,10vw,78px)] lm-430:text-[clamp(46px,12vw,62px)]">
              Build anything.
              <br />
              <span className="premium-display-light">Learn anytime</span>
            </h1>
          </div>

          <div className="premium-copy-aside max-w-[420px] lm-760:max-w-[520px]">
            <p className="mb-0 text-[clamp(16px,1.45vw,19px)] leading-[1.65] tracking-[-.015em] text-[#666666] lm-760:text-[17px]">
              Your ideas, your repositories, and helpful AI tools together in one workspace.
            </p>
            <Link
              href="/register"
              className="premium-cta mt-8 inline-flex min-h-[58px] min-w-[210px] items-center justify-center gap-3 border border-[#111111] bg-white px-6 text-[14px] font-semibold text-[#111111] no-underline transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-[#d7ff35] lm-430:mt-7"
            >
              Get started <ArrowRight size={17} strokeWidth={1.7} />
            </Link>
          </div>
        </div>
      </motion.section>

      <HighlightsGrid />
    </>
  );
}
