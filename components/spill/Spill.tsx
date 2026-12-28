"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { IceCube } from "@/components/hero/IceCube";
import { projects } from "@/lib/projects";
import type { Layout } from "./choreography";
import type { SpillScene } from "./scene";
import s from "./Spill.module.css";

gsap.registerPlugin(ScrollTrigger);

const whenIdle = (run: () => void) => {
  if ("requestIdleCallback" in window) return window.requestIdleCallback(run, { timeout: 2500 });
  return setTimeout(run, 400) as unknown as number;
};

/** The glass tips over and its seven cubes become the seven links. Without motion it is a still and a plain index. */
export function Spill() {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const wrapEl = wrap.current;
      const stageEl = stage.current;
      const listEl = list.current;
      if (!wrapEl || !stageEl || !listEl) return;
      // Made here rather than in the markup, because a disposed WebGL canvas can't be used again.
      const canvasEl = document.createElement("canvas");
      canvasEl.className = s.canvas;
      canvasEl.setAttribute("aria-hidden", "true");
      stageEl.prepend(canvasEl);

      const cells = Array.from(listEl.children) as HTMLElement[];
      let scene: SpillScene | null = null;
      let trigger: ScrollTrigger | null = null;
      let watcher: IntersectionObserver | null = null;
      let disposed = false;
      let frame = 0;
      let progress = 0;
      let look = 0;
      let lookTarget = 0;
      let visible = false;

      const measure = (): Layout => {
        const box = stageEl.getBoundingClientRect();
        const row = listEl.getBoundingClientRect();
        const glass = Math.min(350, Math.max(200, box.height * 0.38));
        return {
          w: box.width,
          h: box.height,
          floor: row.bottom - box.top,
          // The glass may lean into the page margin, but never touches the depth line.
          right: Math.min(row.right - box.left + 90 + glass * 1.05, box.width - 30),
          glass,
          cells: cells.map((cell) => {
            const r = cell.getBoundingClientRect();
            return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, w: r.width, h: r.height };
          }),
        };
      };

      const paint = () => {
        frame = 0;
        if (!scene || !visible) return;
        look += (lookTarget - look) * 0.12;
        const pose = scene.render(progress, look);
        pose.cubes.forEach((cube, i) => {
          const el = cells[i];
          el.style.opacity = cube.reveal.toFixed(3);
          el.style.visibility = cube.reveal < 0.02 ? "hidden" : "visible";
        });
        if (Math.abs(lookTarget - look) > 0.002) request();
      };
      const request = () => {
        if (!frame) frame = requestAnimationFrame(paint);
      };

      const toStill = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        scene = null;
        trigger?.kill();
        trigger = null;
        delete wrapEl.dataset.live;
        cells.forEach((el) => el.removeAttribute("style"));
      };

      const goLive = () => {
        if (!scene || disposed) return;
        wrapEl.dataset.live = "";
        scene.setLayout(measure());
        trigger = ScrollTrigger.create({
          trigger: wrapEl,
          start: "top 45%",
          end: "bottom bottom",
          onUpdate: (self) => {
            progress = self.progress;
            request();
          },
          onRefresh: (self) => {
            progress = self.progress;
            scene?.setLayout(measure());
            request();
          },
        });
        progress = trigger.progress;
        request();
      };

      const load = async () => {
        try {
          const { createSpillScene } = await import("./scene");
          if (disposed) return;
          const made = await createSpillScene(canvasEl, { maxDpr: 1.75 });
          if (disposed) return made.destroy();
          scene = made;
          // Draw once off screen so the first scrolled frame has nothing left to compile.
          made.setLayout(measure());
          made.render(0.4, 0);
          let live = false;
          watcher = new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              // Only swap the still for the scene while it is still below the screen, never in view.
              if (!live && stageEl.getBoundingClientRect().top >= window.innerHeight - 4) {
                live = true;
                goLive();
              }
              if (live && visible) request();
            },
            { threshold: [0, 0.01] },
          );
          watcher.observe(stageEl);
        } catch {
          toStill();
        }
      };

      const onMove = (e: PointerEvent) => {
        if (!visible) return;
        lookTarget = e.clientX / window.innerWidth - 0.5;
        request();
      };
      const onLost = (e: Event) => {
        e.preventDefault();
        if (!disposed) toStill();
      };
      canvasEl.addEventListener("webglcontextlost", onLost);
      window.addEventListener("pointermove", onMove, { passive: true });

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
        window.removeEventListener("pointermove", onMove);
        canvasEl.removeEventListener("webglcontextlost", onLost);
        watcher?.disconnect();
        const made = scene;
        toStill();
        made?.destroy();
        canvasEl.remove();
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <div ref={wrap} className={s.wrap}>
      <span id="work" className={s.anchor} tabIndex={-1} />
      <div ref={stage} className={s.stage}>
        <div className={`wrap ${s.inner}`}>
          <div className={s.head}>
            <div className={s.words}>
              <h2 id="work-title" className="section-title">
                Selected work
              </h2>
              <p>Seven projects. Each one opens with the screens, the stack and the decisions behind it.</p>
            </div>
            <Image
              src="/images/tipped-glass.webp"
              alt=""
              width={1400}
              height={380}
              sizes="(min-width: 1024px) 640px, 92vw"
              className={s.still}
            />
          </div>
          <ul ref={list} className={s.cells}>
            {projects.map((project, i) => (
              <li key={project.slug} className={s.cell}>
                <a href={`#project-${project.slug}`}>
                  <span className={s.name}>{project.name}</span>
                  <span className={s.tag}>{project.tag}</span>
                  <span className={s.peek} aria-hidden="true">
                    {project.slug === "beary-ai" ? (
                      <span className={s.bars}>
                        <i style={{ width: "100%" }} />
                        <i style={{ width: "40%" }} />
                        <i style={{ width: "6%" }} />
                      </span>
                    ) : (
                      <Image src={`/images/tiles/${project.slug}.webp`} alt="" width={320} height={400} loading="lazy" sizes="180px" />
                    )}
                  </span>
                  <IceCube variant={i} className={s.cube} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
