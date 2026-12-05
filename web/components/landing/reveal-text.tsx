"use client";

import { Fragment, type ElementType } from "react";
import { MotionConfig, motion, stagger, type Variants } from "motion/react";

const word: Variants = {
  hidden: { y: "110%", opacity: 0, filter: "blur(8px)" },
  shown: { y: "0%", opacity: 1, filter: "blur(0px)", transition: { duration: 0.9, ease: [0.2, 0.7, 0.2, 1] } },
};

// Each word rises out of its own mask and un-blurs, one after another, when the text scrolls into view.
// Lines after the first are greyed, for two-tone headlines. Screen readers get the plain sentence.
export function RevealText({
  lines,
  as: Tag = "h2",
  id,
  className,
  delay = 0,
}: {
  lines: string[];
  as?: ElementType;
  id?: string;
  className?: string;
  delay?: number;
}) {
  return (
    <Tag id={id} className={className}>
      <span className="sr-only">{lines.join(" ")}</span>
      {/* "user": with reduced motion on, words fade in without moving. */}
      <MotionConfig reducedMotion="user">
        <motion.span
          aria-hidden
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true, amount: 0.4 }}
          variants={{ shown: { transition: { delayChildren: stagger(0.04, { startDelay: delay }) } } }}
        >
          {lines.map((line, l) => (
            <span key={l} className={l ? "text-white/40" : undefined}>
              {line.split(" ").map((w, i) => (
                <Fragment key={i}>
                  {/* Padding keeps descenders inside the mask. */}
                  <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-top">
                    <motion.span variants={word} className="inline-block">
                      {w}
                    </motion.span>
                  </span>{" "}
                </Fragment>
              ))}
            </span>
          ))}
        </motion.span>
      </MotionConfig>
    </Tag>
  );
}
