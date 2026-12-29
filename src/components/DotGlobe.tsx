"use client";

import { useEffect, useMemo, useRef } from "react";
import type { MotionValue } from "motion/react";
import { landPoints } from "@/lib/landDots";
import { BRAND } from "./Logo";
import { RAILS } from "@/lib/rails";

/**
 * The world as dots, turning under the reader's scroll.
 *
 * Land is drawn as a field of points on an orthographic sphere, brighter
 * toward the viewer and fading at the edge. Dar es Salaam is marked and its
 * region carries the brand colour. As `progress` runs from 0 to 1 the globe
 * turns west from Tanzania and a route draws itself from Dar es Salaam to New
 * York; then it turns back, the continent lights up, and routes fan out to
 * Africa's other exchanges: where the rails are built to reach.
 *
 * Canvas, one draw per frame, and only while on screen.
 */

type LatLon = [number, number];
const DAR: LatLon = [-6.79, 39.21];
const NEW_YORK: LatLon = [40.71, -74.0];
/** Africa's other exchanges: where the rails go next, not live markets. */
const FAN: LatLon[] = RAILS.filter((m) => !m.live && m.code !== "US").map((m) => m.at);

/** Roughly the African continent and Madagascar, Arabia and Sinai left out. */
function inAfrica([lat, lon]: LatLon) {
  if (lat < -36 || lat > 37.5 || lon < -18 || lon > 52) return false;
  if (lat > 12 && lon > 33.5) return false; // Arabia, the Levant
  if (lat > 29 && lon > 32.5) return false; // Sinai
  if (lat > 35.5 && lon < -6) return false; // Iberia's tip
  return true;
}

const RAD = Math.PI / 180;
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function toVec([lat, lon]: LatLon): [number, number, number] {
  const p = lat * RAD, l = lon * RAD;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}

/** Orthographic projection about a centre; z > 0 faces the viewer. */
function project(v: [number, number, number], lat0: number, lon0: number) {
  const len = Math.hypot(v[0], v[1], v[2]);
  const lat = Math.asin(v[2] / len), lon = Math.atan2(v[1], v[0]);
  const p0 = lat0 * RAD, dl = lon - lon0 * RAD;
  const x = Math.cos(lat) * Math.sin(dl);
  const y = Math.cos(p0) * Math.sin(lat) - Math.sin(p0) * Math.cos(lat) * Math.cos(dl);
  const z = Math.sin(p0) * Math.sin(lat) + Math.cos(p0) * Math.cos(lat) * Math.cos(dl);
  return { x: x * len, y: y * len, z };
}

/** A point along the great circle from a to b, lifted off the surface mid-way. */
function arcPoint(a: [number, number, number], b: [number, number, number], t: number, lift: number) {
  const dot = Math.min(Math.max(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1), 1);
  const w = Math.acos(dot);
  const s = Math.sin(w) || 1;
  const ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
  // Long routes climb higher than short ones, so a hop never leaves the globe.
  const h = 1 + lift * (0.25 + 0.75 * (w / Math.PI)) * Math.sin(Math.PI * t);
  return [(a[0] * ka + b[0] * kb) * h, (a[1] * ka + b[1] * kb) * h, (a[2] * ka + b[2] * kb) * h] as [number, number, number];
}

