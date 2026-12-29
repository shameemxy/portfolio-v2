"use client";

import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import { SoundToggle } from "@/components/sound/SoundToggle";
import { pour } from "@/lib/sound";
import { FILL_MS, fillKeyframes } from "./fill";
import s from "./Loader.module.css";

const EMPTY = "/images/loader-glass-empty.webp";
const FULL = "/images/loader-glass-full.webp";

// Inline, because the module stylesheet would rename these and the keyframes are generated in plain CSS.
const timed = (name: string) => ({ animation: `${name} ${FILL_MS}ms linear both` });

const left = () => {
  const started = (window as Window & { __loaderAt?: number }).__loaderAt ?? performance.now();
  return Math.max(0, FILL_MS - (performance.now() - started));
};

export function Loader() {
  preload(EMPTY, { as: "image" });
  preload(FULL, { as: "image" });
  const backdrop = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const extras = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const skipNow = useRef<() => void>(() => {});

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
      for (const el of [percent.current, extras.current]) el?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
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

    skipNow.current = () => finish(true);
    const skip = (e: Event) => {
      const own = (e.target as Element | null)?.closest?.("[data-no-skip]");
      // The controls must be usable: tabbing to them, or pressing them, is not a skip.
      if (e.type === "keydown") {
        const key = (e as KeyboardEvent).key;
        if (key === "Tab" || key === "Shift" || (own && key !== "Escape")) return;
      } else if (own) return;
      finish(true);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    const remove = () => events.forEach((name) => window.removeEventListener(name, skip));
    events.forEach((name) => window.addEventListener(name, skip, { passive: true }));

    timer = window.setTimeout(() => finish(false), left());
    return () => {
      clearTimeout(timer);
      remove();
    };
  }, []);

  return (
    <div className={s.loader}>
      <style>{fillKeyframes}</style>
      <div ref={backdrop} className={s.backdrop} aria-hidden="true" />
      <div className={s.stack} aria-hidden="true">
        <div ref={glass} className={s.glass}>
          <div className={s.art}>
            <span className={s.stream} style={timed("sm-stream")} />
            {/* Plain images: tiny, preloaded, and the schedule does not depend on them. */}
            <img src={EMPTY} alt="" className={s.still} />
            <img src={FULL} alt="" className={s.still} style={timed("sm-level")} />
            <span className={s.surface} style={timed("sm-surface")} />
            <span className={s.drop} />
            <span className={s.shine} />
          </div>
        </div>
        <span ref={percent} className={s.percent} style={timed("sm-count")} />
      </div>
      <div ref={extras} className={s.controls}>
        <SoundToggle onEnable={() => pour(left() / 1000)} />
        <button type="button" className={s.skip} data-no-skip onClick={() => skipNow.current()}>
          Skip
        </button>
      </div>
    </div>
  );
}
