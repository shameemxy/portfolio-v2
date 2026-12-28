"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { lockScroll, unlockScroll } from "@/components/scroll/lenis";
import { achievements, type Achievement, type AchievementImage } from "@/lib/achievements";
import s from "./Achievements.module.css";

const filed = achievements.filter((a) => a.image);
const listed = achievements.filter((a) => !a.image);
const pages = filed.flatMap((a) => [a.image, a.extra].filter(Boolean).map((image) => ({ award: a, image: image as AchievementImage })));

const line = (a: Achievement) => [a.event, a.project, a.date].filter(Boolean).join(", ");

export function Achievements() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<number | null>(null);
  const open = page !== null;

  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    if (!el.open) el.showModal();
    lockScroll();
    return () => {
      unlockScroll();
      el.close();
    };
  }, [open]);

  const move = (step: number) => setPage((p) => (p === null ? p : (p + step + pages.length) % pages.length));
  const current = page === null ? null : pages[page];

  return (
    <section id="achievements" className={s.section} aria-labelledby="achievements-title">
      <div className="wrap">
        <h2 id="achievements-title" className="section-title">
          Achievements
        </h2>
        <ul className={s.files}>
          {filed.map((award) => (
            <li key={award.slug} className={s.file} data-file={award.slug}>
              {award.date && <p className={s.tab}>{award.date}</p>}
              <div className={s.sleeve}>
                <div className={s.prints}>
                  {[award.image, award.extra].map(
                    (image) =>
                      image && (
                        <button
                          key={image.src}
                          type="button"
                          className={s.print}
                          style={{ "--ratio": image.width / image.height, aspectRatio: `${image.width} / ${image.height}` } as React.CSSProperties}
                          onClick={() => setPage(pages.findIndex((p) => p.image === image))}
                        >
                          <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes="(min-width: 1024px) 560px, 88vw" />
                          <span className="sr-only">Open larger</span>
                        </button>
                      ),
                  )}
                </div>
                <div className={s.record}>
                  <h3>{award.result}</h3>
                  <p>{award.title === award.event ? award.event : `${award.title}, ${award.event}`}</p>
                  {award.project && <p className={s.project}>For {award.project}</p>}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <h3 className={s.more}>Also awarded</h3>
        <ul className={s.plain}>
          {listed.map((award) => (
            <li key={award.slug}>
              <span>{award.result}</span>
              <span>{award.title}</span>
              <span>{award.project}</span>
            </li>
          ))}
        </ul>
      </div>

      <dialog
        ref={dialog}
        className={s.lightbox}
        aria-label="Achievement photograph"
        onCancel={(e) => {
          e.preventDefault();
          setPage(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
        onClick={(e) => {
          if (!(e.target as Element).closest("button, img")) setPage(null);
        }}
      >
        {current && (
          <div className={s.viewer}>
            <div className={s.frame}>
              <Image key={current.image.src} src={current.image.src} alt={current.image.alt} width={current.image.width} height={current.image.height} sizes="96vw" quality={88} />
            </div>
            <div className={s.bar}>
              <p aria-live="polite">
                <strong>{current.award.result}</strong>
                <span>{line(current.award)}</span>
              </p>
              <div className={s.controls}>
                <button type="button" onClick={() => move(-1)}>Previous</button>
                <button type="button" onClick={() => move(1)}>Next</button>
                <button type="button" onClick={() => setPage(null)}>Close</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
