"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useState } from "react";
import { useMarkets } from "@/lib/useMarkets";
import { useCrdb } from "@/lib/useCrdb";
import { useT } from "@/lib/i18n";
import { compactUsd } from "@/lib/format";
import { QuickBuy, type Quote } from "./QuickBuy";
import { Odometer } from "./Odometer";
import { AssetLogo } from "./AssetLogo";
import { DseLogo } from "./DseLogo";
import { Sparkline } from "./Sparkline";
import { RAILS } from "@/lib/rails";

/**
 * Try it: the first thing after the welcome is the product itself.
 *
 * There used to be a second headline here, which repeated the opening scene's
 * job. Now the headline is the ticket's own answer, set large: what you pay
 * and what it buys, on rolling counters that follow every change to the
 * ticket beside it. The ticket sits in a dark card, and live figures run
 * along the bottom.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

export function Hero() {
  const { t } = useT();
  const reduced = useReducedMotion() ?? false;
  const { data } = useMarkets();
  const crdbQ = useCrdb();
  const tvl = data?.totals.tvl ?? 0;
  const movers = [...(data?.markets ?? [])].sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 2);

  // The ticket opens on TSh 100,000 of CRDB; this is what shows until it reports.
  const [q, setQ] = useState<Quote | null>(null);
  const onQuote = useCallback((next: Quote) => setQ(next), []);

  const rise = (delay: number) => ({
    initial: reduced ? false : { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-10% 0px" },
    transition: { duration: 0.9, delay, ease: EASE },
  }) as const;

  return (
    <section aria-labelledby="try-it" className="relative">
      <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-8 sm:py-24 lg:py-32">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_minmax(340px,400px)] lg:grid-cols-[1.1fr_minmax(380px,430px)] lg:gap-16">
          <div>
            <motion.div {...rise(0)} className="text-[13px] text-[var(--muted)]">
              {t("Try it")}
            </motion.div>

            {/* The sentence the ticket is saying, as it says it. */}
            <motion.h2 id="try-it" {...rise(0.05)} className="display mt-5 text-[clamp(2.1rem,6vw,5.6rem)] leading-[0.98]">
              <span className="block tabular-nums">
                <Odometer value={q?.pay ?? "TSh 100,000"} stagger={0.05} duration={1.4} />
              </span>
              <span className="contra block text-[var(--muted)]">{t("buys you")}</span>
              <span className="flex items-center gap-[0.2em] tabular-nums">
                <span className="inline-grid h-[0.78em] w-[0.78em] shrink-0 place-items-center overflow-hidden rounded-full [&>*]:!h-full [&>*]:!w-full">
                  {q && !q.dse
                    ? <AssetLogo logo={q.logo} ticker={q.ticker} color={q.color ?? "#888"} size={64} />
                    : <DseLogo logo={q?.logo ?? "/crdb.jpg"} symbol={q?.symbol ?? "CRDB"} size={64} />}
                </span>
                <Odometer value={q?.units ?? "35.1064"} stagger={0.04} duration={1.4} />
                <span className="text-[0.42em] font-medium tracking-normal text-[var(--muted)]">{q?.symbol ?? "CRDB"}</span>
              </span>
            </motion.h2>

            <motion.p {...rise(0.15)} className="mt-7 max-w-md text-[15px] leading-relaxed text-[var(--muted)] sm:text-lg">
              {t("Live today on the Dar es Salaam Stock Exchange and US markets, from one account. Built so every African exchange can follow.")}
            </motion.p>

            {/* Where it runs, and where the rails are built to reach. */}
            <motion.div {...rise(0.18)} className="mt-6 max-w-xl">
              <div className="flex flex-wrap gap-1.5">
                {RAILS.map((m, i) => (
                  <motion.span key={m.code} title={`${m.name} · ${m.city}`}
                    initial={reduced ? false : { opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: 0.3 + i * 0.06, ease: EASE }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] ${
                      m.live ? "bg-[var(--fg)] font-medium text-[var(--bg)]" : "text-[var(--muted)] ring-1 ring-inset ring-[var(--border)]"}`}>
                    {m.live && <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />}
                    {m.code}
                    <span className={m.live ? "opacity-60" : "opacity-70"}>{m.city}</span>
                  </motion.span>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-4 text-[11px] text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />{t("Live on CAPX")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full ring-1 ring-[var(--muted)]" />{t("Where the rails go next")}</span>
              </div>
            </motion.div>

            <motion.div {...rise(0.22)} className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/markets"
                className="group inline-flex items-center gap-2 rounded-lg bg-[var(--fg)] px-5 py-3 text-sm font-medium text-[var(--bg)] transition-opacity hover:opacity-85">
                {t("Explore markets")}
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/how-it-works" className="rounded-lg px-5 py-3 text-sm font-medium ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface)]">
                {t("How it works")}
              </Link>
            </motion.div>
          </div>

          {/* The ticket, in the dark card the rest of the page uses. */}
          <motion.div {...rise(0.12)} className="scope-ink relative rounded-[28px] bg-[#0b0c0b] p-2 text-[var(--fg)] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.45)]">
            <div className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/10" />
            <QuickBuy onQuote={onQuote} className="!border-0 !bg-transparent !shadow-none" />
          </motion.div>
        </div>

        {/* Live figures, read from the chain and the exchange. */}
        <motion.div {...rise(0.1)} className="mt-14 grid grid-cols-2 border-t hairline lg:mt-20 lg:grid-cols-4">
          <Link href="/markets/crdb" className="group border-b hairline py-5 pr-4 lg:border-b-0 lg:border-r lg:px-6 lg:first:pl-0">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
              <Image src="/crdb.jpg" alt="" width={14} height={14} className="h-3.5 w-3.5 rounded-full object-cover" />
              CRDB · {t("Dar es Salaam")}
            </div>
            <div className="tnum mt-2 text-2xl font-medium">
              {crdbQ ? `TSh ${crdbQ.price.toLocaleString("en-TZ", { maximumFractionDigits: 0 })}` : "CRDB"}
            </div>
            <div className={`tnum mt-1 text-[12px] ${!crdbQ ? "text-[var(--muted)]" : crdbQ.changePct >= 0 ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
              {crdbQ ? `${crdbQ.changePct >= 0 ? "▲" : "▼"} ${Math.abs(crdbQ.changePct).toFixed(2)}% · ` : ""}
              <span className="text-[var(--muted)]">{t("buy in shillings")}</span>{" "}
              <span className="inline-block text-[var(--muted)] transition-transform group-hover:translate-x-0.5">→</span>
            </div>
          </Link>
          <div className="border-b hairline py-5 pl-4 lg:border-b-0 lg:border-r lg:px-6">
            <div className="text-[12px] text-[var(--muted)]">{t("Onchain value")}</div>
            <div className="tnum mt-2 text-2xl font-medium">
              {tvl > 0 ? <Odometer value={compactUsd(tvl)} stagger={0.06} /> : "—"}
            </div>
            <div className="mt-1 text-[12px] text-[var(--muted)]">supply × live mark</div>
          </div>
          {movers.map((m, i) => (
            <Link key={m.symbol} href={`/markets/${m.ticker.toLowerCase()}`}
              className={`group py-5 ${i === 0 ? "pr-4 lg:border-r lg:px-6" : "pl-4 lg:px-6"} hairline`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-[var(--muted)]">
                  <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={14} />
                  {m.ticker}
                </div>
                <Sparkline data={m.history.slice(-24)} color={m.change >= 0 ? "var(--color-up)" : "var(--color-down)"} width={44} height={18} fill={false} />
              </div>
              <div className="tnum mt-2 text-2xl font-medium">${m.price.toFixed(2)}</div>
              <div className={`tnum mt-1 text-[12px] ${m.change >= 0 ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
                {m.change >= 0 ? "▲" : "▼"} {Math.abs(m.change).toFixed(2)}% · {m.changeWindowHours}h
              </div>
            </Link>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
