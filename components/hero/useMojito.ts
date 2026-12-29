import { useCallback, useEffect, useRef, type RefObject } from "react";
import { fizz } from "@/lib/sound";

/* Everything below is in pixels of the 1280 x 717 hero art. */
export const BOX = { x: 517, y: 250, w: 160, h: 252 };
const LEFT = 523;
const RIGHT = 672;
const MIDDLE = 597;
const TOP = 256;
const SURFACE = 283;
const FLOOR = 496;
/** Nothing covers the drink to the left of this line. */
const OPEN = 574;

/** Visible liquid only: inside the glass wall, around the four fingers, below the rim. */
const LIQUID =
  "M527 258 H653 L649 269 L640 279 L621 287 Q611 293 612 304 Q615 319 630 319 L669 310 V311 L628 325 Q599 336 587 352 Q583 367 601 376 Q622 376 669 351 V361 L606 383 Q590 391 591 402 Q596 416 612 414 L669 398 V405 L628 414 Q613 422 616 432 Q622 441 640 439 L669 434 V462 Q666 490 597 493 Q528 490 527 462 Z";
/** The metal straw where it stands clear of the liquid. */
const STRAW = "M603 288 L619 288 L628 250 L610 250 Z";
/** The hand, drawn a little generously. Its pixels must never be dragged into the drink. */
const HAND = "M676 254 L640 272 L614 284 Q604 300 612 318 L624 324 Q590 336 580 352 Q576 372 598 382 Q582 394 584 406 Q590 420 612 420 Q606 430 610 438 Q622 448 676 440 Z";

/** Three standing waves: a side-to-side tilt, a bowl, and a short ripple. */
const FREQ = [2.6, 4.4, 6.6];
const PUSH = [1, 0.9, 0.85];
const MAX = 1.3;
/** Loose for the first swings, then firmer, so it reads clearly and still rests by about 900ms. */
const damping = (age: number) => 2.9 + 10 * Math.min(1, Math.max(0, (age - 0.3) / 0.35));

type Bubble = { x: number; from: number; r: number; age: number; life: number; wobble: number };
type State = {
  x: number[];
  v: number[];
  cubes: { x: number; v: number }[];
  kicks: { at: number; i: number }[];
  bubbles: Bubble[];
  /** Where the glass was touched: an expanding ripple and a short brightening. */
  rings: { x: number; y: number; age: number; strength: number }[];
  last: number;
  hit: number;
  seed: number;
};

const cubeFreq = (i: number) => 5 + ((i * 3) % 7) * 0.28;

/**
 * One click adds energy to a few damped springs. The springs bend the pixels of the
 * photographed drink itself, so the picture is untouched once they come to rest.
 */
