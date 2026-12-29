"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

/**
 * The opening scene: Dar es Salaam, then the market.
 *
 * The page arrives on the skyline seen from the harbour, full bleed and moving.
 * Scrolling does not leave it — the stage is pinned while the film draws in to
 * a card at the centre of a quiet page, the welcome line parts around it, and
 * the card rises from the waterline to the aerial view of the port. Only then
 * does the page move on.
 *
 * Everything is driven by the section's scroll progress, so it runs as fast or
 * as slow as the reader scrolls and reverses when they scroll back. The work
 * per frame is a clip-path, two opacities and one spacer: nothing re-renders.
 */

/** Smooth in and out, so each stage settles rather than stops. */
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function useStage() {
  const [s, setS] = useState({ w: 1440, h: 900, chrome: 0 });
  useEffect(() => {
    const chromeEl = document.getElementById("site-chrome");
    const measure = () =>
      setS({ w: window.innerWidth, h: window.innerHeight, chrome: chromeEl?.offsetHeight ?? 0 });
    measure();
    const ro = chromeEl ? new ResizeObserver(measure) : null;
    if (chromeEl && ro) ro.observe(chromeEl);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  return s;
}

export function WelcomeScene() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { t } = useT();
  const { w, h, chrome } = useStage();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const narrow = w < 768;
  const stageH = Math.max(h - chrome, 320);

  // The card the film becomes: portrait, the shape of the aerial shot.
  const cardW = narrow ? Math.min(w * 0.58, 300) : Math.min(Math.max(w * 0.21, 240), 360);
  const cardH = Math.min(cardW * 1.3, stageH * (narrow ? 0.46 : 0.62));
  const insetX = (w - cardW) / 2;
  const insetY = (stageH - cardH) / 2;

  // Reduced motion holds the opening frame; the scene still reads.
  const p: MotionValue<number> = scrollYProgress;
  const shrink = useTransform(p, (v) => (reduced ? 0 : ease(Math.min(Math.max((v - 0.04) / 0.42, 0), 1))));
  const rise = useTransform(p, (v) => (reduced ? 0 : ease(Math.min(Math.max((v - 0.34) / 0.3, 0), 1))));
  const after = useTransform(p, (v) => (reduced ? 0 : ease(Math.min(Math.max((v - 0.5) / 0.2, 0), 1))));

  const clip = useTransform(shrink, (s) =>
    `inset(${insetY * s}px ${insetX * s}px ${insetY * s}px ${insetX * s}px round ${28 * s}px)`);
  // Inside the card the film eases back slightly, so it reads as the same
  // shot drawing away rather than a crop.
  const filmScale = useTransform(shrink, (s) => 1.06 - 0.06 * s);
  const shade = useTransform(shrink, (s) => 0.24 * (1 - s));
  const gap = narrow ? 20 : 36;
  // Never less than a word space, so the closed line still reads as words.
  const spacer = useTransform(shrink, (s) => `calc(0.28em + ${(narrow ? cardH : cardW) * s + gap * 2 * s}px)`);
  // White over the film, the page's own ink once the film has become a card.
  const ink = useTransform(shrink, (s) => {
    const k = Math.min(Math.max((s - 0.35) / 0.4, 0), 1);
    return `color-mix(in oklab, #ffffff ${Math.round((1 - k) * 100)}%, var(--fg))`;
  });
  const glow = useTransform(shrink, (s) => `0 2px 28px rgba(0,0,0,${(0.35 * (1 - s)).toFixed(3)})`);
  const hint = useTransform(p, (v) => (reduced ? 1 : Math.max(1 - v / 0.06, 0)));
  const lineY = useTransform(after, (a) => 18 * (1 - a));
  const aerialScale = useTransform(rise, (r) => 1.12 - 0.12 * r);

  return (
    <section
      ref={ref}
      aria-label={t("Welcome to Capital in Motion")}
      className="relative"
      style={{ height: reduced ? stageH : stageH + (narrow ? 1.3 : 1.7) * h }}
    >
      <div className="sticky overflow-hidden" style={{ top: chrome, height: stageH }}>
        {/* The film, clipped from full bleed down to the card. */}
        <motion.div className="absolute inset-0 will-change-[clip-path]" style={{ clipPath: clip }}>
          <motion.video
            className="absolute inset-0 h-full w-full object-cover"
            style={{ scale: filmScale }}
            src="/home/dar-skyline.mp4"
            poster="/home/dar-skyline.jpg"
            autoPlay={!reduced}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden
          />
          {/* The rise: from the waterline to above the port. */}
          <motion.img
            src="/home/dar-aerial.jpg"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover"
            style={{ opacity: rise, scale: aerialScale }}
          />
          <motion.div className="absolute inset-0 bg-black" style={{ opacity: shade }} />
        </motion.div>

        {/* The welcome line, parting around the card. */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5">
          <motion.p
            className={`display flex items-center justify-center text-center leading-[0.95] ${
              narrow ? "flex-col text-[clamp(1.9rem,9vw,2.6rem)]" : "flex-row whitespace-nowrap text-[clamp(1.8rem,3.1vw,3.4rem)]"
            }`}
            style={{ color: ink, textShadow: glow, fontVariationSettings: '"wdth" 112', fontWeight: 600 }}
          >
            <span>{t("Welcome to")}</span>
            <motion.span aria-hidden className="block shrink-0" style={narrow ? { height: spacer } : { width: spacer }} />
            <span>
              Capital <span className="contra">in Motion</span>
            </span>
          </motion.p>
        </div>

        {/* Then the claim, under the card. */}
        <motion.p
          className="absolute inset-x-0 mx-auto max-w-[34rem] px-6 text-center text-[15px] leading-snug text-[var(--muted)] sm:text-lg"
          style={{ top: insetY + cardH + (narrow ? 70 : 28), opacity: after, y: lineY }}
        >
          {t("At CAPX, Dar es Salaam’s listed companies and the world’s largest trade on one open market — priced live, bought in shillings.")}
        </motion.p>

        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center text-[12px] text-white/85"
          style={{ opacity: hint }}
        >
          <span className="flex items-center gap-2">
            {t("Scroll to explore")}
            <motion.span animate={reduced ? undefined : { y: [0, 5, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>↓</motion.span>
          </span>
        </motion.div>
      </div>
    </section>
  );
}
