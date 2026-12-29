"use client";

import { useEffect, useRef } from "react";
import { getLenis } from "@/components/scroll/lenis";
import { whileMatches } from "@/components/scroll/media";
import { projects } from "@/lib/projects";
import { pour } from "@/lib/sound";
import { POUR_AT, revealAt, scene2d, type Layout } from "./choreography";
import type { SpillScene } from "./scene";
import s from "./Spill.module.css";

const LIVE = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

const whenIdle = (run: () => void) => {
  if ("requestIdleCallback" in window) return window.requestIdleCallback(run, { timeout: 1500 });
  return setTimeout(run, 300) as unknown as number;
};

/** Chipped outlines in percent, so no two shards match. */
const shards = [
  "7,0 91,0 100,12 100,86 94,100 12,100 0,89 0,11",
  "11,0 96,0 100,7 99,91 89,100 5,100 0,93 0,15",
  "5,0 86,0 100,17 100,93 93,100 9,100 0,84 1,7",
  "9,1 94,0 100,9 100,82 86,100 6,99 0,91 0,13",
  "13,0 92,0 100,11 99,90 95,100 8,100 0,87 0,18",
  "6,0 89,0 100,14 100,89 90,100 15,100 0,82 0,8",
  "8,0 95,0 100,8 100,85 91,100 7,100 0,92 0,12",
];
const clip = (points: string) => `polygon(${points.split(" ").map((p) => p.replace(",", "% ") + "%").join(",")})`;

/**
 * The glass leaves the hero, pours, the screen goes under, and the seven cubes become seven cards.
 * Without motion, a wide screen or WebGL it is a still emerald section with the finished cards.
 */
