"use client";

import { useEffect, useState } from "react";

/**
 * The viewport, and the height of the sticky header above it.
 *
 * Pinned scenes sit just under the header rather than behind it, so they need
 * its height — which changes with the tapes it shows at each width.
 */
export function useStage() {
  const [s, setS] = useState({ w: 1440, h: 900, chrome: 0 });
  useEffect(() => {
    const el = document.getElementById("site-chrome");
    const measure = () => setS({ w: window.innerWidth, h: window.innerHeight, chrome: el?.offsetHeight ?? 0 });
    measure();
    const ro = el ? new ResizeObserver(measure) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  return s;
}
