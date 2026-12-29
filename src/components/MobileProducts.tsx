"use client";

import { Arrow } from "./icons/Arrow";
import Link from "next/link";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useDse } from "@/lib/useDse";
import { useMarkets, type Market } from "@/lib/useMarkets";
import { compactUsd } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AssetLogo } from "./AssetLogo";
import { DseLogo } from "./DseLogo";
import { Odometer } from "./Odometer";
import { RevealWords } from "./Reveal";
import { SwipeDeck } from "./SwipeDeck";
import { DotTrail, Pop, useHistory } from "./ProductsReveal";

/**
 * What you can own, for a phone: one card per market, swiped across.
 *
 * The same three markets as the pinned reveal on wider screens, each card
 * with the one picture that says the most about it: CRDB's year as a trail of
 * points, the US tokens arriving one by one, a vault's balances read live.
 * A card's picture plays when the card comes to the front.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

export function MobileProducts() {
  const { t } = useT();
  const { data } = useMarkets();
  const markets = useMemo(() => data?.markets ?? [], [data]);
  const tvl = data?.totals.tvl ?? 0;
  const dse = useDse().filter((d) => d.status === "live");
  const crdb = dse.find((d) => d.symbol === "CRDB") ?? dse[0];
  const hist = useHistory(crdb?.symbol ?? "CRDB");

  const cards = [
    {
      eyebrow: t("First market · Dar es Salaam Stock Exchange"),
      title: t("Tanzanian shares"),
      body: t("Listed Tanzanian companies, traded 24/7 in shillings and settled the same day. One token is one share, held in custody."),
      cta: t("Buy CRDB in shillings"), href: "/markets/crdb",
    },
    {
      eyebrow: t("Global reach"),
      title: t("US shares"),
      body: t("The world’s largest companies as tokens on Base, priced live by Chainlink and bought from the same account."),
      cta: t("Browse US equities"), href: "/markets",
    },
    {
      eyebrow: t("Self-custody"),
      title: t("Your own vault"),
      body: t("Positions live in a wallet you control. Every balance CAPX shows you is read from the chain, not from our ledger."),
      cta: t("Open portfolio"), href: "/portfolio",
    },
  ];

  const prices = hist.map((c) => c.p);
  const last = crdb?.price || prices[prices.length - 1];
  const yearPct = prices[0] && last ? ((last - prices[0]) / prices[0]) * 100 : null;

  const picture = (i: number, on: boolean) => {
    if (!on) return <div className="h-full" />;
    if (i === 0) return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[12px] text-[var(--muted)]">
            {crdb && <DseLogo logo={crdb.logo} symbol={crdb.symbol} size={18} />}
            {crdb?.symbol ?? "CRDB"} · {t("1 year")}
          </span>
          {yearPct !== null && <span className="tnum text-[12px] text-[var(--color-up)]">{yearPct >= 0 ? "+" : ""}{yearPct.toFixed(0)}%</span>}
        </div>
        <div className="mt-1 text-2xl font-medium">
          {last ? <Odometer value={`TSh ${Math.round(last).toLocaleString("en-TZ")}`} stagger={0.05} duration={1.2} live /> : "—"}
        </div>
        <div className="mt-2 min-h-0 flex-1"><DotTrail data={prices} color="var(--color-up)" count={28} /></div>
      </div>
    );
    if (i === 1) return (
      <div className="flex h-full flex-col">
        <span className="text-[12px] text-[var(--muted)]">{t("Onchain value")}</span>
        <div className="mt-1 text-2xl font-medium">{tvl > 0 ? <Odometer value={compactUsd(tvl)} stagger={0.06} duration={1.2} live /> : "—"}</div>
        <div className="mt-auto grid grid-cols-7 gap-1.5">
          {markets.slice(0, 14).map((m, k) => (
            <Pop key={m.symbol} i={k}><AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={28} /></Pop>
          ))}
        </div>
      </div>
    );
    return <VaultRows markets={markets} />;
  };

  return (
    <section className="px-5 py-14">
      <div className="text-[13px] text-[var(--muted)]">{t("What you can own")}</div>
      <h2 className="display mt-3 text-[clamp(1.9rem,8.5vw,2.6rem)] leading-[1.02]">
        <RevealWords text={t("One account.")} />
        <br />
        <span className="contra text-[var(--muted)]"><RevealWords text={t("Every market it opens.")} delay={0.1} /></span>
      </h2>

      <div className="mt-8">
        <SwipeDeck count={cards.length} label={t("What you can own")} render={(i, on) => {
          const c = cards[i];
          return (
            <div className="flex h-full flex-col rounded-3xl border hairline bg-[var(--bg)] p-5">
              <div className="h-[168px] rounded-2xl surface p-4">{picture(i, on)}</div>
              <div className="mt-5 text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">{c.eyebrow}</div>
              <h3 className="mt-2 font-[family-name:var(--font-display)] text-[22px] font-medium tracking-[-0.03em]">{c.title}</h3>
              <p className="mt-2 flex-1 text-[14px] leading-relaxed text-[var(--muted)]">{c.body}</p>
              <Link href={c.href} className="mt-5 inline-flex w-fit items-center gap-2 rounded-lg bg-[var(--fg)] px-4 py-2.5 text-[13px] font-medium text-[var(--bg)]">
                {c.cta} <Arrow />
              </Link>
            </div>
          );
        }} />
      </div>
    </section>
  );
}

function VaultRows({ markets }: { markets: Market[] }) {
  const { t } = useT();
  const rows = [...markets].sort((a, b) => b.tvl - a.tvl).slice(0, 4);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between text-[12px] text-[var(--muted)]">
        {t("Read from the chain")}
        <span className="flex items-center gap-1.5">
          <motion.span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1.6, repeat: Infinity }} />
          {t("live")}
        </span>
      </div>
      <div className="mt-1 flex-1 divide-y divide-[var(--border)]">
        {rows.map((m, i) => (
          <motion.div key={m.symbol} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.08, duration: 0.45, ease: EASE }}
            className="flex items-center gap-2 py-[7px]">
            <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={18} />
            <span className="text-[13px] font-medium">{m.ticker}</span>
            <span className="tnum ml-auto text-[12px]">{m.price.toFixed(8)}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
