"use client";

import Link from "next/link";
import { LiveBars } from "./LiveBars";
import { Arrow } from "./icons/Arrow";
import { motion } from "motion/react";
import { useState } from "react";
import { useDse } from "@/lib/useDse";
import { haptic } from "@/lib/haptics";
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
              View all {data?.totals.assets ?? ""} markets <Arrow />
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

/**
 * Standing orders, said on the landing page.
 *
 * It belongs here rather than in the feature list because it is an answer to
 * the objection most people actually have — not "is this safe" but "I will
 * never remember to do it". Short, and on every screen size, since the phone
 * is where somebody would set one up.
 */
export function AutoInvestBand() {
  const { t } = useT();
  const dse = useDse().filter((d) => d.status === "live" && d.price > 0);
  const [cadence, setCadence] = useState<"daily" | "weekly" | "monthly">("monthly");
  const [amount, setAmount] = useState(50_000);
  const [pick, setPick] = useState(0);

  const share = dse[pick % Math.max(1, dse.length)];
  const perYear = cadence === "daily" ? 250 : cadence === "weekly" ? 52 : 12;

  /*
   * What the plan buys, at today's price.
   *
   * Priced from the live mark rather than a number written into the page:
   * the whole promise is "a little, often, in a real share", and an
   * illustration that cannot move is a brochure. Two hundred and fifty days
   * for daily, because the exchange does not trade at weekends.
   */
  const shares = share ? (amount / share.price) : 0;
  const yearly = amount * perYear;

  const money = (n: number) => `${Math.round(n).toLocaleString()} TZS`;

  return (
    <section className="border-y hairline">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_minmax(360px,460px)] lg:items-center lg:gap-16">
        <div className="max-w-xl">
          <div className="eyebrow">{t("Automatic investing")}</div>
          <h2 className="display mt-3 text-[clamp(1.5rem,4vw,2.6rem)]">
            {t("Invest on payday, every payday.")}
          </h2>
          <p className="mt-3 text-[17px] leading-relaxed text-[var(--muted)]">
            {t("Set an amount and a day, and CAPX buys for you — weekly or monthly, in any listed share. It spends only what is already in your account, and you can pause it whenever you like.")}
          </p>
          <Link href="/join"
            className="mt-6 inline-block rounded-full bg-[var(--fg)] px-6 py-3 text-sm font-medium text-[var(--bg)] transition-transform active:scale-95">
            {t("Open an account")}
          </Link>
        </div>

        {/*
          * The example, with the reader's hands on it.
          *
          * A fixed "50,000 TZS → CRDB" says what the feature is; letting
          * somebody set their own amount and see it become a number of real
          * shares at today's price says what it would do for them, which is
          * the question they actually have.
          */}
        <div className="rounded-3xl border hairline p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="eyebrow">{t("Try it")}</div>
            <div className="flex rounded-full surface p-0.5 text-[11px]">
              {(["daily", "weekly", "monthly"] as const).map((c) => (
                <button key={c} onClick={() => { haptic(); setCadence(c); }}
                  className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                    cadence === c ? "bg-[var(--bg)] shadow-sm" : "text-[var(--muted)]"
                  }`}>
                  {t(c === "daily" ? "Daily" : c === "weekly" ? "Weekly" : "Monthly")}
                </button>
              ))}
            </div>
          </div>

          <div className="tnum mt-4 text-[clamp(1.6rem,5vw,2.2rem)] font-medium leading-none tracking-[-0.04em]">
            {money(amount)}
            <span className="ml-2 text-[13px] font-normal text-[var(--muted)]">
              {t(cadence === "daily" ? "every day" : cadence === "weekly" ? "every week" : "every month")}
            </span>
          </div>

          <input
            type="range" min={1000} max={500_000} step={1000}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            aria-label={t("Amount each time")}
            className="mt-4 w-full accent-[var(--color-accent)]"
          />

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {dse.slice(0, 5).map((d, i) => (
              <button key={d.symbol} onClick={() => { haptic(); setPick(i); }}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  share?.symbol === d.symbol ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]" : "hairline hover:surface"
                }`}>
                {d.symbol}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[var(--border)]">
            <div className="bg-[var(--bg)] px-4 py-3">
              <div className="eyebrow leading-tight">{t("Each time")}</div>
              <div className="tnum mt-1 text-lg font-medium">
                {shares >= 1 ? shares.toFixed(2) : shares.toFixed(4)}
                <span className="ml-1 text-[12px] font-normal text-[var(--muted)]">{share?.symbol ?? "—"}</span>
              </div>
            </div>
            <div className="bg-[var(--bg)] px-4 py-3">
              {/* Not truncated: "Invested in a y…" is a label that has given
                  up. Two short words wrap; one long one gets cut. */}
              <div className="eyebrow leading-tight">{t("In a year")}</div>
              <div className="tnum mt-1 text-lg font-medium">{money(yearly)}</div>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">
            {t("At today's price of")} {share ? money(share.price) : "—"} {t("a share. Fractions are fine — you never have to buy a whole one.")}
          </p>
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
              <LiveBars />
              {t("DSE")} · CRDB · {t("in shillings")}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border hairline px-3.5 py-1.5">
              <LiveBars />
              {t("US stocks")} · {data?.markets.length ?? 13} {t("names")} · {t("in dollars")}
            </span>
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/markets/crdb" className="group inline-flex items-center gap-2 rounded-full bg-[var(--fg)] px-7 py-4 text-sm font-medium text-[var(--bg)] transition-transform hover:scale-[1.03] active:scale-95">
              {t("Buy CRDB")} <Arrow />
            </Link>
            <Link href="/markets" className="group inline-flex items-center gap-2 rounded-full border hairline px-7 py-4 text-sm font-medium transition-colors hover:surface">
              {t("Browse US stocks")} <Arrow />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const DEV_CURL = `curl -H "Authorization: Bearer $KEY" \\
  ".../v1/markets/CRDB/history?days=90"

{ "candles": [ { "t": 1764028800, "open": 420,
    "high": 425, "low": 418, "close": 425,
    "volume": 18400 }, … ],
  "venue": "DSE", "currency": "TZS",
  "source": "dse" }`;

/**
 * The API, on the page people actually land on.
 *
 * It existed only at /partners, which meant the one audience who would have
 * recognised it on sight — somebody building something that needs Dar es
 * Salaam prices — had to already know to go looking. The band leads with the
 * part that costs them nothing, because the first question a developer has is
 * not what it costs but whether the data is any good, and the answer to that
 * is a response body rather than a sentence.
 */
export function DevelopersBand() {
  const { t } = useT();
  return (
    <section className="border-y hairline">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_minmax(340px,440px)] lg:items-center lg:gap-16">
        <div className="max-w-xl">
          <div className="eyebrow">{t("Developers")}</div>
          <h2 className="display mt-3 text-[clamp(1.5rem,4vw,2.6rem)]">
            {t("The whole market, behind one key.")}
          </h2>
          <p className="mt-3 text-[17px] leading-relaxed text-[var(--muted)]">
            {t("Dar es Salaam and US prices, candles with volume, what backs each security and what CAPX holds against what it owes — one REST API, the same data this page is drawn from. Build the shares into your own product, or just read the feed.")}
          </p>
          <p className="mt-3 text-[14px] leading-relaxed text-[var(--muted)]">
            {t("Reading it is free and needs nobody's approval: a name and an email, and the key is in your inbox. Approval is for moving money.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/partners#apply"
              className="group inline-flex items-center gap-2 rounded-full bg-[var(--fg)] px-6 py-3 text-sm font-medium text-[var(--bg)] transition-transform active:scale-95">
              {t("Get a free test key")} <Arrow />
            </Link>
            <Link href="/partners/docs"
              className="inline-flex items-center gap-2 rounded-full border hairline px-6 py-3 text-sm font-medium transition-colors hover:surface">
              {t("API documentation")}
            </Link>
          </div>
        </div>

        {/* A response body rather than a feature list: it answers "is the
            data real" in the only way that is checkable. */}
        <div className="rounded-3xl border hairline p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="eyebrow">{t("Price history")}</div>
            <span className="inline-flex items-center gap-2 rounded-full border hairline px-2.5 py-1 text-[11px]">
              <LiveBars />
              {t("live")}
            </span>
          </div>
          <pre className="mt-4 overflow-x-auto text-[11.5px] leading-relaxed">
{DEV_CURL}
          </pre>
          <p className="mt-4 text-[11px] leading-relaxed text-[var(--muted)]">
            {t("Both boards in one list, each labelled with the currency it trades in. A DSE series is in shillings, one point per session the exchange printed; a US series is in dollars and total-return, so a split leaves no step in the line.")}
          </p>
        </div>
      </div>
    </section>
  );
}
