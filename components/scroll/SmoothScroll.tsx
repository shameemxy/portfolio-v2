"use client";

import Lenis from "lenis";
import { useEffect, useRef } from "react";
import { getLenis, setLenis } from "./lenis";
import { whileMatches } from "./media";

/** Smooth wheel scrolling for mice, in-page links, and the thin depth line on the right edge. */
export function SmoothScroll() {
  const line = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const smooth = whileMatches("(pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({
        lerp: 0.12,
        prevent: (node) => Boolean(node.closest?.("dialog, [data-scroll-inside]")),
      });
      // Frames are asked for only while a scroll is in flight, so a page at rest does nothing.
      let frame = 0;
      const loop = (time: number) => {
        lenis.raf(time);
        frame = lenis.isScrolling ? requestAnimationFrame(loop) : 0;
      };
      const wake = () => {
        if (frame) return;
        // Resets the clock first, or the idle time would count as one huge step.
        lenis.raf(performance.now());
        frame = requestAnimationFrame(loop);
      };
      const scrollTo = lenis.scrollTo.bind(lenis);
      lenis.scrollTo = (...args: Parameters<typeof scrollTo>) => {
        wake();
        scrollTo(...args);
      };
      lenis.on("virtual-scroll", wake);
      setLenis(lenis);
      return () => {
        cancelAnimationFrame(frame);
        lenis.destroy();
        setLenis(null);
      };
    });

    const depth = whileMatches("(min-width: 1024px)", () => {
      const update = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (line.current) line.current.style.transform = `scaleY(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      };
      const resized = new ResizeObserver(update);
      resized.observe(document.body);
      window.addEventListener("scroll", update, { passive: true });
      return () => {
        resized.disconnect();
        window.removeEventListener("scroll", update);
      };
    });

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
      const hash = link?.hash;
      if (!hash || hash.startsWith("#project-")) return;
      const target = document.getElementById(hash.slice(1));
      const lenis = getLenis();
      if (!target || !lenis) return;
      e.preventDefault();
      history.pushState(null, "", hash);
      lenis.scrollTo(target, {
        duration: 1.1,
        onComplete: () => {
          if (!target.matches("a, button, input, [tabindex]")) target.tabIndex = -1;
          target.focus({ preventScroll: true });
        },
      });
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      smooth();
      depth();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 right-3 z-40 hidden w-px lg:block">
      <span ref={line} className="block h-full w-full origin-top bg-muted" style={{ transform: "scaleY(0)" }} />
    </div>
  );
}
