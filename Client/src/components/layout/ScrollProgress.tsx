"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";

export default function ScrollProgress() {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothed = useSpring(scrollYProgress, { stiffness: 220, damping: 32, mass: 0.3 });
  const scaleX = reduceMotion ? scrollYProgress : smoothed;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#8f8a80]"
      style={{ scaleX }}
    />
  );
}
