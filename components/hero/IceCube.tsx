/** Matte ice cube drawn as six flat facets. Each variant moves the corners a little so no two match. */
const jitter = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [2, -1, -2, 1, 1, 2, 2, -1],
  [-3, 1, 1, -2, 2, 0, -2, 2],
  [1, 2, -1, 2, -2, -1, 3, 0],
  [-1, -1, 2, 0, 0, 2, -3, -2],
  [3, 0, 0, 2, -1, 1, 1, 3],
  [-2, 2, -2, -1, 2, -2, 0, -3],
];

export function IceCube({ variant = 0, className }: { variant?: number; className?: string }) {
  const j = jitter[variant % jitter.length];
  const top = [32 + j[0], 5 + j[1]];
  const ur = [57 + j[2], 19 + j[3]];
  const lr = [56, 46 + j[4]];
  const bottom = [32 + j[5], 60];
  const ll = [7, 45 - j[4]];
  const ul = [7 - j[2] / 2, 19];
  const mid = [32 + j[6], 33 + j[7]];
  const p = (...pts: number[][]) => pts.map((q) => q.join(",")).join(" ");
  const facet = (pts: string, fill: string) => <polygon points={pts} style={{ fill }} />;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <g strokeLinejoin="round" style={{ stroke: "color-mix(in srgb, var(--line) 72%, var(--ink))" }} strokeWidth="0.9">
        {facet(p(top, ur, mid), "color-mix(in srgb, var(--line) 70%, var(--ink))")}
        {facet(p(top, mid, ul), "color-mix(in srgb, var(--line) 86%, var(--ink))")}
        {facet(p(ul, mid, ll), "var(--line)")}
        {facet(p(mid, bottom, ll), "color-mix(in srgb, var(--elevated) 84%, var(--mojito))")}
        {facet(p(mid, ur, lr), "var(--elevated)")}
        {facet(p(mid, lr, bottom), "color-mix(in srgb, var(--surface) 86%, var(--mojito))")}
      </g>
    </svg>
  );
}
