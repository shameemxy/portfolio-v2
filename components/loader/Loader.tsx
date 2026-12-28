"use client";

import { useEffect, useRef } from "react";
import { GlassOutline, INTERIOR } from "@/components/hero/CanGlass";
import s from "./Loader.module.css";

const FILL_MS = 1200;

const bubbles = [
  { x: 42, y: 262, r: 2.4, up: "-150px", delay: 0 },
  { x: 96, y: 268, r: 1.7, up: "-172px", delay: 90 },
  { x: 68, y: 256, r: 1.3, up: "-120px", delay: 170 },
  { x: 116, y: 258, r: 2, up: "-140px", delay: 40 },
];

export function Loader() {
  const root = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const glass = useRef<SVGSVGElement>(null);
  const percent = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.loader !== "on") return;
    let finished = false;
    let timer = 0;

    const end = () => {
      html.dataset.loader = "off";
    };
    const finish = (quick: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      remove();
      try {
        sessionStorage.setItem("sm-seen", "1");
      } catch {}
      const from = glass.current?.getBoundingClientRect();
      const to = document.querySelector("[data-hero-glass]")?.getBoundingClientRect();
      const time = quick ? 200 : 620;
      percent.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
      backdrop.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: time,
        easing: "cubic-bezier(0.5, 0, 0.3, 1)",
        fill: "forwards",
      });
      if (!from || !to || quick || to.top > innerHeight - 40) {
        glass.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(time, 320), fill: "forwards" }).finished.then(end, end);
        return;
      }
      const scale = to.height / from.height;
      glass.current
        ?.animate(
          [
            { transform: "translate(0, 0) scale(1)", opacity: 1 },
            { opacity: 1, offset: 0.72 },
            { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})`, opacity: 0 },
          ],
          { duration: time, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" },
        )
        .finished.then(end, end);
    };

    const skip = () => finish(true);
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    const remove = () => events.forEach((name) => window.removeEventListener(name, skip));
    events.forEach((name) => window.addEventListener(name, skip, { passive: true }));

    const started = (window as Window & { __loaderAt?: number }).__loaderAt ?? performance.now();
    timer = window.setTimeout(() => finish(false), Math.max(0, FILL_MS - (performance.now() - started)));
    return () => {
      clearTimeout(timer);
      remove();
    };
  }, []);

  return (
    <div ref={root} className={s.loader} aria-hidden="true">
      <div ref={backdrop} className={s.backdrop} />
      <div className={s.stack}>
        <svg ref={glass} className={s.glass} viewBox="0 0 150 290">
          <clipPath id="loader-interior">
            <path d={INTERIOR} />
          </clipPath>
          <g clipPath="url(#loader-interior)">
            <g className={s.level}>
              <rect x="0" y="75" width="150" height="230" fill="var(--mojito)" fillOpacity="0.72" />
              <ellipse cx="75" cy="75" rx="71" ry="10" fill="var(--mojito)" />
            </g>
            {bubbles.map((b) => (
              <circle
                key={b.x}
                className={s.bubble}
                cx={b.x}
                cy={b.y}
                r={b.r}
                fill="var(--ink)"
                style={{ "--up": b.up, animationDelay: `${b.delay}ms` } as React.CSSProperties}
              />
            ))}
          </g>
          <GlassOutline />
        </svg>
        <span ref={percent} className={s.percent} />
      </div>
    </div>
  );
}
