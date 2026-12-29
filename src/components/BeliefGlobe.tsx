"use client";

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { useStage } from "@/lib/useStage";
import { DotGlobe } from "./DotGlobe";

/**
 * What CAPX believes, around the world it is built for.
 *
 * The stage is pinned while three beliefs pass. "We believe in" holds on the
 * left, the belief itself takes the right, and between them the globe turns:
 * from Dar es Salaam, to a route across to New York, to the continent lit up
 * with routes to Africa's other exchanges. A caption under it says which
 * markets are live and which are where the rails go next. Each belief is one stretch of scroll; the
 * numbers jump straight to one.
 */

const BELIEFS = [
  {
    title: "Open access",
    body: "A brokerage account should not be a passport check. Anyone with a wallet and an internet connection can hold an asset that settles on a public chain.",
  },
  {
    title: "Honest infrastructure",
    body: "Prices come from an oracle you can verify, supply comes from a contract you can read, and balances live in a wallet you control. Nothing here is a screenshot of a database.",
  },
  {
    title: "Composability",
    body: "A tokenized share is not an end state. It is collateral, it is a leg in a strategy, it is programmable. The same primitives DeFi already runs on.",
  },
];

const EASE = [0.16, 1, 0.3, 1] as const;

const CAPTIONS = [
  "Live · Dar es Salaam Stock Exchange",
  "Live · Dar es Salaam to US markets",
  "Next · Nairobi, Lagos, Johannesburg, Cairo, Accra, Casablanca",
];

export function BeliefGlobe() {
  const { t } = useT();
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { w, h, chrome } = useStage();
  // A phone stacks the headline over the globe and takes less scroll per belief.
  const narrow = w > 0 && w < 1024;
  const stageH = Math.max(h - chrome, 560);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = Math.min(BELIEFS.length - 1, Math.floor(v * BELIEFS.length * 0.999));
    setActive((a) => (a === i ? a : i));
  });

  const jumpTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - chrome;
    window.scrollTo({ top: top + (el.offsetHeight - stageH) * ((i + 0.5) / BELIEFS.length), behavior: reduced ? "auto" : "smooth" });
  };

  const b = BELIEFS[active];
  const globe = narrow ? Math.min(w - 40, stageH * 0.44, 520) : Math.min(stageH * 0.62, 560);

  return (
    <section ref={ref} aria-label={t("We believe in")} className="relative border-y hairline" style={{ height: stageH + h * (w < 768 ? 0.6 : 0.9) * BELIEFS.length }}>
      <div className="sticky overflow-hidden" style={{ top: chrome, height: stageH }}>
        <div className="mx-auto flex h-full max-w-[1400px] flex-col justify-center px-5 sm:px-8">
          <div className="eyebrow">{t("A message from CAPX")}</div>

          <div className="mt-4 grid items-center gap-y-1 lg:mt-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
            <h2 className="display text-[clamp(1.8rem,3.6vw,3.6rem)]">{t("We believe in")}</h2>

            <div style={{ width: globe }} className="order-3 mx-auto mt-5 lg:order-none lg:mt-0">
              <DotGlobe progress={scrollYProgress} />
              {/* What the globe is showing, so a route is never read as a live market. */}
              <div className="relative mt-3 min-h-[2.6em] text-center text-[12px] leading-snug text-[var(--muted)] lg:min-h-0">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={active}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } }}
                    exit={reduced ? undefined : { opacity: 0, y: -6, transition: { duration: 0.2 } }}
                    className="mx-auto max-w-[30em]">
                    <span className={`mr-1.5 inline-block h-1.5 w-1.5 translate-y-[-1px] rounded-full align-middle ${active < 2 ? "bg-[var(--color-up)]" : "ring-1 ring-[var(--muted)]"}`} />
                    {t(CAPTIONS[active])}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="relative order-2 h-[1.1em] overflow-hidden text-[clamp(1.8rem,3.6vw,3.6rem)] lg:order-none lg:text-right">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={active}
                  initial={reduced ? false : { y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1, transition: { duration: 0.7, ease: EASE } }}
                  exit={reduced ? undefined : { y: "-100%", opacity: 0, transition: { duration: 0.4, ease: EASE } }}
                  className="display contra whitespace-nowrap text-[var(--color-accent)]"
                >
                  {t(b.title)}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-6 lg:mt-8 lg:gap-10">
            <div className="relative min-h-[5.5em] max-w-md text-[14px] leading-relaxed text-[var(--muted)] lg:text-[16px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={active}
                  initial={reduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.15, ease: EASE } }}
                  exit={reduced ? undefined : { opacity: 0, y: -8, transition: { duration: 0.2 } }}
                >
                  {t(b.body)}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="flex shrink-0 gap-2">
              {BELIEFS.map((x, i) => (
                <button key={x.title} type="button" onClick={() => jumpTo(i)} aria-current={i === active ? "step" : undefined}
                  aria-label={t(x.title)}
                  className={`tnum grid h-9 w-9 place-items-center rounded-full border text-[11px] transition-colors ${
                    i === active ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]" : "hairline text-[var(--muted)] hover:text-[var(--fg)]"}`}>
                  0{i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
