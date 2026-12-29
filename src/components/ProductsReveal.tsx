"use client";

import Link from "next/link";
import {
  AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll,
} from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDse } from "@/lib/useDse";
import { useMarkets, type Candle, type Market } from "@/lib/useMarkets";
import { compactUsd } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AssetLogo } from "./AssetLogo";
import { DseLogo } from "./DseLogo";
import { Counter } from "./Counter";
import { Reveal, RevealWords } from "./Reveal";

/**
 * What you can own, one market per scroll.
 *
 * The stage is pinned while the reader scrolls through it. The list on the
 * left keeps every market in view — the one being shown opens, the others
 * stay as their names — and the panel on the right is rebuilt for each one:
 * its chart is drawn point by point, its bars grow, its assets arrive one at a
 * time. Each market comes to life as it is reached rather than sitting on the
 * page already finished.
 *
 * Wider screens only. A phone gets the plain sections, where a pinned stage
 * would hold the reader in place for three screens of swiping.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

function useStage() {
  const [s, setS] = useState({ h: 900, chrome: 0 });
  useEffect(() => {
    const el = document.getElementById("site-chrome");
    const measure = () => setS({ h: window.innerHeight, chrome: el?.offsetHeight ?? 0 });
    measure();
    const ro = el ? new ResizeObserver(measure) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  return s;
}

function useHistory(symbol: string) {
  const [hist, setHist] = useState<Candle[]>([]);
  useEffect(() => {
    let alive = true;
    fetch(`/api/securities/${symbol.toLowerCase()}/history`)
      .then((r) => r.json())
      .then((j) => { if (alive && j.ok) setHist(j.candles ?? []); })
      .catch(() => {});
    return () => { alive = false; };
  }, [symbol]);
  return hist;
}

export function ProductsReveal() {
  const { t } = useT();
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { h, chrome } = useStage();
  const stageH = Math.max(h - chrome, 560);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const { data } = useMarkets();
  const markets = useMemo(() => data?.markets ?? [], [data]);
  const dse = useDse().filter((d) => d.status === "live");
  const crdb = dse.find((d) => d.symbol === "CRDB") ?? dse[0];
  const crdbHist = useHistory(crdb?.symbol ?? "CRDB");

  const products = [
    {
      key: "dse",
      eyebrow: t("Dar es Salaam Stock Exchange"),
      title: t("Tanzanian shares"),
      body: t("Listed Tanzanian companies, bought in shillings and settled the same day. One token is one share, held in custody."),
      cta: t("Buy CRDB in shillings"),
      href: "/markets/crdb",
    },
    {
      key: "us",
      eyebrow: t("And beyond the DSE"),
      title: t("US shares"),
      body: t("The world’s largest companies as tokens on Base, priced live by Chainlink and bought from the same account."),
      cta: t("Browse US equities"),
      href: "/markets",
    },
    {
      key: "vault",
      eyebrow: t("Self-custody"),
      title: t("Your own vault"),
      body: t("Positions live in a wallet you control. Every balance CAPX shows you is read from the chain, not from our ledger."),
      cta: t("Open portfolio"),
      href: "/portfolio",
    },
  ];

  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = Math.min(products.length - 1, Math.max(0, Math.floor(v * products.length * 0.999)));
    setActive((a) => (a === i ? a : i));
  });

  const jumpTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - chrome;
    const span = el.offsetHeight - stageH;
    window.scrollTo({ top: top + span * ((i + 0.5) / products.length), behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-16 sm:px-8 lg:pt-24">
      <Reveal>
        <div className="eyebrow">{t("What you can own")}</div>
        <h2 className="display mt-4 max-w-4xl text-[clamp(1.8rem,5vw,4.4rem)]">
          <RevealWords text={t("One account.")} />
          <br />
          <span className="contra text-[var(--muted)]">
            <RevealWords text={t("Every market it opens.")} delay={0.1} />
          </span>
        </h2>
      </Reveal>

      <section
        ref={ref}
        aria-label={t("What you can own")}
        className="relative"
        style={{ height: stageH + h * 0.85 * products.length }}
      >
        <div className="sticky flex items-center" style={{ top: chrome, height: stageH }}>
          <div className="grid w-full items-stretch gap-4 lg:grid-cols-[minmax(300px,0.85fr)_1.6fr]" style={{ height: Math.min(stageH - 64, 640) }}>
            {/* The list: every market named, the current one open. */}
            <div className="flex flex-col gap-3">
              {products.map((p, i) => {
                const on = i === active;
                return (
                  <motion.div
                    key={p.key}
                    layout={!reduced}
                    transition={{ duration: 0.6, ease: EASE }}
                    className={`rounded-3xl border hairline ${on ? "flex flex-1 flex-col justify-between p-6 lg:p-7" : "px-6 py-4"} bg-[var(--bg)]`}
                  >
                    <motion.button
                      layout="position"
                      type="button"
                      onClick={() => jumpTo(i)}
                      className="flex w-full items-center justify-between gap-3 text-left"
                      aria-current={on ? "step" : undefined}
                    >
                      <span className={`font-[family-name:var(--font-display)] font-medium tracking-[-0.03em] transition-colors ${on ? "text-2xl lg:text-3xl" : "text-xl text-[var(--muted)] hover:text-[var(--fg)]"}`}>
                        {p.title}
                      </span>
                      <span className="tnum text-[11px] text-[var(--muted)]">0{i + 1}</span>
                    </motion.button>

                    <AnimatePresence initial={false}>
                      {on && (
                        <motion.div
                          key="body"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.2, ease: EASE } }}
                          exit={{ opacity: 0, transition: { duration: 0.15 } }}
                          className="mt-auto pt-6"
                        >
                          <div className="eyebrow">{p.eyebrow}</div>
                          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[var(--muted)]">{p.body}</p>
                          <Link href={p.href}
                            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--fg)] px-5 py-3 text-sm font-medium text-[var(--bg)] transition-transform hover:scale-[1.03]">
                            {p.cta} <span>→</span>
                          </Link>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>

            {/* The panel, rebuilt for each market so it comes to life on arrival. */}
            <div className="relative min-h-0">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={active}
                  initial={reduced ? false : { opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } }}
                  exit={reduced ? undefined : { opacity: 0, y: -30, transition: { duration: 0.35, ease: EASE } }}
                  className="absolute inset-0"
                >
                  {active === 0 && <DsePanel listing={crdb} hist={crdbHist} count={dse.length} />}
                  {active === 1 && <UsPanel markets={markets} tvl={data?.totals.tvl ?? 0} />}
                  {active === 2 && <VaultPanel markets={markets} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces that draw themselves.                                        */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`relative overflow-hidden rounded-3xl border hairline bg-[var(--bg)] p-5 lg:p-6 ${className}`}>{children}</div>;
}

