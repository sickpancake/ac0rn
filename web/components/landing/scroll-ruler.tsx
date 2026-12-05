"use client";

import { motion, useScroll } from "motion/react";

const ticks = "repeating-linear-gradient(to bottom, #000 0 1px, transparent 1px 8px)";

// A tick ruler down the right edge; the ticks turn white as the page scrolls.
export function ScrollRuler() {
  const { scrollYProgress } = useScroll();
  return (
    <div
      aria-hidden
      style={{ maskImage: ticks, WebkitMaskImage: ticks }}
      className="pointer-events-none fixed top-1/2 right-5 z-10 hidden h-56 w-2 -translate-y-1/2 md:block"
    >
      <div className="absolute inset-0 bg-white/20" />
      <motion.div style={{ scaleY: scrollYProgress }} className="absolute inset-0 origin-top bg-white" />
    </div>
  );
}
