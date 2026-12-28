"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { placeLabel, serialLabel, useVisitor } from "@/hooks/useVisitor";
import { composeOutline, composePass, HEIGHT, WIDTH, type PassFonts } from "./pass";
import s from "./keepsake.module.css";

const REMEMBER = "keepsake-seed";
const REVEAL_MS = 1100;

async function loadFonts(): Promise<PassFonts> {
  const root = getComputedStyle(document.documentElement);
  const family = (name: string, fallback: string) =>
    [root.getPropertyValue(name).trim(), fallback].filter(Boolean).join(", ");
  const fonts = {
    display: family("--font-display", "sans-serif"),
    body: family("--font-body", "sans-serif"),
    mono: family("--font-mono", "monospace"),
    dot: family("--font-dot", "monospace"),
  };
  // Canvas text never triggers a font download by itself, so ask for each one first.
  await Promise.allSettled([
    document.fonts.load(`700 40px ${fonts.display}`),
    document.fonts.load(`400 34px ${fonts.body}`),
    document.fonts.load(`500 30px ${fonts.body}`),
    document.fonts.load(`400 22px ${fonts.mono}`),
    document.fonts.load(`500 25px ${fonts.mono}`),
    document.fonts.load(`800 176px ${fonts.dot}`, "#0123456789"),
  ]);
  await document.fonts.ready;
  return fonts;
}

function remembered(seed: string): boolean {
  try {
    return localStorage.getItem(REMEMBER) === seed;
  } catch {
    return false;
  }
}

export function Keepsake() {
  const { status, visitor, retry } = useVisitor();
  const canvas = useRef<HTMLCanvasElement>(null);
  const reveal = useRef(false);
  const [asked, setAsked] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [problem, setProblem] = useState("");

  const made = asked || (visitor !== null && remembered(visitor.seed));
  const serial = visitor ? serialLabel(visitor.serial) : "";
  const place = visitor ? placeLabel(visitor) : "";

  const alt = useMemo(() => {
    if (!visitor) return "";
    if (!made) return "An uncut crystal, shown as outlines only, waiting to be generated.";
    const { form, stars } = composePass({ seed: visitor.seed, serial, place }, { display: "", body: "", mono: "", dot: "" });
    const names = stars.map((star) => star.name.toLowerCase()).join(", ");
    return `Keepsake pass ${serial}${place && ` for a visitor from ${place}`}. A faceted chrome crystal, ${form.toLowerCase()} form, with a few green facets, circled by an orbit line. Marked stars: ${names}.`;
  }, [visitor, made, serial, place]);

  useEffect(() => {
    // This option draws on the CPU. Graphics cards round text edges differently from one run to the next.
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!visitor || !ctx) return;
    let frame = 0;
    let stopped = false;

    void loadFonts().then((fonts) => {
      if (stopped) return;
      const steps = made ? composePass({ seed: visitor.seed, serial, place }, fonts).steps : composeOutline(visitor.seed);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let next = 0;
      const drawUpTo = (end: number) => {
        while (next < end) steps[next++](ctx);
      };
      const finish = () => {
        drawUpTo(steps.length);
        reveal.current = false;
        setDrawn(made);
      };
      if (!reveal.current || still) return finish();

      let start = 0;
      const tick = (now: number) => {
        start ||= now;
        const progress = Math.min(1, (now - start) / REVEAL_MS);
        if (progress === 1) return finish();
        drawUpTo(Math.max(3, Math.floor((1 - (1 - progress) ** 1.6) * steps.length)));
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [visitor, made, serial, place]);

  function generate() {
    if (!visitor) return;
    reveal.current = true;
    setAsked(true);
    try {
      localStorage.setItem(REMEMBER, visitor.seed);
    } catch {
      // Private windows can refuse storage. The shard still draws, and stays the same next time.
    }
  }

  function download() {
    if (!drawn) return;
    canvas.current?.toBlob((blob) => {
      if (!blob) return setProblem("The image could not be saved. Try again.");
      setProblem("");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `shameem-keepsake-${serial.slice(1)}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }, "image/png");
  }

  return (
    <section id="keepsake" className={s.section} aria-labelledby="keepsake-title">
      <div className={`wrap ${s.grid}`}>
        <div className={s.text}>
          <h2 id="keepsake-title" className="section-title" tabIndex={-1}>
            Take a shard with you
          </h2>
          <p>
            Every visitor gets one chrome crystal with its own shape, facets and stars. It is drawn from your visitor
            ID, so it is the same one each time you come back.
          </p>
          {status === "unavailable" ? (
            <>
              <p role="status">The visitor service isn&apos;t answering, so there is no number to draw your shard from.</p>
              <button type="button" className="btn btn-line" onClick={retry}>
                Try again
              </button>
            </>
          ) : made ? (
            <button type="button" className="btn btn-primary" onClick={download} aria-disabled={!drawn || undefined}>
              Download PNG
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={generate} disabled={status === "loading"}>
              Generate Your Keepsake
            </button>
          )}
          <p role="status" className={s.status}>
            {problem || (drawn ? `Shard ${serial} is yours.` : "")}
          </p>
        </div>

        <div className={`pixel-corners ${s.pass}`}>
          <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label={alt || "Your shard will appear here."} />
        </div>
      </div>
    </section>
  );
}
