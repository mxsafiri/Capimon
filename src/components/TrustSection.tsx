"use client";

import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { RevealWords } from "./Reveal";
import { SwipeDeck } from "./SwipeDeck";

/**
 * Why CAPX can be checked, on one dark screen.
 *
 * The city sits behind it, dimmed. The claim holds the top; along the bottom
 * the five pillars wait as a row of glass cards, and one at a time opens in
 * white to say what it means and what it rests on. The row turns by itself
 * while it is on screen, and pointing at a card or using the arrows takes over.
 */

const PILLARS = [
  { t: "Native precompiles", b: "B20 tokens are not redeployed contracts. They are native to Base, audited by Base and Spearbit, with Cantina and HackerOne bounty coverage.", proof: "Base · Spearbit" },
  { t: "Verifiable marks", b: "Chainlink total-return feeds publish price × multiplier onchain. CAPX reads updatedAt and flags anything stale rather than showing a confident lie.", proof: "Chainlink" },
  { t: "Policy-aware transfers", b: "Onchain policy registries gate transfers against sanctions lists. Holding and secondary transfer are permissionless; mint and redeem run under issuer KYC.", proof: "Onchain policy" },
  { t: "Corporate actions, onchain", b: "Splits and dividends move the WAD multiplier instead of rewriting balances. CAPX applies the current multiplier everywhere a share count is shown.", proof: "B20 multiplier" },
  { t: "Custody is a choice", b: "Connect your own wallet and CAPX never holds your assets or your keys. Positions are read from the chain and you sign every transaction. Accounts funded with shillings are custodial: CAPX holds those assets for you and records what you are owed.", proof: "Proof of reserves" },
];

const DWELL_MS = 6500;
const EASE = [0.16, 1, 0.3, 1] as const;

export function TrustSection() {
  const { t } = useT();
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const inView = useInView(ref, { margin: "-25% 0px -25% 0px" });
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const settledAt = useRef(0);

  // The picture drifts a little against the scroll: depth, not decoration.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const bgY = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : ["-6%", "6%"]);

  useEffect(() => {
    if (!inView || held || reduced) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % PILLARS.length), DWELL_MS);
    return () => clearTimeout(id);
  }, [active, inView, held, reduced]);

  const go = (d: number) => setActive((a) => (a + d + PILLARS.length) % PILLARS.length);

  return (
    <section ref={ref} className="scope-ink relative isolate overflow-hidden bg-black">
      <motion.div className="absolute inset-[-8%_0] -z-10" style={{ y: bgY }} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/home/dar-skyline.jpg" alt="" className="h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/40 to-black" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-transparent to-transparent" />
      </motion.div>

      <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-10 px-5 py-16 md:min-h-[100svh] md:gap-16 md:py-24 sm:px-8 lg:py-28">
        <div className="max-w-2xl">
          <div className="text-[13px] text-[var(--muted)]">{t("Institutional grade")}</div>
          <h2 className="display mt-4 text-[clamp(2rem,5vw,4.4rem)] text-white">
            <RevealWords text={t("Serious plumbing,")} />
            <br />
            <span className="contra text-white/60"><RevealWords text={t("visible to everyone.")} delay={0.1} /></span>
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/70">
            {t("Every claim on this page resolves to an onchain address you can check yourself.")}
          </p>
        </div>

        <div className="hidden md:block">
          <div
            className="flex h-[320px] gap-3"
            onMouseLeave={() => setHeld(false)}
          >
            {PILLARS.map((p, i) => {
              const on = i === active;
              return (
                <button
                  key={p.t}
                  type="button"
                  /*
                   * Movement, not entry: the cards resize as one opens, which
                   * slides a neighbour under a cursor that has not moved, and an
                   * enter event would then open that neighbour instead.
                   */
                  onMouseMove={() => {
                    setHeld(true);
                    // Let the row settle before the pointer can pick again.
                    if (on || performance.now() - settledAt.current < 650) return;
                    settledAt.current = performance.now();
                    setActive(i);
                  }}
                  onFocus={() => { setHeld(true); setActive(i); }}
                  onClick={() => setActive(i)}
                  aria-expanded={on}
                  className={`relative flex min-w-0 flex-col overflow-hidden rounded-2xl p-5 text-left transition-[flex-grow,background-color,color] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] lg:p-6 ${
                    on ? "grow-[3.2] bg-white text-black" : "grow bg-white/[0.07] text-white ring-1 ring-white/10 backdrop-blur-md hover:bg-white/[0.12]"}`}
                  style={{ flexBasis: 0 }}
                >
                  {/* How long until the row turns. */}
                  {on && inView && !held && !reduced && (
                    <motion.span key={`bar-${active}`} className="absolute inset-x-0 top-0 h-[3px] origin-left bg-black/80"
                      initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: DWELL_MS / 1000, ease: "linear" }} />
                  )}
                  <span className={`grid h-8 w-8 place-items-center rounded-full border text-[11px] tnum ${on ? "border-black/15" : "border-white/20"}`}>
                    0{i + 1}
                  </span>

                  <span className={`mt-auto block font-[family-name:var(--font-display)] font-medium leading-tight tracking-[-0.02em] ${on ? "text-[22px]" : "text-[17px]"}`}>
                    {t(p.t)}
                  </span>

                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.span
                        key="body"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.25, ease: EASE } }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        className="block"
                      >
                        <span className="mt-3 block text-[14px] leading-relaxed text-black/65">{t(p.b)}</span>
                        <span className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-[12px]">
                          <span className="font-semibold">{p.proof}</span>
                          <span className="text-black/45">{t("Verifiable onchain")}</span>
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center gap-2">
            {[-1, 1].map((d) => (
              <button key={d} type="button" onClick={() => { setHeld(true); go(d); }}
                aria-label={d < 0 ? t("Previous") : t("Next")}
                className="grid h-9 w-9 place-items-center rounded-full ring-1 ring-white/20 transition-colors hover:bg-white/10">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <path d={d < 0 ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} />
                </svg>
              </button>
            ))}
            <span className="tnum ml-2 text-[12px] text-white/50">0{active + 1} / 0{PILLARS.length}</span>
          </div>
        </div>

        {/* Phones: the same pillars, swiped across rather than squeezed into one row. */}
        <div className="md:hidden">
          <SwipeDeck count={PILLARS.length} tone="ink" label={t("Institutional grade")} render={(i, on) => {
            const p = PILLARS[i];
            return (
              <div className={`flex h-full min-h-[340px] flex-col rounded-2xl p-5 transition-colors duration-500 ${
                on ? "bg-white text-black" : "bg-white/[0.08] text-white ring-1 ring-white/10 backdrop-blur-md"}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-full border text-[11px] tnum ${on ? "border-black/15" : "border-white/20"}`}>0{i + 1}</span>
                <span className="mt-auto block font-[family-name:var(--font-display)] text-[21px] font-medium leading-tight tracking-[-0.02em]">{t(p.t)}</span>
                <span className={`mt-3 block text-[13.5px] leading-relaxed ${on ? "text-black/65" : "text-white/65"}`}>{t(p.b)}</span>
                <span className={`mt-4 flex items-center justify-between border-t pt-3 text-[12px] ${on ? "border-black/10" : "border-white/15"}`}>
                  <span className="font-semibold">{p.proof}</span>
                  <span className={on ? "text-black/45" : "text-white/45"}>{t("Verifiable onchain")}</span>
                </span>
              </div>
            );
          }} />
        </div>
      </div>
    </section>
  );
}