/** A price history drawn as a trail of points, laid down left to right. */
function DotTrail({ data, color, count = 40 }: { data: number[]; color: string; count?: number }) {
  const pts = useMemo(() => {
    if (data.length < 2) return [];
    const n = Math.min(count, data.length);
    const sample = Array.from({ length: n }, (_, i) => data[Math.round((i / (n - 1)) * (data.length - 1))]);
    const lo = Math.min(...sample), hi = Math.max(...sample);
    const span = hi - lo || 1;
    return sample.map((v, i) => ({ x: 8 + (i / (n - 1)) * 584, y: 192 - ((v - lo) / span) * 172 }));
  }, [data, count]);
  return (
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1="0" x2="600" y1={200 * g} y2={200 * g} stroke="var(--border)" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
      ))}
      {pts.map((p, i) => (
        <motion.circle
          key={i}
          cx={p.x} cy={p.y} r={3.2}
          fill={color}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 + i * 0.03, duration: 0.35, ease: EASE }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** Bars that grow in sequence, deepening in tone as they go. */
function GrowBars({ values, color, floor = 0 }: { values: number[]; color: string; floor?: number }) {
  const hi = Math.max(...values, 1);
  // A price series is read against its own low, not against zero.
  const lo = floor > 0 && values.length ? Math.min(...values) * floor : 0;
  return (
    <div className="flex h-full items-end gap-[3px]" aria-hidden>
      {values.map((v, i) => (
        <motion.div
          key={i}
          className="flex-1 origin-bottom rounded-t-[3px]"
          style={{ height: `${Math.max(((v - lo) / (hi - lo || 1)) * 100, 4)}%`, background: color, opacity: 0.18 + (0.82 * (i + 1)) / values.length }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: 0.3 + i * 0.045, duration: 0.6, ease: EASE }}
        />
      ))}
    </div>
  );
}

function Pop({ i, children }: { i: number; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.4, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: 0.3 + i * 0.05, type: "spring", stiffness: 320, damping: 20 }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* One panel per market.                                               */

function DsePanel({ listing, hist, count }: { listing?: ReturnType<typeof useDse>[number]; hist: Candle[]; count: number }) {
  const { t } = useT();
  const prices = hist.map((c) => c.p);
  const first = prices[0];
  const last = listing?.price || prices[prices.length - 1];
  const yearPct = first && last ? ((last - first) / first) * 100 : null;
  // Month-end closes: the year in twelve steps.
  const monthly = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const c of hist) byMonth.set(c.round.slice(0, 7), c.p);
    return [...byMonth.values()].slice(-12);
  }, [hist]);
  const up = (listing?.changePct ?? 0) >= 0;

  return (
    <div className="grid h-full grid-rows-[1.25fr_1fr] gap-4">
      <Card className="flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              {listing && <DseLogo logo={listing.logo} symbol={listing.symbol} size={22} />}
              <span className="eyebrow">{listing?.symbol ?? "CRDB"} · {t("1 year")}</span>
            </div>
            <div className="tnum mt-3 text-3xl font-medium lg:text-4xl">
              {last ? <>TSh <Counter value={last} format={(n) => Math.round(n).toLocaleString("en-TZ")} /></> : "—"}
            </div>
            {listing && (
              <div className={`tnum mt-1 text-[12px] ${up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
                {up ? "▲" : "▼"} {Math.abs(listing.changePct).toFixed(2)}% {t("today")}
              </div>
            )}
          </div>
          <span className="rounded-full border hairline px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--muted)]">DSE</span>
        </div>
        <div className="mt-4 min-h-0 flex-1">
          <DotTrail data={prices} color="var(--color-up)" />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col">
          <div className="eyebrow">{t("1 year")}</div>
          <div className="tnum mt-2 text-2xl font-medium">
            {yearPct === null ? "—" : <Counter value={yearPct} format={(n) => `${n >= 0 ? "+" : ""}${n.toFixed(0)}%`} />}
          </div>
          <div className="mt-3 min-h-0 flex-1"><GrowBars values={monthly} color="var(--color-up)" floor={0.8} /></div>
        </Card>
        <Card className="flex flex-col justify-between">
          <div className="eyebrow">{t("How it settles")}</div>
          <div className="mt-2 divide-y divide-[var(--border)]">
            {[
              ["T+0", t("Settlement")],
              ["1%", t("Fee")],
              [t("None"), t("Minimum lot")],
              [String(count || 1), t("Listed on CAPX")],
            ].map(([v, k], i) => (
              <motion.div key={k}
                initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + i * 0.1, duration: 0.5, ease: EASE }}
                className="flex items-baseline justify-between py-2.5">
                <span className="text-[13px] text-[var(--muted)]">{k}</span>
                <span className="tnum text-lg font-medium">{v}</span>
              </motion.div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function UsPanel({ markets, tvl }: { markets: Market[]; tvl: number }) {
  const { t } = useT();
  const lead = [...markets].sort((a, b) => b.history.length - a.history.length || b.tvl - a.tvl)[0];
  const byValue = [...markets].filter((m) => m.tvl > 0).sort((a, b) => a.tvl - b.tvl);
  const feeds = markets.filter((m) => m.updatedAt > 0).length;

  return (
    <div className="grid h-full grid-rows-[1.25fr_1fr] gap-4">
      <Card className="flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow">{t("Onchain value")}</div>
            <div className="tnum mt-3 text-3xl font-medium lg:text-4xl"><Counter value={tvl} format={compactUsd} /></div>
            {lead && (
              <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                <AssetLogo logo={lead.logo} ticker={lead.ticker} color={lead.color} size={14} />
                {lead.ticker} · {t("onchain rounds")}
              </div>
            )}
          </div>
          <span className="rounded-full border hairline px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px] text-[var(--muted)]">Base</span>
        </div>
        <div className="mt-4 min-h-0 flex-1">
          {lead && <DotTrail data={lead.history.map((c) => c.p)} color="var(--color-accent)" />}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col">
          <div className="eyebrow">{t("Assets")}</div>
          <div className="tnum mt-2 text-2xl font-medium"><Counter value={markets.length} format={(n) => Math.round(n).toString()} /></div>
          {/* The tokens arriving, one at a time. */}
          <div className="mt-3 grid grid-cols-7 gap-2">
            {markets.map((m, i) => (
              <Pop key={m.symbol} i={i}>
                <Link href={`/markets/${m.ticker.toLowerCase()}`} title={m.name} className="block transition-transform hover:scale-110">
                  <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={30} />
                </Link>
              </Pop>
            ))}
          </div>
        </Card>
        <Card className="flex flex-col">
          <div className="flex items-baseline justify-between">
            <div className="eyebrow">{t("Value by asset")}</div>
            <span className="tnum text-[11px] text-[var(--muted)]">{feeds}/{markets.length} {t("live feeds")}</span>
          </div>
          <div className="mt-3 min-h-0 flex-1"><GrowBars values={byValue.map((m) => m.tvl)} color="var(--color-accent)" /></div>
        </Card>
      </div>
    </div>
  );
}

function VaultPanel({ markets }: { markets: Market[] }) {
  const { t } = useT();
  const rows = [...markets].sort((a, b) => b.tvl - a.tvl).slice(0, 5);

  return (
    <div className="grid h-full grid-rows-[1.25fr_1fr] gap-4">
      <Card className="flex flex-col">
        <div className="flex items-center justify-between">
          <div className="eyebrow">{t("Read from the chain")}</div>
          <span className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
            <motion.span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1.6, repeat: Infinity }} />
            {t("live")}
          </span>
        </div>
        <div className="mt-3 flex-1 divide-y divide-[var(--border)]">
          {rows.map((m, i) => (
            <motion.div key={m.symbol}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.09, duration: 0.5, ease: EASE }}
              className="flex items-center gap-3 py-2.5">
              <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={24} />
              <span className="font-medium">{m.ticker}</span>
              <span className="hidden truncate text-[12px] text-[var(--muted)] xl:inline">{m.symbol}</span>
              {/* Eight decimals: the feed's own precision, not a rounded display. */}
              <span className="tnum ml-auto font-[family-name:var(--font-mono)] text-[13px]">{m.price.toFixed(8)}</span>
            </motion.div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col justify-between">
          <div className="eyebrow">{t("Settlement")}</div>
          <div className="tnum text-3xl font-medium">~2s</div>
          {/* One block, filling and closing. */}
          <div className="h-2 overflow-hidden rounded-full surface">
            <motion.div className="h-full origin-left rounded-full bg-[var(--fg)]"
              initial={{ scaleX: 0 }} animate={{ scaleX: [0, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear", repeatDelay: 0.4 }} />
          </div>
        </Card>
        <Card className="flex flex-col justify-between">
          <div className="eyebrow">{t("Who holds the keys")}</div>
          <div className="mt-2 text-2xl font-medium tracking-[-0.03em]">{t("You do.")}</div>
          <p className="text-[13px] leading-snug text-[var(--muted)]">{t("CAPX never takes custody of a self-custody wallet.")}</p>
        </Card>
      </div>
    </div>
  );
}
