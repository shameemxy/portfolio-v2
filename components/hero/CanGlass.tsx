/**
 * The soda-can glass from the hero art, redrawn as lines.
 * Its 150 x 290 box matches x 522-672, y 208-498 of the 1280 x 717 image.
 */
export const INTERIOR =
  "M13 26 V34 Q13 41 9 47 Q5 53 5 62 V250 Q5 283 75 283 Q145 283 145 250 V62 Q145 53 141 47 Q137 41 137 34 V26 Z";

export function GlassOutline() {
  return (
    <g fill="none" stroke="var(--ink)" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="75" cy="21" rx="66.5" ry="19" strokeWidth="1.6" strokeOpacity="0.85" />
      <ellipse cx="75" cy="22" rx="60" ry="14.5" strokeWidth="0.8" strokeOpacity="0.4" />
      <path
        d="M8.5 21 V33 Q8.5 39 5 45 Q1 51 1 61 V250 Q1 288.5 75 288.5 Q149 288.5 149 250 V61 Q149 51 145 45 Q141.5 39 141.5 33 V21"
        strokeWidth="1.6"
        strokeOpacity="0.85"
      />
      <path d="M5 45 Q75 66 145 45" strokeWidth="0.8" strokeOpacity="0.28" />
      <path d="M7 252 Q14 277 75 277 Q136 277 143 252" strokeWidth="0.8" strokeOpacity="0.35" />
      <path d="M12 72 V226" strokeWidth="2.4" strokeOpacity="0.22" />
    </g>
  );
}
