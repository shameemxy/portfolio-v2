"use client";

import { useEffect, useRef } from "react";

type Star = { x: number; y: number; r: number; color: string };
type Layer = { stars: Star[]; scroll: number; pointer: number };

const VOID = "#050709";

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const low = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return top * (1 - v) + low * v;
}

const fbm = (x: number, y: number) =>
  noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;

/** Distance from a diagonal band across the field, 0 on its spine. */
const bandDistance = (u: number, v: number) => Math.abs(v - (0.86 - u * 0.62) + (noise(u * 3, 4) - 0.5) * 0.22);

export function Space() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(pointer: fine)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let layers: Layer[] = [];
    let dust: HTMLCanvasElement | null = null;
    let frame = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const build = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const rand = seeded(20270);
      const area = (w * h) / (1440 * 900);
      const make = (count: number, size: [number, number], alpha: [number, number], scroll: number, move: number): Layer => {
        const stars: Star[] = [];
        let guard = 0;
        while (stars.length < count * area && guard++ < count * 40) {
          const u = rand();
          const v = rand();
          const band = Math.exp(-((bandDistance(u, v) / 0.2) ** 2));
          const lane = fbm(u * 5 + 9, v * 5) > 0.56 ? 0.25 : 1;
          if (rand() > (0.2 + band * 0.75) * lane) continue;
          const bright = rand() ** 2.6;
          const warm = rand();
          const a = alpha[0] + (alpha[1] - alpha[0]) * bright;
          const tone = warm > 0.86 ? "255,226,196" : warm > 0.7 ? "250,243,234" : warm > 0.35 ? "232,239,246" : "206,222,242";
          stars.push({ x: u * w, y: v * h, r: size[0] + (size[1] - size[0]) * bright, color: `rgba(${tone},${a.toFixed(3)})` });
        }
        return { stars, scroll, pointer: move };
      };
      layers = [
        make(330, [0.35, 0.6], [0.14, 0.5], 0.015, 2),
        make(150, [0.45, 0.85], [0.22, 0.75], 0.04, 5),
        make(38, [0.6, 1.3], [0.4, 0.95], 0.085, 10),
        make(9, [1.25, 1.75], [0.75, 1], 0.13, 17),
      ];

      // Baked once: a faint band of unresolved light with a darker lane of dust through it.
      const dw = Math.max(80, Math.round(w / 5));
      const dh = Math.max(80, Math.round((h * 1.25) / 5));
      dust = document.createElement("canvas");
      dust.width = dw;
      dust.height = dh;
      const dctx = dust.getContext("2d");
      if (!dctx) return;
      const img = dctx.createImageData(dw, dh);
      const ratio = w / h;
      for (let y = 0; y < dh; y++) {
        for (let x = 0; x < dw; x++) {
          const u = x / dw;
          const v = y / dh;
          const d = bandDistance(u, v);
          const cloud = fbm(u * 4 * ratio, v * 4);
          const lane = fbm(u * 5 * ratio + 9, v * 6 + 2);
          const glow = Math.exp(-((d / 0.24) ** 2)) * (0.45 + cloud * 0.7);
          const dark = Math.exp(-((d / 0.1) ** 2)) * Math.max(0, lane - 0.36) * 1.5;
          const value = Math.max(0, glow - dark) + (hash(x, y) - 0.5) * 0.06;
          const i = (y * dw + x) * 4;
          img.data[i] = 5 + value * 6;
          img.data[i + 1] = 7 + value * 7;
          img.data[i + 2] = 9 + value * 9;
          img.data[i + 3] = 255;
        }
      }
      dctx.putImageData(img, 0, 0);
    };

    const draw = () => {
      frame = 0;
      if (document.hidden) return;
      const still = reduced.matches;
      const scroll = still ? 0 : window.scrollY;
      if (!still) {
        pointer.x += (pointer.tx - pointer.x) * 0.09;
        pointer.y += (pointer.ty - pointer.y) * 0.09;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = VOID;
      ctx.fillRect(0, 0, w, h);
      if (dust) {
        const max = document.documentElement.scrollHeight - h || 1;
        ctx.drawImage(dust, 0, -h * 0.25 * Math.min(1, scroll / max), w, h * 1.25);
      }
      for (const layer of layers) {
        const oy = scroll * layer.scroll + pointer.y * layer.pointer;
        const ox = pointer.x * layer.pointer;
        for (const s of layer.stars) {
          const y = (((s.y - oy) % h) + h) % h;
          const x = (((s.x - ox) % w) + w) % w;
          ctx.fillStyle = s.color;
          if (s.r < 0.7) {
            ctx.fillRect(x, y, s.r * 2, s.r * 2);
          } else {
            // The few near stars carry a soft halo, which is what gives the field its depth.
            if (s.r > 1.2) {
              ctx.globalAlpha = 0.09;
              ctx.beginPath();
              ctx.arc(x, y, s.r * 4, 0, 6.2832);
              ctx.fill();
              ctx.globalAlpha = 1;
            }
            ctx.beginPath();
            ctx.arc(x, y, s.r, 0, 6.2832);
            ctx.fill();
          }
        }
      }
      if (!still && Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.004) request();
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (reduced.matches) return;
      pointer.tx = e.clientX / w - 0.5;
      pointer.ty = e.clientY / h - 0.5;
      request();
    };
    const onScroll = () => {
      if (!reduced.matches) request();
    };
    const onResize = () => {
      // Mobile browser bars change the height on every scroll; only rebuild for real resizes.
      if (canvas.clientWidth === w && Math.abs(canvas.clientHeight - h) < 140) return;
      build();
      request();
    };
    const onVisible = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!document.hidden) request();
    };

    build();
    request();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisible);
    reduced.addEventListener("change", request);
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisible);
      reduced.removeEventListener("change", request);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 -z-10 block h-lvh w-full" />;
}
