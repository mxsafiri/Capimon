"use client";

import { Arrow } from "./icons/Arrow";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { isDeskPath } from "@/lib/desks";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "motion/react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { useCapimonAccount } from "@/lib/useCapimonAccount";
import { useMarkets } from "@/lib/useMarkets";
import { useDse } from "@/lib/useDse";
import { Logo, Wordmark } from "./Logo";
import { WalletButton } from "./WalletButton";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";
import { LangToggle } from "./LangToggle";
import { LiveStrip } from "./LiveStrip";
import { LiveSpotlight } from "./LiveSpotlight";
import { AssetLogo } from "./AssetLogo";
import { DseLogo } from "./DseLogo";
import { useBodyLock } from "@/lib/useBodyLock";
import { useT } from "@/lib/i18n";

/**
 * The site's top: a live strip, then the bar.
 *
 * At the top of a page the bar runs the full width with nothing behind it —
 * on the home page it sits on the opening film, in white. Once the page moves
 * the strip folds away and the bar draws in to a floating black capsule that
 * stays with the reader. Markets and Learn open menus that hang from the bar
 * itself, in the same black.
 *
 * The header is fixed and overlays the page: the home page's film runs under
 * it, and every other page reserves its height (see SiteMain).
 */

type Item = { href: string; label: string; hideWhenSignedIn?: boolean; menu?: "markets" | "learn" };

