"use client";

import Image from "next/image";
import { useRef } from "react";
import { projects } from "@/lib/projects";
import { IceCube } from "./IceCube";
import { BOX, useMojito } from "./useMojito";
import { WatchHud } from "./WatchHud";
import s from "./Hero.module.css";

const pct = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

/** Marker centres in art pixels, on one arc around the hood. */
const spots = [
  { x: 392, y: 336, side: "left" },
  { x: 396, y: 214, side: "left" },
  { x: 446, y: 102, side: "left" },
  { x: 556, y: 8, side: "left" },
  { x: 716, y: 12, side: "right" },
  { x: 850, y: 82, side: "right" },
  { x: 942, y: 188, side: "right" },
] as const;

export function Figure() {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  const markers = useRef<HTMLUListElement>(null);
  const stir = useMojito(image, canvas, glow, markers);

  return (
    <div className={s.stage}>
      <div className={s.figure}>
        <div className={s.plate}>
          <Image
            ref={image}
            src="/images/hero-figure.webp"
            alt="A figure in a chrome hoodie holding a glass of iced mojito in front of their face, a steel watch on the wrist"
            fill
            preload
            loading="eager"
            fetchPriority="high"
            quality={88}
            sizes="(min-width: 1024px) 100vw, 200vw"
            className={s.art}
          />
          {/* The hand without the glass, faded in as the glass leaves on the way down. */}
          <img
            src="/images/hero-empty-hand.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            className={s.gone}
            style={{ left: pct(505, 1280), top: pct(195, 717), width: pct(185, 1280), height: pct(320, 717) }}
          />
          <canvas
            ref={canvas}
            aria-hidden="true"
            className={s.slosh}
            style={{ left: pct(BOX.x, 1280), top: pct(BOX.y, 717), width: pct(BOX.w, 1280), height: pct(BOX.h, 717) }}
          />
          <span ref={glow} aria-hidden="true" className={s.glow} />
        </div>
        <span data-hero-glass aria-hidden="true" className={s.glassBox} />
        <button
          type="button"
          className={s.mojito}
          aria-label="Stir the mojito"
          onClick={(e) => stir(1, e)}
          // Once per entry: a pointer resting on the glass does not keep stirring it.
          onPointerEnter={(e) => e.pointerType === "mouse" && stir(0.55, e)}
        />
        <WatchHud />
      </div>
      <nav aria-label="Jump to a project">
        <ul ref={markers} className={s.markers}>
          {projects.map((project, i) => (
            <li key={project.slug} style={{ "--x": pct(spots[i].x, 1280), "--y": pct(spots[i].y, 717) } as React.CSSProperties}>
              <a href={`#project-${project.slug}`} className={s.marker} data-side={spots[i].side}>
                <span data-cube className={s.cube}>
                  <IceCube variant={i} />
                </span>
                <span className={s.markerName}>{project.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