export function useMojito(
  image: RefObject<HTMLImageElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  glow: RefObject<HTMLElement | null>,
  markers: RefObject<HTMLElement | null>,
) {
  const frame = useRef(0);
  /** The drink with the fingers taken out, so a wave can move behind them. */
  const plate = useRef<HTMLCanvasElement | null>(null);
  const warp = useRef<HTMLCanvasElement | null>(null);
  const state = useRef<State>({
    x: [0, 0, 0],
    v: [0, 0, 0],
    cubes: Array.from({ length: 7 }, () => ({ x: 0, v: 0 })),
    kicks: [],
    bubbles: [],
    rings: [],
    last: 0,
    hit: 0,
    seed: 1,
  });

  const tick = useCallback(
    (now: number) => {
      const st = state.current;
      const cv = canvas.current;
      const ctx = cv?.getContext("2d");
      const source = plate.current;
      const mid = warp.current;
      const mctx = mid?.getContext("2d");
      frame.current = 0;
      if (!cv || !ctx || !source || !mid || !mctx) return;

      const elapsed = Math.min(0.05, Math.max(0, now - st.last) / 1000);
      st.last = now;
      st.kicks = st.kicks.filter((kick) => {
        if (kick.at > now) return true;
        const w = cubeFreq(kick.i) * 6.283;
        const cube = st.cubes[kick.i];
        cube.v = (cube.v < 0 ? -1 : 1) * Math.min(MAX * w, Math.abs(cube.v) + w);
        return false;
      });
      const steps = Math.max(1, Math.ceil(elapsed / 0.003));
      const dt = elapsed / steps;
      const drag = damping((now - st.hit) / 1000);
      for (let n = 0; n < steps; n++) {
        for (let i = 0; i < 3; i++) {
          const w = FREQ[i] * 6.283;
          st.v[i] += (-w * w * st.x[i] - 2 * drag * st.v[i]) * dt;
          st.x[i] += st.v[i] * dt;
        }
        st.cubes.forEach((cube, i) => {
          const w = cubeFreq(i) * 6.283;
          cube.v += (-w * w * cube.x - 2 * (drag + 0.8) * cube.v) * dt;
          cube.x += cube.v * dt;
        });
      }
      const size = (x: number, v: number, f: number) => Math.hypot(x, v / (f * 6.283));
      const energy = Math.max(...FREQ.map((f, i) => size(st.x[i], st.v[i], f)));
      const rattle = Math.max(...st.cubes.map((cube, i) => size(cube.x, cube.v, cubeFreq(i))));
      st.bubbles.forEach((b) => (b.age += elapsed));
      st.bubbles = st.bubbles.filter((b) => b.age < b.life + 0.11);
      st.rings.forEach((ring) => (ring.age += elapsed));
      st.rings = st.rings.filter((ring) => ring.age < 0.75);

      const items = markers.current?.querySelectorAll<HTMLElement>("[data-cube]");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (energy < 0.012 && rattle < 0.02 && !st.bubbles.length && !st.rings.length && !st.kicks.length) {
        st.x.fill(0);
        st.v.fill(0);
        st.cubes.forEach((cube) => (cube.x = cube.v = 0));
        items?.forEach((el) => (el.style.transform = ""));
        return;
      }

      items?.forEach((el, i) => {
        const { x } = st.cubes[i];
        const side = i % 2 ? 1 : -1;
        el.style.transform = `translate(${(x * 5.5 * side).toFixed(2)}px, ${(x * (i % 3 === 0 ? -3.5 : 2.5)).toFixed(2)}px) rotate(${(x * 17 * side).toFixed(2)}deg)`;
      });

      // Surface height at a point across the glass; it may climb toward the rim but not over it.
      const wave = (px: number) => {
        const u = (px - MIDDLE) / 73;
        const d = st.x[0] * u * 31 + st.x[1] * Math.cos(u * Math.PI) * 9 + st.x[2] * Math.sin(u * Math.PI * 2.4) * 6;
        return d < -12 ? -12 - 12 * Math.tanh((-d - 12) / 12) : d;
      };
      const k = cv.width / BOX.w;
      const col = 2 / k;
      const src = source.width / BOX.w;
      const sx = (px: number) => (px - BOX.x) * src;
      const sy = (py: number) => (py - BOX.y) * src;

      // First pass lifts and drops whole columns, so the surface tilts and ripples.
      mctx.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
      mctx.clearRect(BOX.x, BOX.y, BOX.w, BOX.h);
      for (let px = LEFT; px < RIGHT; px += col) {
        const d = wave(px + col / 2);
        mctx.drawImage(source, sx(px), sy(TOP), col * src, (SURFACE - TOP) * src, px, TOP, col + 0.4 / k, SURFACE - TOP + d + 0.4);
        mctx.drawImage(source, sx(px), sy(SURFACE), col * src, (FLOOR - SURFACE) * src, px, SURFACE + d, col + 0.4 / k, FLOOR - SURFACE - d);
      }

      ctx.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
      ctx.globalAlpha = Math.min(1, energy / 0.14);
      ctx.save();
      const region = new Path2D(LIQUID);
      region.addPath(new Path2D(STRAW));
      ctx.clip(region, "evenodd");

      // Second pass leans the rows sideways, which carries the ice along. The glass walls stay put.
      const mx = (px: number) => (px - BOX.x) * k;
      for (let py = TOP; py < FLOOR; py += col) {
        const s = Math.max(0, (py - SURFACE) / (FLOOR - SURFACE));
        const dx = -st.x[0] * 15 * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.12)) + st.x[1] * 5 * Math.sin(Math.PI * 2 * s);
        const row = (py - BOX.y) * k;
        ctx.drawImage(mid, mx(LEFT), row, (MIDDLE - LEFT) * k, 2, LEFT, py, MIDDLE - LEFT + dx, col + 0.4 / k);
        ctx.drawImage(mid, mx(MIDDLE), row, (RIGHT - MIDDLE) * k, 2, MIDDLE + dx - 0.3, py, RIGHT - MIDDLE - dx + 0.3, col + 0.4 / k);
      }

      const loud = Math.min(1, energy * 1.5);
      // Where the drink has dropped away the glass above it reads darker, and wet.
      ctx.globalAlpha = loud;
      ctx.beginPath();
      ctx.moveTo(LEFT, TOP);
      for (let px = LEFT; px <= RIGHT; px += 3) ctx.lineTo(px, SURFACE + wave(px));
      ctx.lineTo(RIGHT, TOP);
      ctx.closePath();
      const drained = ctx.createLinearGradient(0, TOP + 4, 0, SURFACE + 14);
      drained.addColorStop(0, "rgba(6,20,11,0)");
      drained.addColorStop(1, "rgba(6,20,11,0.46)");
      ctx.fillStyle = drained;
      ctx.fill();
      for (const [offset, width, tone] of [[2.6, 5, "rgba(124,255,107,0.42)"], [0.8, 1.7, "rgba(232,255,226,0.88)"]] as const) {
        ctx.beginPath();
        for (let px = LEFT; px <= RIGHT; px += 3) ctx.lineTo(px, SURFACE + wave(px) + offset);
        ctx.strokeStyle = tone;
        ctx.lineWidth = width;
        ctx.stroke();
      }

      for (const b of st.bubbles) {
        if (b.age < 0) continue;
        const top = SURFACE + wave(b.x) + 2;
        const rise = Math.min(1, b.age / b.life);
        const y = b.from + (top - b.from) * rise ** 1.35;
        const x = b.x + Math.sin(b.age * 15 + b.wobble) * (1 + b.r * 0.35) * (1 - rise * 0.5);
        const burst = Math.max(0, (b.age - b.life) / 0.11);
        ctx.globalAlpha = burst ? (1 - burst) * 0.9 : Math.min(1, b.age / 0.07);
        const r = b.r * (0.72 + 0.28 * rise) * (1 + burst * 1.5);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        if (!burst) {
          ctx.fillStyle = "rgba(214,255,206,0.24)";
          ctx.fill();
        }
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(7,54,18,0.5)";
        ctx.stroke();
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = "rgba(240,255,236,0.92)";
        ctx.stroke();
        if (!burst && b.r > 2) {
          ctx.beginPath();
          ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.2, 0, 6.2832);
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      for (const ring of st.rings) {
        const fade = Math.max(0, 1 - ring.age / 0.75) ** 1.6 * ring.strength;
        ctx.globalCompositeOperation = "lighter";
        const flash = ctx.createRadialGradient(ring.x, ring.y, 0, ring.x, ring.y, 62);
        flash.addColorStop(0, `rgba(150,255,185,${(0.5 * fade).toFixed(3)})`);
        flash.addColorStop(1, "rgba(150,255,185,0)");
        ctx.fillStyle = flash;
        ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
        ctx.globalCompositeOperation = "source-over";
        for (let n = 0; n < 3; n++) {
          const age = ring.age - n * 0.09;
          if (age <= 0) continue;
          ctx.beginPath();
          ctx.ellipse(ring.x, ring.y, 4 + age * 120, (4 + age * 120) * 0.62, 0, 0, 6.2832);
          ctx.lineWidth = 2.2 - n * 0.5;
          ctx.strokeStyle = `rgba(232,255,238,${(0.85 * fade * (1 - n * 0.25)).toFixed(3)})`;
          ctx.stroke();
        }
      }
      ctx.restore();
      frame.current = requestAnimationFrame(tick);
    },
    [canvas, markers],
  );

  /** `strength` 1 is a press, less is a passing hover. `at` is the pointer, if there was one. */
  const stir = useCallback((strength = 1, at?: { clientX: number; clientY: number }) => {
    const cv = canvas.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      glow.current?.animate([{ opacity: 0 }, { opacity: 0.55 * strength }, { opacity: 0 }], { duration: 700, easing: "ease-in-out" });
      return;
    }
    if (!cv || !plate.current) return;
    const width = Math.round(cv.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    if (cv.width !== width || !warp.current) {
      cv.width = width;
      cv.height = Math.round((width * BOX.h) / BOX.w);
      warp.current = Object.assign(document.createElement("canvas"), { width: cv.width, height: cv.height });
    }
    const st = state.current;
    const now = performance.now();
    st.hit = now;
    const box = cv.getBoundingClientRect();
    // Keyboard presses carry no position, so they ripple from the middle of the drink.
    const pointed = at && (at.clientX || at.clientY);
    st.rings.push({
      x: pointed ? BOX.x + ((at.clientX - box.left) / box.width) * BOX.w : MIDDLE,
      y: pointed ? BOX.y + ((at.clientY - box.top) / box.height) * BOX.h : 390,
      age: 0,
      strength,
    });
    if (st.rings.length > 4) st.rings.shift();
    fizz(strength);
    const rand = () => {
      st.seed = (st.seed * 16807) % 2147483647;
      return st.seed / 2147483647;
    };
    // Push the way the drink is already moving, up to a ceiling, so repeat clicks add up without a jump.
    FREQ.forEach((f, i) => {
      const w = f * 6.283;
      st.v[i] = (st.v[i] < 0 ? -1 : 1) * Math.min(MAX * w, Math.abs(st.v[i]) + PUSH[i] * w * strength * strength);
    });
    if (strength >= 1) st.cubes.forEach((_, i) => st.kicks.push({ at: now + i * 22, i }));
    for (let i = 0; i < 32 * strength && st.bubbles.length < 72; i++) {
      const big = rand();
      st.bubbles.push({
        x: rand() < 0.62 ? 533 + rand() * 58 : 592 + rand() * 72,
        from: 345 + rand() * 138,
        r: 1.2 + big ** 2 * 4.4,
        age: -rand() * 0.12,
        life: 0.42 + rand() * 0.2 + (1 - big) * 0.06,
        wobble: rand() * 6,
      });
    }
    if (!frame.current) {
      st.last = now;
      frame.current = requestAnimationFrame(tick);
    }
  }, [canvas, glow, tick]);

  useEffect(() => {
    const shown = image.current;
    const prepare = async () => {
      if (!shown?.currentSrc) return;
      // Loaded again without srcset scaling, so source coordinates are real pixels.
      const plain = new window.Image();
      plain.src = shown.currentSrc;
      try {
        await plain.decode();
      } catch {
        return;
      }
      const s = plain.naturalWidth / 1280;
      const cv = Object.assign(document.createElement("canvas"), { width: Math.round(BOX.w * s), height: Math.round(BOX.h * s) });
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const draw = () => ctx.drawImage(plain, BOX.x * s, BOX.y * s, BOX.w * s, BOX.h * s, BOX.x, BOX.y, BOX.w, BOX.h);
      ctx.setTransform(s, 0, 0, s, -BOX.x * s, -BOX.y * s);
      draw();
      // Behind the hand, mirror and stretch the open strip of drink left of the fingertips.
      ctx.clip(new Path2D(HAND));
      ctx.translate(OPEN * 3, 0);
      ctx.scale(-2, 1);
      draw();
      plate.current = cv;
    };
    if (shown?.complete) void prepare();
    shown?.addEventListener("load", prepare);
    return () => {
      shown?.removeEventListener("load", prepare);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [image]);

  return stir;
}
