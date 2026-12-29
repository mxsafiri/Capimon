"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useMarkets } from "@/lib/useMarkets";
import { useDse } from "@/lib/useDse";
import { AssetLogo } from "./AssetLogo";
import { DseLogo } from "./DseLogo";
import { Odometer } from "./Odometer";
import { Sparkline } from "./Sparkline";

/**
 * One live price at a time, in the bar itself.
 *
 * The strip above scrolls away with the top of the page; this stays. It turns
 * through every asset in turn, and the figure is one set of counter wheels
 * that roll from one price to the next — the motion is the market's, not
 * decoration. Hovering holds the current asset; clicking opens it.
 */

type Spot = {
  key: string; ticker: string; href: string; price: string; change: number;
  logo: React.ReactNode; trail: number[];
};

const EVERY_MS = 3200;

export function LiveSpotlight() {
  const { data } = useMarkets();
  const dse = useDse();
  const reduced = useReducedMotion() ?? false;
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);

  const spots: Spot[] = useMemo(() => [
    ...dse.filter((d) => d.status === "live" && d.price > 0).map((d) => ({
      key: `dse-${d.symbol}`, ticker: d.symbol, href: `/markets/${d.symbol.toLowerCase()}`,
      price: `TSh ${Math.round(d.price).toLocaleString("en-TZ")}`, change: d.changePct,
      logo: <DseLogo logo={d.logo} symbol={d.symbol} size={18} />, trail: [],
    })),
    ...[...(data?.markets ?? [])].sort((a, b) => b.tvl - a.tvl).map((m) => ({
      key: m.symbol, ticker: m.ticker, href: `/markets/${m.ticker.toLowerCase()}`,
      price: `$${m.price.toFixed(2)}`, change: m.change,
      logo: <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={18} />,
      trail: m.history.slice(-30).map((c) => c.p),
    })),
  ], [dse, data]);

  useEffect(() => {
    if (held || reduced || spots.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % spots.length), EVERY_MS);
    return () => clearInterval(id);
  }, [held, reduced, spots.length]);

  const s = spots[i % Math.max(spots.length, 1)];
  if (!s) return <div className="h-9 w-[230px] animate-pulse rounded-full surface" />;
  const up = s.change >= 0;

  return (
    <Link
      href={s.href}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      aria-label={`${s.ticker} ${s.price}, ${up ? "up" : "down"} ${Math.abs(s.change).toFixed(2)}%`}
      className="flex h-9 w-[250px] items-center gap-2 overflow-hidden rounded-full border hairline px-2.5 text-[13px] transition-colors hover:surface"
    >
      <span className="relative h-[18px] w-[18px] shrink-0">
        <AnimatePresence initial={false}>
          <motion.span key={s.key} className="absolute inset-0"
            initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.3 }}>
            {s.logo}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="relative h-[1.2em] w-[3.9em] shrink-0 overflow-hidden font-semibold tracking-tight">
        <AnimatePresence initial={false}>
          <motion.span key={s.key} className="absolute inset-0"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            {s.ticker}
          </motion.span>
        </AnimatePresence>
      </span>
      <Odometer live value={s.price} stagger={0.03} className="tnum shrink-0 text-[13px]" />
      <span className="ml-auto flex shrink-0 items-center gap-1.5">
        {s.trail.length > 4 && (
          <Sparkline data={s.trail.map((p, n) => ({ t: n, p, round: "" }))} color={up ? "var(--color-up)" : "var(--color-down)"} width={30} height={12} fill={false} />
        )}
        <span className={`tnum text-[11px] ${up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
          {up ? "▲" : "▼"}{Math.abs(s.change).toFixed(1)}%
        </span>
      </span>
    </Link>
  );
}