export function Spill() {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Cards lean toward the pointer. CSS eases them, so nothing loops and they rest when it does.
  useEffect(() => {
    const el = list.current;
    if (!el || !window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      for (const cell of el.children as HTMLCollectionOf<HTMLElement>) {
        const r = cell.getBoundingClientRect();
        const dx = Math.max(-1, Math.min(1, (x - r.left - r.width / 2) / 420));
        const dy = Math.max(-1, Math.min(1, (y - r.top - r.height / 2) / 420));
        cell.style.setProperty("--lx", dx.toFixed(3));
        cell.style.setProperty("--ly", dy.toFixed(3));
      }
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const section = stage.current!;
    section.parentElement!.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      section.parentElement?.removeEventListener("pointermove", onMove);
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    return whileMatches(LIVE, () => {
      const wrapEl = wrap.current;
      const stageEl = stage.current;
      const listEl = list.current;
      const hero = document.querySelector<HTMLElement>("[data-hero]");
      if (!wrapEl || !stageEl || !listEl || !hero || !("WebGL2RenderingContext" in window)) return;
      html.dataset.dive = "on";
      // Made here rather than in the markup, because a disposed WebGL canvas can't be used again.
      const canvasEl = document.createElement("canvas");
      canvasEl.className = s.canvas;
      canvasEl.setAttribute("aria-hidden", "true");
      stageEl.querySelector(`.${s.sea}`)!.after(canvasEl);

      const cells = Array.from(listEl.children) as HTMLElement[];
      let scene: SpillScene | null = null;
      let disposed = false;
      let still = false;
      let frame = 0;
      let progress = 0;
      let drawn = -1;

      const measure = (): Layout => {
        const h = hero.getBoundingClientRect();
        const g = hero.querySelector("[data-hero-glass]")!.getBoundingClientRect();
        // Walks the offset parents up to the stage. Offsets leave out the lean and the stagger, so the stagger is added back.
        const place = (cell: HTMLElement) => {
          const [dx = 0, dy = 0] = getComputedStyle(cell).translate.split(" ").map((v) => parseFloat(v) || 0);
          let x = dx + cell.offsetWidth / 2;
          let y = dy + cell.offsetHeight / 2;
          for (let el: HTMLElement | null = cell; el && el !== stageEl; el = el.offsetParent as HTMLElement | null) {
            x += el.offsetLeft;
            y += el.offsetTop;
          }
          return { x, y, w: cell.offsetWidth, h: cell.offsetHeight };
        };
        return {
          w: stageEl.clientWidth,
          h: stageEl.clientHeight,
          hero: { x: g.left - h.left + g.width / 2, y: g.top - h.top + g.height / 2, w: g.width, h: g.height },
          cells: cells.map(place),
        };
      };

      const paint = () => {
        frame = 0;
        const p = scene2d(progress);
        const set = (name: string, value: number) => stageEl.style.setProperty(name, value.toFixed(4));
        set("--dim", p.dim);
        set("--water", p.water);
        set("--rays", p.rays);
        set("--heading", p.heading);
        set("--t", progress);
        hero.style.setProperty("--gone", p.gone.toFixed(4));
        set("--splash", 0);
        hero.style.setProperty("--lift", p.lift.toFixed(4));
        cells.forEach((el, i) => {
          const reveal = revealAt(i, progress);
          el.style.opacity = scene ? reveal.toFixed(3) : String(p.heading);
          el.style.pointerEvents = reveal > 0.6 ? "auto" : "none";
        });
        if (scene) {
          const { stream } = scene.render(progress);
          drawn = progress;
          // Where the pour meets the water.
          if (stream.flow > 0.01 && stream.foot) {
            set("--splash", stream.flow);
            stageEl.style.setProperty("--sx", `${(stageEl.clientWidth / 2 + stream.from[0] - stream.reach).toFixed(1)}px`);
          }
        }
      };
      const request = () => {
        if (!frame) frame = requestAnimationFrame(paint);
      };

      const toStill = () => {
        still = true;
        cancelAnimationFrame(frame);
        frame = 0;
        scene = null;
        unwatch();
        delete html.dataset.dive;
        stageEl.removeAttribute("style");
        hero.style.removeProperty("--lift");
        hero.style.removeProperty("--gone");
        cells.forEach((el) => el.removeAttribute("style"));
        canvasEl.remove();
      };

      const read = () => {
        const box = wrapEl.getBoundingClientRect();
        const next = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - window.innerHeight)));
        if (next === progress) return;
        if (progress < POUR_AT && next >= POUR_AT && next < 0.4) pour(1.5);
        progress = next;
        request();
      };
      const resized = new ResizeObserver(() => {
        scene?.setLayout(measure());
        read();
        request();
      });
      const unwatch = () => {
        window.removeEventListener("scroll", read);
        resized.disconnect();
      };
      const box = wrapEl.getBoundingClientRect();
      progress = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - window.innerHeight)));
      window.addEventListener("scroll", read, { passive: true });
      resized.observe(stageEl);
      resized.observe(listEl);
      paint();

      const load = async () => {
        try {
          const { createSpillScene } = await import("./scene");
          if (disposed || still) return;
          const made = await createSpillScene(canvasEl, { maxDpr: 1.75 });
          if (disposed || still) return made.destroy();
          made.setLayout(measure());
          // Draw once so the first scrolled frame has nothing left to compile.
          made.render(0.4);
          scene = made;
          if (drawn !== progress) request();
        } catch {
          if (!disposed) toStill();
        }
      };

      const go = (top: number) => {
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(top, { immediate: true });
        else window.scrollTo({ top, behavior: "instant" });
      };
      // Keyboard focus must never land on something the scroll has hidden.
      const onCardFocus = () => {
        if (progress < 0.97 && !still) go(wrapEl.getBoundingClientRect().bottom + window.scrollY - window.innerHeight);
      };
      const onHeroFocus = () => {
        if (progress > 0.05) go(0);
      };
      const onLost = (e: Event) => {
        e.preventDefault();
        if (!disposed) toStill();
      };
      listEl.addEventListener("focusin", onCardFocus);
      hero.addEventListener("focusin", onHeroFocus);
      canvasEl.addEventListener("webglcontextlost", onLost);

      let idleId = 0;
      const start = () => {
        idleId = whenIdle(() => void load());
      };
      if (document.readyState === "complete") start();
      else window.addEventListener("load", start, { once: true });

      return () => {
        disposed = true;
        window.removeEventListener("load", start);
        if ("cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
        listEl.removeEventListener("focusin", onCardFocus);
        hero.removeEventListener("focusin", onHeroFocus);
        canvasEl.removeEventListener("webglcontextlost", onLost);
        const made = scene;
        toStill();
        made?.destroy();
      };
    });
  }, []);

  return (
    <div ref={wrap} className={s.wrap}>
      <span id="work" className={s.anchor} tabIndex={-1} />
      <div ref={stage} className={s.stage}>
        <div className={s.veil} aria-hidden="true" />
        <div className={s.sea} aria-hidden="true">
          <svg className={s.wave} viewBox="0 0 1440 90" preserveAspectRatio="none">
            <path className={s.swell} d="M0 30 C 190 62, 340 6, 560 34 S 880 70, 1080 26 S 1330 12, 1440 44 V90 H0 Z" />
            <path className={s.body} d="M0 48 C 150 14, 290 70, 470 46 S 760 12, 940 44 S 1250 78, 1440 34 V90 H0 Z" />
            <path className={s.crest} d="M0 48 C 150 14, 290 70, 470 46 S 760 12, 940 44 S 1250 78, 1440 34" />
          </svg>
          <span className={s.rays} />
          <span className={s.motes} />
          <span className={s.motesNear} />
        </div>
        <span className={s.splash} aria-hidden="true" />
        <div className={`wrap ${s.inner}`}>
          <div className={s.head}>
            <h2 id="work-title" className="section-title">
              Selected work
            </h2>
            <p>Seven projects. Each one opens with the screens, the stack and the decisions behind it.</p>
          </div>
          <ul ref={list} className={s.cells}>
            {projects.map((project, i) => (
              <li key={project.slug} className={s.cell}>
                <a href={`#project-${project.slug}`} style={{ clipPath: clip(shards[i]) }}>
                  <svg className={s.edge} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <polygon className={s.facet} points="0,0 46,0 0,62" />
                    <polygon className={s.facet} points="100,100 58,100 100,48" />
                    <polygon className={s.rim} points={shards[i]} />
                  </svg>
                  <span className={s.name}>{project.name}</span>
                  <span className={s.tag}>{project.tag}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
