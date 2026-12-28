import { useCallback, useEffect, useRef, type RefObject } from "react";

/* Everything below is in pixels of the 1280 x 717 hero art. */
export const BOX = { x: 517, y: 250, w: 160, h: 252 };
const TOP = 256;
const SURFACE = 283;
const FLOOR = 496;

/** Visible liquid only: inside the glass wall, around the four fingers, below the rim. */
const LIQUID =
  "M527 258 H650 L640 279 L621 287 Q611 293 612 304 Q615 319 630 319 L669 310 V311 L628 325 Q599 336 587 352 Q583 367 601 376 Q622 376 669 351 V361 L606 383 Q590 391 591 402 Q596 416 612 414 L669 398 V405 L628 414 Q613 422 616 432 Q622 441 640 439 L669 434 V462 Q666 490 597 493 Q528 490 527 462 Z";
/** The metal straw where it stands clear of the liquid. */
const STRAW = "M603 288 L619 288 L628 250 L610 250 Z";

const FREQ = [2.7, 4.6];
const DECAY = 5.4;
const MAX = 1.35;

type Bubble = { x: number; y: number; r: number; v: number; age: number; life: number; wobble: number };

/**
 * One click adds energy to two damped springs. The springs bend the pixels of the
 * photographed drink itself, so the picture is untouched once they come to rest.
 */
export function useMojito(
  image: RefObject<HTMLImageElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  glow: RefObject<HTMLElement | null>,
  markers: RefObject<HTMLElement | null>,
) {
  const frame = useRef(0);
  /** The same file without srcset scaling, so source coordinates are real pixels. */
  const source = useRef<HTMLImageElement | null>(null);
  const state = useRef({ x: [0, 0], v: [0, 0], bubbles: [] as Bubble[], last: 0, seed: 1 });

  const tick = useCallback(
    (now: number) => {
      const st = state.current;
      const cv = canvas.current;
      const img = source.current;
      const ctx = cv?.getContext("2d");
      frame.current = 0;
      if (!cv || !img || !ctx) return;

      const elapsed = Math.min(0.05, (now - st.last) / 1000);
      st.last = now;
      const steps = Math.max(1, Math.ceil(elapsed / 0.004));
      const dt = elapsed / steps;
      for (let n = 0; n < steps; n++) {
        for (let i = 0; i < 2; i++) {
          const w = FREQ[i] * Math.PI * 2;
          st.v[i] += (-w * w * st.x[i] - 2 * DECAY * st.v[i]) * dt;
          st.x[i] += st.v[i] * dt;
        }
      }
      const energy = Math.hypot(st.x[0], st.v[0] / (FREQ[0] * 6.283)) + Math.hypot(st.x[1], st.v[1] / (FREQ[1] * 6.283)) * 0.6;
      st.bubbles = st.bubbles.filter((b) => (b.age += elapsed) < b.life && b.y > SURFACE + 6);

      const items = markers.current?.querySelectorAll<HTMLElement>("[data-cube]");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (energy < 0.012 && st.bubbles.length === 0) {
        st.x = [0, 0];
        st.v = [0, 0];
        items?.forEach((el) => (el.style.transform = ""));
        return;
      }

      items?.forEach((el, i) => {
        const side = i % 2 ? 1 : -1;
        const share = 0.75 + (i % 3) * 0.2;
        el.style.transform = `translate(${(st.x[1] * 2.4 * share * side).toFixed(2)}px, ${(st.x[0] * 1.8 * share).toFixed(2)}px) rotate(${(st.x[1] * 7 * share * side).toFixed(2)}deg)`;
      });

      const k = cv.width / BOX.w;
      const src = img.naturalWidth / 1280;
      const wave = (px: number) => {
        const u = (px - 597) / 73;
        return st.x[0] * u * 14 + st.x[1] * Math.cos(u * Math.PI) * 5.5;
      };
      ctx.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
      ctx.globalAlpha = Math.min(1, energy / 0.16);
      ctx.save();
      const region = new Path2D(LIQUID);
      region.addPath(new Path2D(STRAW));
      ctx.clip(region, "evenodd");

      const col = 2 / k;
      for (let px = 524; px < 671; px += col) {
        const d = wave(px);
        ctx.drawImage(img, px * src, TOP * src, col * src, (SURFACE - TOP) * src, px, TOP, col + 0.35 / k, SURFACE - TOP + d);
        ctx.drawImage(img, px * src, SURFACE * src, col * src, (FLOOR - SURFACE) * src, px, SURFACE + d, col + 0.35 / k, FLOOR - SURFACE - d);
      }

      ctx.globalAlpha = Math.min(1, energy * 1.2);
      ctx.beginPath();
      for (let px = 524; px <= 671; px += 3) ctx.lineTo(px, SURFACE + 3 + wave(px));
      ctx.strokeStyle = "rgba(214,255,206,0.5)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      for (const b of st.bubbles) {
        b.y -= b.v * elapsed;
        const fade = Math.sin((b.age / b.life) * Math.PI);
        const x = b.x + Math.sin(b.age * 14 + b.wobble) * 1.4;
        ctx.globalAlpha = fade * 0.95;
        ctx.beginPath();
        ctx.arc(x, b.y, b.r, 0, 6.2832);
        ctx.fillStyle = "rgba(206,255,198,0.36)";
        ctx.fill();
        ctx.lineWidth = 0.55;
        ctx.strokeStyle = "rgba(232,255,228,0.85)";
        ctx.stroke();
      }
      ctx.restore();
      frame.current = requestAnimationFrame(tick);
    },
    [canvas, markers],
  );

  const stir = useCallback(() => {
    const cv = canvas.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      glow.current?.animate([{ opacity: 0 }, { opacity: 0.55 }, { opacity: 0 }], { duration: 700, easing: "ease-in-out" });
      return;
    }
    if (!cv || !source.current?.naturalWidth) return;
    const width = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    if (cv.width !== width) {
      cv.width = width;
      cv.height = Math.round((width * BOX.h) / BOX.w);
    }
    const st = state.current;
    const rand = () => {
      st.seed = (st.seed * 16807) % 2147483647;
      return st.seed / 2147483647;
    };
    // Push the way the drink is already moving, up to a ceiling, so repeat clicks add up without a jump.
    [1, 0.8].forEach((push, i) => {
      const w = FREQ[i] * Math.PI * 2;
      const dir = st.v[i] < 0 ? -1 : 1;
      const speed = Math.min(MAX * w, Math.abs(st.v[i]) + push * w);
      st.v[i] = dir * speed;
    });
    for (let i = 0; i < 22 && st.bubbles.length < 48; i++) {
      st.bubbles.push({
        x: 534 + rand() * (rand() > 0.7 ? 125 : 56),
        y: 360 + rand() * 122,
        r: 1.1 + rand() ** 2 * 2.6,
        v: 90 + rand() * 120,
        age: -rand() * 0.12,
        life: 0.5 + rand() * 0.28,
        wobble: rand() * 6,
      });
    }
    if (!frame.current) {
      st.last = performance.now();
      frame.current = requestAnimationFrame(tick);
    }
  }, [canvas, glow, tick]);

  useEffect(() => {
    const shown = image.current;
    const copy = () => {
      if (!shown?.currentSrc) return;
      const plain = new window.Image();
      plain.src = shown.currentSrc;
      plain.decode().then(
        () => (source.current = plain),
        () => {},
      );
    };
    if (shown?.complete) copy();
    shown?.addEventListener("load", copy);
    return () => {
      shown?.removeEventListener("load", copy);
      cancelAnimationFrame(frame.current);
    };
  }, [image]);
  return stir;
}
