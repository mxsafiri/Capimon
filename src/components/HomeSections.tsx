"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useDse } from "@/lib/useDse";
import { useMarkets } from "@/lib/useMarkets";
import { Reveal, RevealWords } from "./Reveal";
import { Odometer } from "./Odometer";
import { useStage } from "@/lib/useStage";
import { Marquee } from "./Marquee";
import { MarketTable } from "./MarketTable";
import { Sparkline } from "./Sparkline";
import { compactUsd } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { TAGLINE } from "./Logo";

/* ------------------------------------------------------------------ */

/**
 * Infrastructure CAPX reads from. Each line names the actual dependency, so
 * the strip reads as an architecture note rather than a wall of logos.
 */
const STACK = [
  { name: "DSE", role: "Listed market" },
  { name: "nTZS", role: "Shilling settlement" },
  { name: "Base", role: "Settlement chain" },
  { name: "B20", role: "Token standard" },
  { name: "Chainlink", role: "Price feeds" },
  { name: "Coinbase", role: "Asset issuer" },
  { name: "USDC", role: "Settlement currency" },
  { name: "Uniswap v3", role: "Secondary venue" },
  { name: "OP Stack", role: "Rollup framework" },
];

export function StackStrip() {
  const { t } = useT();
  return (
    <section className="border-y hairline py-7">
      <div className="mx-auto mb-5 max-w-[1400px] px-5 sm:px-8">
        <span className="eyebrow">Built on the world&rsquo;s most trusted infrastructure</span>
      </div>
      <Marquee
        duration={48}
        items={STACK.map((p) => (
          <span key={p.name} className="flex items-baseline gap-2.5">
            <span className="font-[family-name:var(--font-display)] text-xl font-medium tracking-[-0.03em] sm:text-2xl">
              {p.name}
            </span>
            <span className="text-[11px] text-[var(--muted)]">{t(p.role)}</span>
          </span>
        ))}
      />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */

export function LiveBoard() {
  const { t } = useT();
  const { data } = useMarkets();
  return (
    <section className="border-y hairline">
      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 sm:py-20 lg:py-28">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="eyebrow">{t("Live board")}</div>
              <h2 className="display mt-3 text-[clamp(1.65rem,4.6vw,3.6rem)]">{t("Everything, marked to the chain.")}</h2>
            </div>
            <Link href="/markets" className="rounded-full border hairline px-5 py-2.5 text-sm transition-colors hover:surface">
              View all {data?.totals.assets ?? ""} markets →
            </Link>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="mt-10">
          <MarketTable limit={6} showSearch={false} />
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

/**
 * The figures, each rolling into place as it is reached.
 *
 * The claim holds still on the left while the numbers pass on the right, one
 * to a row, and every digit turns like a counter wheel when its row arrives.
 * All of them come from the same live snapshot as the rest of the page.
 */
export function StatsBand() {
  const { t } = useT();
  const { data } = useMarkets();
  const dse = useDse().filter((d) => d.status === "live");
  const { chrome } = useStage();

  const markets = data?.markets ?? [];
  const rounds = markets.reduce((s, m) => s + m.history.length, 0);
  const rows: { value: string; label: string; sub: string }[] = [
    { value: String(markets.length + dse.length), label: t("Assets on CAPX"), sub: t("DSE listings and US shares") },
    { value: compactUsd(data?.totals.tvl ?? 0), label: t("Onchain value"), sub: t("supply × live mark") },
    { value: rounds.toLocaleString("en-US"), label: t("Oracle rounds read"), sub: t("this snapshot") },
    { value: "~2s", label: t("Settlement"), sub: t("block time on Base") },
  ];

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-14 sm:px-8 sm:py-24 lg:py-32">
      <div className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
        <div>
          <div className="md:sticky" style={{ top: chrome + 48 }}>
            <Reveal>
              <h2 className="display max-w-xl text-[clamp(1.65rem,3.6vw,3.4rem)]">
                <RevealWords text={t("CAPX is building the rails")} />{" "}
                <span className="contra text-[var(--muted)]">
                  <RevealWords text={t("for Africa’s capital markets.")} delay={0.12} />
                </span>
              </h2>
            </Reveal>
          </div>
        </div>

        <div>
          {rows.map((r) => (
            <motion.div key={r.label}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="flex items-end justify-between gap-6 border-b hairline py-10 md:py-14 lg:py-16">
                <Odometer
                  value={r.value}
                  className="font-[family-name:var(--font-display)] text-[clamp(3.2rem,8vw,7.5rem)] font-medium tracking-[-0.05em]"
                />
                <div className="pb-2 text-right">
                  <div className="text-[15px] leading-tight">{r.label}</div>
                  <div className="mt-1 text-[12px] text-[var(--muted)]">{r.sub}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function ClosingCTA() {
  const { t } = useT();
  const { data } = useMarkets();
  const spark = data?.markets.find((m) => m.history.length > 4);

  return (
    <section className="relative overflow-hidden border-t hairline">
      <div className="absolute inset-0 -z-10 opacity-[0.07]">
        {spark && (
          <div className="absolute inset-x-0 bottom-0">
            <Sparkline data={spark.history} color="var(--color-accent)" width={1400} height={280} strokeWidth={2} />
          </div>
        )}
      </div>
      <div className="mx-auto max-w-[1400px] px-5 py-16 text-center sm:px-8 sm:py-28 lg:py-40">
        <Reveal>
          <div className="eyebrow">{TAGLINE}</div>
          <h2 className="display mx-auto mt-5 max-w-4xl text-[clamp(1.95rem,6.5vw,5.5rem)]">
            <RevealWords text={t("Your shillings,")} />{" "}
            <span className="contra">
              <RevealWords text={t("from the DSE to Wall Street.")} delay={0.12} />
            </span>
          </h2>
          <p className="mx-auto mt-7 max-w-xl text-lg text-[var(--muted)]">
            {t("One account, funded from mobile money or your bank. Own CRDB on the Dar es Salaam Stock Exchange the same day, and US names like NVIDIA and Apple alongside it.")}
          </p>
          {/* The two markets as facts, not adjectives: what is live on each. */}
          <div className="mt-7 flex flex-wrap justify-center gap-2 text-[12px]">
            <span className="inline-flex items-center gap-2 rounded-full border hairline px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
              {t("DSE")} · CRDB · {t("in shillings")}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border hairline px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
              {t("US stocks")} · {data?.markets.length ?? 13} {t("names")} · {t("in dollars")}
            </span>
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/markets/crdb" className="rounded-full bg-[var(--fg)] px-7 py-4 text-sm font-medium text-[var(--bg)] transition-transform hover:scale-[1.03] active:scale-95">
              {t("Buy CRDB")} →
            </Link>
            <Link href="/markets" className="rounded-full border hairline px-7 py-4 text-sm font-medium transition-colors hover:surface">
              {t("Browse US stocks")} →
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
