"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { placeLabel, serialLabel, useVisitor } from "@/hooks/useVisitor";
import { site } from "@/lib/site";
import s from "./footer.module.css";

const MARK = [".#####.", "##...##", "##.....", "##.....", ".#####.", ".....##", ".....##", "##...##", ".#####."];
// Satin chrome read top to bottom: sky, horizon, then the ground's reflection.
const BANDS = ["#eef2f0", "#cdd5d6", "#a3aeb3", "#6b777e", "#e4eae9", "#b4bec2", "#87939a", "#5d6970", "#a9b4b8"];

function PixelMark() {
  return (
    <span className={`pixel-corners ${s.mark}`} aria-hidden="true">
      <svg viewBox="0 0 7 9" shapeRendering="crispEdges">
        {MARK.flatMap((row, y) =>
          [...row].map((cell, x) =>
            cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={BANDS[y]} /> : null,
          ),
        )}
      </svg>
    </span>
  );
}

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function IndiaClock() {
  // Empty on the server and on first paint, so the two always agree.
  const [now, setNow] = useState("");

  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(clock.format(new Date()));
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    const sync = () => {
      window.clearTimeout(timer);
      if (!document.hidden) tick();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <p className={s.clock}>
      <time>{now || "--:--:--"}</time> IST
    </p>
  );
}

function VisitorTicker() {
  const { status, visitor } = useVisitor();
  if (status === "unavailable") return null;
  if (!visitor) return <p className={s.ticker} aria-hidden="true" />;
  const place = placeLabel(visitor);
  return (
    <div className={s.visitor}>
      <p className={s.ticker}>
        Visitor {serialLabel(visitor.serial)}
        {place && ` · ${place}`}
      </p>
      <p className={s.total}>
        {visitor.total.toLocaleString("en-IN")} unique {visitor.total === 1 ? "visitor" : "visitors"} so far
      </p>
    </div>
  );
}

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={`wrap ${s.inner}`}>
        <div className={s.top}>
          <VisitorTicker />
          <IndiaClock />
        </div>
        <div className={s.bottom}>
          <div className={s.colophon}>
            <PixelMark />
            <p>Designed and built in Mangaluru by {site.name}.</p>
          </div>
          <nav aria-label="Footer" className={s.links}>
            <a href={site.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <a href={site.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            <a href={site.resume} target="_blank" rel="noopener noreferrer">
              Resume
            </a>
            <a href={`mailto:${site.email}`}>Email</a>
            <Link href="/credits">Credits</Link>
            <button type="button" data-open-terminal="">
              Open terminal
            </button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
