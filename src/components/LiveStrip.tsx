"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useMarkets } from "@/lib/useMarkets";
import { useDse } from "@/lib/useDse";
import { marketSession } from "@/lib/format";
import { AssetLogo } from "./AssetLogo";
import { Sparkline } from "./Sparkline";
import { NtzsIcon } from "./icons/Ntzs";

/**
 * The live strip above the navigation: two boards, one slot.
 *
 * The Dar es Salaam board and the US feeds follow different conventions —
 * shillings on a daily print, dollars on a feed that moves through the
 * session — so they never share a marquee, where each would pass for the
 * other. Instead they take turns, each under its own label, and the reader
 * can pin either one with the switch. Choosing a board stops the rotation.
 */

type Quote = {
  symbol: string; name: string; price: number; changePct: number; tradeDate: string;
};
type Board = { ok: boolean; ageDays: number | null; live: boolean; quotes: Quote[] };

const tzs = new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 0 });
const ROTATE_MS = 14_000;

/**
 * Enough copies to run past the strip's width, doubled for a seamless loop.
 * A board with one listing would otherwise cross the screen and leave it bare.
 */
function fill<T>(rows: T[]): T[] {
  if (!rows.length) return [];
  const times = Math.max(1, Math.ceil(10 / rows.length));
  const run = Array.from({ length: times }, () => rows).flat();
  return [...run, ...run];
}

function useDseBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/dse/board")
        .then((r) => r.json())
        .then((d: Board) => { if (alive) setBoard(d); })
        .catch(() => {});
    load();
    // The DSE prints once a day; polling harder would add load for no news.
    const id = setInterval(load, 5 * 60_000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return board;
}

export function LiveStrip({ tone }: { tone: "glass" | "page" }) {
  const { data, ticks } = useMarkets();
  const board = useDseBoard();
  const [session, setSession] = useState(() => marketSession());
  const [which, setWhich] = useState<"dse" | "us">("dse");
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setSession(marketSession()), 30_000);
    return () => clearInterval(id);
  }, []);

  /*
   * The full exchange board when it is available; otherwise the listings CAPX
   * tokenises, which carry their own exchange price. Either way the DSE keeps
   * its own board rather than disappearing.
   */
  const listed = useDse().filter((d) => d.status === "live" && d.price > 0);
  const dseRows: Quote[] = board?.quotes?.length
    ? board.quotes
    : listed.map((d) => ({ symbol: d.symbol, name: d.name, price: d.price, changePct: d.changePct, tradeDate: d.tradeDate ?? "" }));
  const usRows = data?.markets ?? [];
  const hasDse = dseRows.length > 0;

  useEffect(() => {
    if (pinned || !hasDse) return;
    const id = setInterval(() => setWhich((w) => (w === "dse" ? "us" : "dse")), ROTATE_MS);
    return () => clearInterval(id);
  }, [pinned, hasDse]);

  const show = hasDse ? which : "us";
  const age = board?.ageDays;
  const dseLabel =
    board?.live ? "live"
    : age === null || age === undefined ? "close"
    : age === 0 ? "today" : age === 1 ? "yesterday" : `${age}d ago`;

  const pick = (w: "dse" | "us") => { setWhich(w); setPinned(true); };
  const fade = tone === "glass" ? "from-transparent" : "from-[var(--bg)]";

  return (
    <div className={`text-xs ${tone === "glass" ? "bg-black/30 backdrop-blur-md" : "border-b hairline bg-[var(--bg)]"}`}>
      <div className="flex h-9 items-center">
        {/* The switch: which board, and how current it is. */}
        <div className="flex shrink-0 items-center gap-1 pl-2 pr-2 sm:pl-4" role="tablist" aria-label="Price board">
          {hasDse && (
            <BoardTab on={show === "dse"} onClick={() => pick("dse")}>
              <NtzsIcon className="h-3 w-3" />
              <span className="font-semibold">DSE</span>
              <span className="hidden text-[var(--muted)] sm:inline">TSh · {dseLabel}</span>
            </BoardTab>
          )}
          <BoardTab on={show === "us"} onClick={() => pick("us")}>
            <span className={`live-dot inline-block h-1.5 w-1.5 rounded-full ${session.open ? "bg-[var(--color-up)]" : "bg-[var(--color-muted)]"}`} />
            <span className="font-semibold">US</span>
            <span className="hidden text-[var(--muted)] sm:inline">USD · {session.open ? "live" : "held"}</span>
          </BoardTab>
        </div>

        <div className="marquee relative h-full flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={show}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 flex items-center"
            >
              {show === "dse" ? (
                <div className="marquee-track flex w-max gap-7" style={{ "--marquee-duration": "70s" } as React.CSSProperties}>
                  {fill(dseRows).map((q, i) => {
                    const up = q.changePct >= 0;
                    return (
                      <span key={`${q.symbol}-${i}`} title={`${q.name}: ${tzs.format(q.price)} TZS on ${q.tradeDate}`}
                        className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="font-semibold tracking-tight">{q.symbol}</span>
                        <span className="tnum">{tzs.format(q.price)}</span>
                        <span className={`tnum text-[11px] ${up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
                          {up ? "▲" : "▼"} {Math.abs(q.changePct).toFixed(2)}%
                        </span>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="marquee-track flex w-max gap-7" style={{ "--marquee-duration": "60s" } as React.CSSProperties}>
                  {fill(usRows).map((m, i) => {
                    const up = m.change >= 0;
                    const dir = ticks[m.symbol];
                    return (
                      <Link key={`${m.symbol}-${i}`} href={`/markets/${m.ticker.toLowerCase()}`}
                        className={`flex items-center gap-1.5 whitespace-nowrap rounded px-1 transition-opacity hover:opacity-70 ${
                          dir === "up" ? "flash-up" : dir === "down" ? "flash-down" : ""}`}>
                        <AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={14} />
                        <span className="font-semibold tracking-tight">{m.ticker}</span>
                        <span className="tnum">${m.price.toFixed(2)}</span>
                        {/* The session so far, drawn: price action, not just a number. */}
                        <Sparkline data={m.history.slice(-24)} color={up ? "var(--color-up)" : "var(--color-down)"} width={36} height={12} fill={false} />
                        <span className={`tnum text-[11px] ${up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
                          {up ? "▲" : "▼"} {Math.abs(m.change).toFixed(2)}%
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r ${fade} to-transparent`} />
          <div className={`pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l ${fade} to-transparent`} />
        </div>
      </div>
    </div>
  );
}

function BoardTab({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected={on} onClick={onClick}
      className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors ${on ? "" : "opacity-55 hover:opacity-90"}`}>
      {on && <motion.span layoutId="board-tab" className="absolute inset-0 rounded-full surface" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
      <span className="relative flex items-center gap-1.5">{children}</span>
    </button>
  );
}
