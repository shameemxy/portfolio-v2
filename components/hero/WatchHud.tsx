"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import s from "./WatchHud.module.css";

const HOME_ZONE = "Asia/Kolkata";

const clock = (zone: string, date: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(date);
const day = (zone: string, date: Date) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: zone }).format(date);
const zoneName = (zone: string, date: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZoneName: "shortOffset", timeZone: zone }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "";

const ticks = Array.from({ length: 60 }, (_, i) => {
  const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
  const inner = i % 5 === 0 ? 74 : 78;
  const at = (r: number) => [100 + Math.cos(angle) * r, 100 + Math.sin(angle) * r].map((n) => n.toFixed(2));
  const [x1, y1] = at(inner);
  const [x2, y2] = at(84);
  return { x1, y1, x2, y2, major: i % 5 === 0 };
});

export function WatchHud() {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 4);
    };
    const onVisible = () => {
      clearTimeout(timer);
      if (!document.hidden) tick();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(root.current?.contains(document.activeElement) ?? false);
    };
    tick();
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  const zone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : HOME_ZONE;
  const sameZone = now ? clock(zone, now) === clock(HOME_ZONE, now) && zoneName(zone, now) === zoneName(HOME_ZONE, now) : false;
  const seconds = now ? now.getSeconds() : 0;

  return (
    <div ref={root} className={s.root}>
      <button
        ref={button}
        type="button"
        className={s.hotspot}
        aria-expanded={open}
        aria-controls={id}
        aria-label="Show the time where you are and in Mangaluru"
        onClick={() => {
          setNow(new Date());
          setOpen((v) => !v);
        }}
      >
        <span className={s.ring} aria-hidden="true" />
        <span className={s.label} aria-hidden="true">
          TIME
        </span>
      </button>

      <div id={id} className={s.hud} role="group" aria-label="Local times" data-open={open || undefined} inert={!open}>
        {now && (
          <>
            <svg viewBox="0 0 200 200" className={s.dial} aria-hidden="true">
              <defs>
                <linearGradient id="hud-bezel" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#8E9B95" />
                  <stop offset="0.35" stopColor="#2B343B" />
                  <stop offset="0.6" stopColor="#5b666c" />
                  <stop offset="1" stopColor="#131920" />
                </linearGradient>
              </defs>
              <circle cx="100" cy="100" r="95" fill="var(--void)" stroke="url(#hud-bezel)" strokeWidth="6" />
              <circle cx="100" cy="100" r="89" fill="none" stroke="var(--line)" strokeWidth="1" />
              {ticks.map((t, i) => (
                <line
                  key={i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={i <= seconds ? "var(--ink)" : "var(--line)"}
                  strokeWidth={t.major ? 2.4 : 1.4}
                />
              ))}
              <circle cx="100" cy="100" r="62" fill="var(--surface)" stroke="var(--line)" strokeWidth="1" />
              <text x="100" y="121" textAnchor="middle" className={s.seconds}>
                {String(seconds).padStart(2, "0")}
              </text>
            </svg>
            <div className={s.times}>
              {sameZone ? (
                <>
                  <p className={s.place}>You and Mangaluru, India</p>
                  <p className={s.clock}>{clock(HOME_ZONE, now)}</p>
                  <p className={s.zone}>Same time zone, IST. {day(HOME_ZONE, now)}</p>
                </>
              ) : (
                <>
                  <p className={s.place}>Your time</p>
                  <p className={s.clock}>{clock(zone, now)}</p>
                  <p className={s.zone}>
                    {zone.replaceAll("_", " ")}, {zoneName(zone, now)}
                  </p>
                  <p className={`${s.place} ${s.second}`}>Mangaluru, India</p>
                  <p className={s.clock}>{clock(HOME_ZONE, now)}</p>
                  <p className={s.zone}>IST, {day(HOME_ZONE, now)}</p>
                </>
              )}
            </div>
            <p className={s.status}>OPEN FOR ROLES &amp; BUILDS</p>
          </>
        )}
      </div>
    </div>
  );
}
