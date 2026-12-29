"use client";

import { usePathname } from "next/navigation";

/**
 * The page body, clear of the fixed header.
 *
 * The header overlays the page. The home page opens on a film that is meant
 * to run under it, so it starts at the very top; every other page reserves
 * the strip and the bar so its first line is never hidden.
 */
export function SiteMain({ children }: { children: React.ReactNode }) {
  const home = usePathname() === "/";
  return <main className={`safe-x ${home ? "" : "pt-[88px] sm:pt-24"}`}>{children}</main>;
}