export function DotGlobe({ progress, className = "" }: { progress: MotionValue<number>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useMemo(() => landPoints().map((ll) => ({ v: toVec(ll), near: Math.hypot(ll[0] - DAR[0], (ll[1] - DAR[1]) * Math.cos(DAR[0] * RAD)) < 9, africa: inAfrica(ll) })), []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visible = false, size = 0, dpr = 1;
    let ink = "#0c0d0c";

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = el.clientWidth;
      el.width = size * dpr; el.height = size * dpr;
      // The page's own ink, so the globe follows light and dark themes.
      ink = getComputedStyle(el).color || ink;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(draw);
    });
    io.observe(el);

    const dar = toVec(DAR), ny = toVec(NEW_YORK), fan = FAN.map(toVec);
    const t0 = performance.now();

    function route(a: [number, number, number], b: [number, number, number], amount: number, lat0: number, lon0: number, R: number, c: number, glow: number) {
      if (amount <= 0 || !ctx) return;
      const steps = 64, end = Math.max(2, Math.round(steps * amount));
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= end; i++) {
        const q = project(arcPoint(a, b, i / steps, 0.22), lat0, lon0);
        if (q.z < -0.05) { pen = false; continue; }
        const X = c + q.x * R, Y = c - q.y * R;
        if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; }
      }
      ctx.strokeStyle = BRAND; ctx.lineWidth = 1.6 * dpr; ctx.globalAlpha = 0.9; ctx.stroke();
      // The head of the route, travelling once it has arrived.
      const head = project(arcPoint(a, b, amount < 1 ? amount : (glow % 1), 0.22), lat0, lon0);
      if (head.z > -0.05) {
        ctx.beginPath(); ctx.arc(c + head.x * R, c - head.y * R, 2.6 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = BRAND; ctx.globalAlpha = 1; ctx.fill();
      }
    }

    function draw(now: number) {
      raf = 0;
      if (!ctx) return;
      const p = progress.get();
      const time = reduced ? 0 : (now - t0) / 1000;
      // Turn west from Tanzania toward the Atlantic as the reader scrolls.
      // West toward the Atlantic for New York, then back to face the continent.
      const west = ease(clamp01(p / 0.45)), back = ease(clamp01((p - 0.62) / 0.3));
      const lon0 = 46 - 64 * west + 34 * back + (reduced ? 0 : Math.sin(time * 0.15) * 2);
      const lat0 = 10 + 10 * west - 16 * back;
      const lit = ease(clamp01((p - 0.66) / 0.2));
      const c = (size * dpr) / 2, R = c * 0.94;
      ctx.clearRect(0, 0, el!.width, el!.height);

      // The sphere's edge, barely there.
      ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.strokeStyle = ink; ctx.globalAlpha = 0.08; ctx.lineWidth = 1 * dpr; ctx.stroke();

      for (const d of dots) {
        const q = project(d.v, lat0, lon0);
        if (q.z <= 0) continue;
        const r = (0.6 + 1.1 * q.z) * dpr * (size / 520);
        ctx.beginPath(); ctx.arc(c + q.x * R, c - q.y * R, Math.max(r, 0.5 * dpr), 0, Math.PI * 2);
        if (d.near) { ctx.fillStyle = BRAND; ctx.globalAlpha = 0.35 + 0.6 * q.z; }
        else if (d.africa && lit > 0) { ctx.fillStyle = BRAND; ctx.globalAlpha = (0.07 + 0.38 * q.z * q.z) * (1 - lit) + (0.15 + 0.4 * q.z) * lit; }
        else { ctx.fillStyle = ink; ctx.globalAlpha = 0.07 + 0.38 * q.z * q.z; }
        ctx.fill();
      }

      route(dar, ny, ease(clamp01((p - 0.22) / 0.22)), lat0, lon0, R, c, time * 0.22);
      fan.forEach((f, i) => route(dar, f, ease(clamp01((p - 0.72 - i * 0.03) / 0.16)), lat0, lon0, R, c, time * 0.22 + i * 0.2));

      // Dar es Salaam: a point and a ring that keeps widening.
      const m = project(dar, lat0, lon0);
      if (m.z > 0) {
        const X = c + m.x * R, Y = c - m.y * R;
        const k = reduced ? 0.5 : (time * 0.7) % 1;
        ctx.beginPath(); ctx.arc(X, Y, (4 + 16 * k) * dpr, 0, Math.PI * 2);
        ctx.strokeStyle = BRAND; ctx.globalAlpha = 0.6 * (1 - k); ctx.lineWidth = 1.5 * dpr; ctx.stroke();
        ctx.beginPath(); ctx.arc(X, Y, 4 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = BRAND; ctx.globalAlpha = 1; ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (visible) raf = requestAnimationFrame(draw);
    }

    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [dots, progress]);

  return <canvas ref={canvas} aria-hidden className={`aspect-square w-full text-[var(--fg)] ${className}`} />;
}
