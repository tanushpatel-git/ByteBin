"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Code2, GitBranch, Sparkles } from "lucide-react";
import Image from "next/image";
import HeroImage from "../../../../public/assets/heroImage.png";

const highlights = [
  {
    icon: Code2,
    title: "AI code workspace",
    description: "Understand, improve, and build with AI beside you.",
  },
  {
    icon: GitBranch,
    title: "GitHub connected",
    description: "Bring your repositories into one focused workspace.",
  },
  {
    icon: Sparkles,
    title: "Ideas into action",
    description: "Move from a first thought to a finished feature.",
  },
];

export default function Hero() {
  const reduceMotion = useReducedMotion();

  return (
    <section id="home" className="mx-auto w-[min(100%-48px,1370px)] lm-760:w-[min(100%-32px,680px)]">
      <motion.div
        className="grid min-h-[min(690px,calc(100svh-82px))] grid-cols-[1.05fr_.95fr] items-center gap-8 border-b border-[#d8d5cc] py-16 lm-760:min-h-0 lm-760:grid-cols-1 lm-760:py-16 lm-430:py-12"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="max-w-[680px] py-5">
          <p className="mb-7 flex items-center gap-2 text-[13px] font-medium tracking-[.015em] text-[#6d695f] lm-430:mb-5 lm-430:text-[12px]">
            <span className="size-[7px] rounded-full bg-[#9ba98b]" />
            A calmer space to create with code
          </p>

          <h1 className="m-0 text-[clamp(54px,6.2vw,86px)] leading-[1.12] font-normal tracking-[-.065em] text-[#292822] lm-760:text-[clamp(48px,10vw,72px)] lm-430:text-[clamp(43px,12vw,58px)]">
            Build anything
            <br />
            Learn anytime
          </h1>

          <p className="mt-7 mb-0 max-w-[490px] text-[clamp(18px,1.8vw,23px)] leading-[1.55] tracking-[-.025em] text-[#6d695f] lm-760:mt-5 lm-760:text-[18px]">
            Your ideas, your repositories, and helpful AI tools together in one workspace.
          </p>

          <a
            href="/register"
            className="mt-9 inline-flex min-h-[58px] min-w-[190px] items-center justify-center gap-3 border border-[#8f8a80] px-6 text-[15px] font-medium text-[#36342e] no-underline transition-[background-color,border-color] hover:border-[#292822] hover:bg-[#f1eee4] lm-430:mt-7"
          >
            Get started <ArrowRight size={17} strokeWidth={1.7} />
          </a>
        </div>

        <div aria-hidden="true" className="h-[480px] lm-760:hidden" >
          <Image
            className="w-full h-full object-cover"
            src={HeroImage}
            alt="Main site hero banner"
            priority
          />
        </div>
      </motion.div>

      <div id="workspace" className="grid grid-cols-3 border-x border-b border-[#d8d5cc] lm-760:grid-cols-1 lm-760:border-x-0">
        {highlights.map(({ icon: Icon, title, description }, index) => (
          <article
            key={title}
            id={index === 0 ? "ai-tools" : undefined}
            className={`min-h-[215px] px-10 pt-9 pb-8 lm-1050:px-7 lm-760:min-h-0 lm-760:px-2 lm-760:py-7 ${index > 0 ? "border-l border-[#d8d5cc] lm-760:border-t lm-760:border-l-0" : ""}`}
          >
            <Icon size={28} strokeWidth={1.45} className="mb-6 text-[#55534d]" aria-hidden="true" />
            <h2 className="m-0 text-[clamp(21px,2vw,28px)] font-normal tracking-[-.04em] text-[#292822]">{title}</h2>
            <p className="mt-3 mb-0 max-w-[330px] text-[15px] leading-[1.65] text-[#77736a]">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
