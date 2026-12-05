"use client";

import { Dithering } from "@paper-design/shaders-react";
import { useReducedMotion } from "motion/react";

// A slow, white-on-transparent dithered sphere; it holds still with reduced motion on.
export function HeroDither({ className }: { className?: string }) {
  const still = useReducedMotion();
  return (
    <Dithering
      aria-hidden
      className={className}
      colorBack="#00000000"
      colorFront="#ffffff"
      shape="sphere"
      type="4x4"
      size={2}
      speed={still ? 0 : 0.3}
      // Sphere diameter is 6× the box height; offsetY pushes its centre below so only the top ~quarter of the box shows.
      scale={6}
      offsetY={3.27}
      minPixelRatio={1}
    />
  );
}
