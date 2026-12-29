"use client";

import { usePathname } from "next/navigation";
import { isDeskPath } from "@/lib/desks";

/**
 * The page body, clear of the fixed header.
 *
 * The header overlays the page. The home page opens on a film that is meant
 * to run under it, so it starts at the very top; every other page reserves
 * the strip and the bar so its first line is never hidden. A desk has no
 * price strip, so it reserves only the bar.
 *
 * `feed` is the site-wide live trade feed. It sits under the header on every
 * page but the home page, where it would push the opening film down and the
 * strip in the header already carries the live prices.
 */
export function SiteMain({ children, feed }: { children: React.ReactNode; feed?: React.ReactNode }) {
  const path = usePathname();
  const home = path === "/";
  const desk = isDeskPath(path);
  return (
    <main className={`safe-x ${home ? "" : desk ? "pt-[60px] sm:pt-[68px]" : "pt-[88px] sm:pt-24"}`}>
      {!home && feed}
      {children}
    </main>
  );
}
