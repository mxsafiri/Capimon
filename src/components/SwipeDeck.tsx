"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A row of cards for a phone, one per swipe.
 *
 * The phone versions of the pinned sections. Where a wide screen pins the
 * stage and turns it with the scroll, a phone keeps scrolling down and swipes
 * across instead, so nobody is held in place for three screens. Cards snap;
 * the dots below follow and jump. `render` hears which card is in front so it
 * can start that card's animation as it arrives.
 */
export function SwipeDeck({ count, render, label, tone = "page", onActive }: {
  count: number;
  render: (i: number, active: boolean) => ReactNode;
  label: string;
  tone?: "page" | "ink";
  onActive?: (i: number) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const card = el.firstElementChild as HTMLElement | null;
      if (!card) return;
      const step = card.offsetWidth + 12;
      const i = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / step)));
      setActive((a) => (a === i ? a : i));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    el.addEventListener("scroll", onScroll, { passive: true });
    // Nothing animates until the deck is actually on screen.
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); io.disconnect(); };
  }, [count]);

  useEffect(() => { onActive?.(active); }, [active, onActive]);

  const go = (i: number) => {
    const el = row.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 20, behavior: "smooth" });
  };

  const ink = tone === "ink";
  return (
    <div>
      <div ref={row} role="region" aria-roledescription="carousel" aria-label={label}
        className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="w-[84%] shrink-0 snap-start" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
            {render(i, seen && i === active)}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-1.5">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" onClick={() => go(i)} aria-label={`${i + 1} / ${count}`}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? "w-6" : "w-1.5"} ${
              ink ? (i === active ? "bg-white" : "bg-white/30") : (i === active ? "bg-[var(--fg)]" : "bg-[var(--border)]")}`} />
        ))}
      </div>
    </div>
  );
}
