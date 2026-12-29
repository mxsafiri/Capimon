"use client";

import { useEffect, useState } from "react";

/**
 * The viewport, and the room the floating bar takes at its top.
 *
 * The header is fixed and overlays the page, and its height changes as the
 * strip folds away — measuring it would resize every pinned scene mid-scroll.
 * Pinned scenes reserve the floating bar's height instead, which is fixed.
 */
export function useStage() {
  const [s, setS] = useState({ w: 1440, h: 900 });
  useEffect(() => {
    const measure = () => setS({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  // The capsule: 52px tall from 8px down on a phone, 60px from 12px above that.
  const chrome = s.w < 640 ? 68 : 84;
  return { ...s, chrome };
}
