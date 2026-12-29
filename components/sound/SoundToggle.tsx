"use client";

import { useSyncExternalStore } from "react";
import { setSound, soundOn, subscribeSound } from "@/lib/sound";
import s from "./SoundToggle.module.css";

export function SoundToggle({ className = "", onEnable }: { className?: string; onEnable?: () => void }) {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => false);
  return (
    <button
      type="button"
      className={`${s.toggle} ${className}`}
      aria-pressed={on}
      data-no-skip
      onClick={() => {
        setSound(!on);
        if (!on) onEnable?.();
      }}
    >
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8h3l4-3.5v11L6 12H3z" />
          {on ? <path d="M13 7.5q2 2.5 0 5M15.5 5.5q3.5 4.500 0 9" /> : <path d="M13 8l4 4M17 8l-4 4" />}
        </g>
      </svg>
      <span>Sound</span>
    </button>
  );
}
