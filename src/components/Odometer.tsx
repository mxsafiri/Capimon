"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/**
 * A number that rolls into place, one wheel per digit.
 *
 * Each digit is a column of 0–9 that turns to its value, the leftmost first,
 * so a figure assembles like a mechanical counter rather than counting up.
 * Anything that is not a digit — currency signs, separators, units — stands
 * still. A live update turns only the wheels whose digit changed.
 */
export function Odometer({ value, className = "", stagger = 0.11, live = false, duration = 2.1 }: {
  value: string; className?: string; stagger?: number;
  /** Seconds each wheel takes to turn. */
  duration?: number;
  /** Turn at once, without waiting to be scrolled to — for figures in fixed chrome. */
  live?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "-15% 0px -15% 0px" });
  const reduced = useReducedMotion() ?? false;
  /*
   * No timer fallback: a timer would settle the wheels before the reader ever
   * reaches them, which is the whole effect gone. Without an observer at all
   * (very old browsers) the figure is simply shown — decided after mount, so
   * the server's markup and the first client render agree.
   */
  const [noObserver, setNoObserver] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setNoObserver(true), 0);
      return () => clearTimeout(id);
    }
  }, []);
  const on = live || seen || noObserver;

  const chars = [...value];
  let d = 0;
  return (
    <span ref={ref} className={`inline-flex items-end leading-none ${className}`} aria-label={value}>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) return <span key={`s${i}`} aria-hidden className="inline-block h-[1em] whitespace-pre leading-none">{c}</span>;
        const order = d++;
        return <Wheel key={`d${chars.length - i}`} digit={on || reduced ? +c : 0} delay={reduced ? 0 : order * stagger} instant={reduced} duration={duration} />;
      })}
    </span>
  );
}

function Wheel({ digit, delay, instant, duration }: { digit: number; delay: number; instant: boolean; duration: number }) {
  return (
    <span aria-hidden className="relative inline-block h-[1em] overflow-hidden leading-none tabular-nums">
      {/* Sizes the wheel to one digit. */}
      <span className="invisible">0</span>
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        initial={false}
        animate={{ y: `${-digit}em` }}
        transition={instant ? { duration: 0 } : { delay, duration, ease: [0.33, 1, 0.68, 1] }}
      >
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="block h-[1em] leading-none">{n}</span>
        ))}
      </motion.span>
    </span>
  );
}