const LINKS: Item[] = [
  { href: "/markets", label: "Markets", menu: "markets" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/how-it-works", label: "Learn", menu: "learn" },
  /*
   * Only worth showing to someone who has not got one.
   * Left in place for a signed-in customer it invites them to open a second
   * account, which is the one thing they cannot usefully do.
   */
  { href: "/join", label: "Open account", hideWhenSignedIn: true },
];

const EASE = [0.16, 1, 0.3, 1] as const;

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  const { isConnected } = useAccount();
  const { account } = useCapimonAccount();
  const { t } = useT();
  const signedIn = !!account || isConnected;
  const links = LINKS.filter((l) => !(l.hideWhenSignedIn && signedIn));
  /*
   * The operations desks are not the website.
   *
   * Markets, Portfolio and Open account are for customers; on a desk they are
   * a row of links to somewhere else above work that has its own navigation,
   * and they make an internal tool look like a marketing page. The desks keep
   * the wordmark and lose the rest.
   */
  const isDesk = isDeskPath(path);
  const navLinks = isDesk ? [] : links;
  // The menu belongs to the route it was opened on, so navigating closes it.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menu = menuAt === path;
  const [drop, setDrop] = useState<{ at: string; which: "markets" | "learn" } | null>(null);
  const open = drop && drop.at === path ? drop.which : null;
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  useBodyLock(menu);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    // Probe on the next frame — a restored scroll position still resolves before paint.
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrop(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const home = path === "/";
  // White on the film only while the film is what is behind the bar.
  const glass = home && !scrolled && !open;
  const pill = scrolled || !!open;

  const show = (which: "markets" | "learn") => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setDrop({ at: path, which });
  };
  const hide = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setDrop(null), 140);
  };

  return (
    <header className="pointer-events-none">
      {/* The strip folds away once the page moves; the bar keeps the price. */}
      <div
        className={`pointer-events-auto overflow-hidden transition-[height,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled ? "h-0 opacity-0" : "h-9 opacity-100"} ${glass ? "scope-glass" : ""}`}
      >
        {/* Not on a desk: the DSE portal must never quote a US price. */}
        {!isDesk && <LiveStrip tone={glass ? "glass" : "page"} />}
      </div>

      <div className={`px-2 transition-[padding] duration-500 sm:px-3 ${pill ? "pt-2 sm:pt-3" : "pt-0"}`}>
        <div
          onMouseLeave={hide}
          className={`pointer-events-auto relative mx-auto transition-[max-width,background-color,border-radius,box-shadow] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            pill
              ? "scope-ink max-w-[1120px] rounded-2xl bg-black shadow-[0_12px_40px_-12px_rgba(0,0,0,0.45)] ring-1 ring-white/10"
              : `max-w-[1400px] rounded-none ${glass ? "scope-glass bg-transparent" : "bg-[var(--bg)]"}`
          }`}
        >
          <nav className={`flex h-[52px] items-center justify-between gap-3 sm:h-[60px] ${pill ? "px-3 sm:px-4" : "px-3 sm:px-6"}`}>
            <Link href="/" className="group flex shrink-0 items-center gap-2.5" onMouseEnter={hide}>
              <Logo className="h-7 w-7 transition-transform duration-500 group-hover:translate-x-0.5" />
              <Wordmark tagline />
            </Link>

            <div className="hidden items-center gap-0.5 md:flex">
              {navLinks.map((l) => {
                const active = path === l.href || path.startsWith(l.href + "/") || (l.menu === "learn" && path === "/proof");
                const isOpen = l.menu && open === l.menu;
                return (
                  <div key={l.href} onMouseEnter={() => (l.menu ? show(l.menu) : hide())}>
                    <Link
                      href={l.href}
                      aria-haspopup={l.menu ? "true" : undefined}
                      aria-expanded={l.menu ? !!isOpen : undefined}
                      onFocus={() => (l.menu ? show(l.menu) : hide())}
                      className={`flex items-center gap-1 rounded-lg px-3.5 py-2 text-sm transition-colors hover:text-[var(--fg)] ${
                        isOpen ? "surface text-[var(--fg)]" : active ? "text-[var(--fg)]" : "text-[var(--muted)]"}`}
                    >
                      {t(l.label)}
                      {l.menu && (
                        <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                          <path d="M3 4.5l3 3 3-3" />
                        </svg>
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>

            {/*
              * Positioned, because the notification panel hangs off this cluster
              * rather than off the bell, so it lines up with the bar's right edge.
              */}
            <div className="relative flex items-center gap-2" onMouseEnter={hide}>
              {!isDesk && <div className="hidden xl:block"><LiveSpotlight /></div>}
              {!isDesk && <LangToggle />}
              <ThemeToggle />
              {/* Renders nothing when signed out, so it never crowds a visitor. */}
              {/* A customer sign-in on an operations desk invites the wrong account. */}
              {!isDesk && <NotificationBell />}
              {!isDesk && <WalletButton />}
              {/*
                * Only while there is no tab bar: once someone is signed in the
                * bar along the bottom carries the same destinations.
                */}
              {!signedIn && (
                <button
                  onClick={() => setMenuAt(menu ? null : path)}
                  aria-label={menu ? "Close menu" : "Open menu"}
                  aria-expanded={menu}
                  className="grid h-9 w-9 place-items-center rounded-full border hairline transition-colors active:surface md:hidden"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round">
                    {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
                  </svg>
                </button>
              )}
            </div>
          </nav>

          {/* The menus hang from the bar, the bar's width, in its black. */}
          <AnimatePresence>
            {open && (
              <motion.div
                key={open}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
                onMouseEnter={() => show(open)}
                className="scope-ink absolute inset-x-0 top-full mt-2 hidden rounded-2xl bg-black p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/10 md:block"
              >
                {open === "markets" ? <MarketsMenu onPick={() => setDrop(null)} /> : <LearnMenu onPick={() => setDrop(null)} />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {menu && (
              <>
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  onClick={() => setMenuAt(null)}
                  className="fixed inset-0 z-[60] bg-black/45 md:hidden"
                />
                <motion.div
                  initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "-100%" }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="scope-ink safe-t fixed inset-x-0 top-0 z-[70] rounded-b-3xl bg-black p-5 pt-6 shadow-2xl md:hidden"
                >
                  <div className="flex items-center justify-between">
                    <Wordmark className="text-xl" tagline />
                    <button
                      onClick={() => setMenuAt(null)}
                      aria-label="Close menu"
                      className="grid h-9 w-9 place-items-center rounded-full border hairline"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                  <div className="mt-5 grid gap-1">
                    {(isDesk ? [] : [...links, { href: "/proof", label: "Proof of reserves" }]).map((l) => (
                      <Link
                        key={l.href}
                        href={l.href}
                        className="rounded-2xl px-3 py-3.5 text-lg tracking-tight transition-colors active:surface"
                      >
                        {t(l.label === "Learn" ? "How it works" : l.label)}
                      </Link>
                    ))}
                  </div>
                  {!isDesk && (
                    <div className="mt-4 border-t hairline pt-4 [&>div>button]:w-full">
                      <WalletButton />
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </header>
  );
}

/* ------------------------------------------------------------------ */

function MenuHead({ children }: { children: React.ReactNode }) {
  return <div className="px-3 pb-1.5 pt-2 text-[12px] text-[var(--muted)]">{children}</div>;
}

function MenuRow({ href, icon, title, sub, right, onPick }: {
  href: string; icon: React.ReactNode; title: string; sub: string; right?: React.ReactNode; onPick: () => void;
}) {
  return (
    <Link href={href} onClick={onPick} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.07]">
      <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg border hairline">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium leading-tight">{title}</span>
        <span className="mt-0.5 block truncate text-[12px] text-[var(--muted)]">{sub}</span>
      </span>
      {right}
    </Link>
  );
}

function MarketsMenu({ onPick }: { onPick: () => void }) {
  const { t } = useT();
  const { data } = useMarkets();
  const dse = useDse().filter((d) => d.status === "live");
  const us = [...(data?.markets ?? [])].sort((a, b) => b.tvl - a.tvl).slice(0, 4);

  return (
    <div className="grid grid-cols-[1fr_1fr_0.9fr] gap-2">
      <div>
        <MenuHead>{t("Dar es Salaam Stock Exchange")}</MenuHead>
        {dse.map((d) => (
          <MenuRow key={d.symbol} href={`/markets/${d.symbol.toLowerCase()}`} onPick={onPick}
            icon={<DseLogo logo={d.logo} symbol={d.symbol} size={22} />}
            title={d.symbol} sub={d.name}
            right={<span className="tnum text-[12px]">TSh {Math.round(d.price).toLocaleString("en-TZ")}</span>} />
        ))}
        <MenuRow href="/markets" onPick={onPick}
          icon={<span className="text-[13px]">TSh</span>}
          title={t("Tanzanian shares")} sub={t("Traded 24/7 in shillings, settled the same day")} />
      </div>
      <div>
        <MenuHead>{t("United States")}</MenuHead>
        {us.map((m) => (
          <MenuRow key={m.symbol} href={`/markets/${m.ticker.toLowerCase()}`} onPick={onPick}
            icon={<AssetLogo logo={m.logo} ticker={m.ticker} color={m.color} size={22} />}
            title={m.ticker} sub={m.name}
            right={<span className={`tnum text-[12px] ${m.change >= 0 ? "text-[var(--color-up)]" : "text-[var(--color-down)]"}`}>
              ${m.price.toFixed(2)}</span>} />
        ))}
        <Link href="/markets" onClick={onPick} className="mt-1 block px-3 py-2 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--fg)]">
          {t("All markets")} <Arrow />
        </Link>
      </div>
      {/* The picture tile: where the market is. */}
      <Link href="/markets/crdb" onClick={onPick} className="group relative overflow-hidden rounded-xl">
        <Image src="/home/dar-aerial.jpg" alt="" fill sizes="320px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 p-4">
          <span className="block text-[15px] font-medium leading-snug text-white">{t("Tanzanian shares, traded 24/7 in shillings.")}</span>
          <span className="mt-2 inline-flex items-center gap-1 text-[12px] text-white/80">{t("Buy CRDB in shillings")} <Arrow /></span>
        </span>
      </Link>
    </div>
  );
}

function LearnMenu({ onPick }: { onPick: () => void }) {
  const { t } = useT();
  const glyph = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  );
  return (
    <div className="grid grid-cols-[1fr_1fr_0.9fr] gap-2">
      <div>
        <MenuHead>{t("Understand CAPX")}</MenuHead>
        <MenuRow href="/how-it-works" onPick={onPick} icon={glyph("M4 6h16M4 12h10M4 18h7")}
          title={t("How it works")} sub={t("Tokens, price feeds and settlement, explained")} />
        <MenuRow href="/proof" onPick={onPick} icon={glyph("M12 3l8 4v5c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V7l8-4z")}
          title={t("Proof of reserves")} sub={t("Every token and the custody behind it, live")} />
      </div>
      <div>
        <MenuHead>{t("Get started")}</MenuHead>
        <MenuRow href="/join" onPick={onPick} icon={glyph("M12 5v14M5 12h14")}
          title={t("Open an account")} sub={t("Buy in shillings from your phone")} />
        <MenuRow href="/portfolio" onPick={onPick} icon={glyph("M4 19V9m6 10V5m6 14v-7m4 7H2")}
          title={t("Portfolio")} sub={t("Every balance, read from the chain")} />
      </div>
      <div className="flex flex-col justify-between rounded-xl border hairline p-4">
        <span className="text-[12px] text-[var(--muted)]">{t("Live now")}</span>
        <div><LiveSpotlight /></div>
        <span className="text-[12px] leading-snug text-[var(--muted)]">{t("Every price on CAPX is read from an onchain feed or the exchange itself.")}</span>
      </div>
    </div>
  );
}
