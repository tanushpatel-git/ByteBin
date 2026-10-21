"use client";

import { motion, useTransform } from "framer-motion";
import { TransitionLink as Link } from "@/components/providers/PageTransition";
import { ArrowRight } from "lucide-react";
import HighlightsGrid from "./HighlightsGrid";
import ReelRing from "./ReelRing";
import { useReelEntrance } from "./ReelEntrance";

export default function Hero() {
  const { entrance } = useReelEntrance();

  // The headline waits for the wall to open, then comes up under it.
  const contentOpacity = useTransform(entrance, [0, 0.58, 1], [0, 0, 1]);
  const contentLift = useTransform(entrance, [0, 0.58, 1], [36, 36, 0]);
  const scrimOpacity = useTransform(entrance, [0.1, 0.86], [0, 1]);

  return (
    <>
      <section id="home" className="relative">
        <ReelRing />

        <motion.div className="reel-scrim" style={{ opacity: scrimOpacity }} aria-hidden="true" />

        <motion.div
          className="relative z-[80] mx-auto w-[min(100%-48px,1370px)] lm-760:w-[min(100%-32px,680px)]"
          style={{ opacity: contentOpacity, y: contentLift }}
        >
          <div className="grid min-h-[min(690px,calc(100svh-82px))] grid-cols-[1.05fr_.95fr] items-center gap-8 border-b border-[#d8d5cc] py-16 lm-760:min-h-0 lm-760:grid-cols-1 lm-760:py-16 lm-430:py-12">
            <div className="max-w-[680px] py-5">
              <p className="mb-7 flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f] lm-430:mb-5 lm-430:text-[12px]">
                <span className="size-[7px] rounded-full bg-[#9ba98b]" />A calmer space to create with code
              </p>

              <h1 className="m-0 text-[clamp(54px,6.2vw,86px)] leading-[1.12] font-normal tracking-[-.065em] text-[#292822] lm-760:text-[clamp(48px,10vw,72px)] lm-430:text-[clamp(43px,12vw,58px)]">
                Build anything
                <br />
                Learn anytime
              </h1>

              <p className="mt-7 mb-0 max-w-[490px] text-[clamp(18px,1.8vw,23px)] leading-[1.55] tracking-[-.025em] text-[#6d695f] lm-760:mt-5 lm-760:text-[18px]">
                Your ideas, your repositories, and helpful AI tools together in one workspace.
              </p>

              <Link
                href="/register"
                className="mt-9 inline-flex min-h-[58px] min-w-[190px] items-center justify-center gap-3 border border-[#8f8a80] px-6 text-[15px] font-medium text-[#36342e] no-underline transition-[background-color,border-color] hover:border-[#292822] hover:bg-[#f1eee4] lm-430:mt-7"
              >
                Get started <ArrowRight size={17} strokeWidth={1.7} />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <HighlightsGrid />
    </>
  );
}
