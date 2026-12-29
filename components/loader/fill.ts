/**
 * The pour as CSS keyframes, so it runs from first paint and never waits for hydration.
 * Heights are in the glass's own 150 x 280 box. It starts slowly and hurries at the end.
 */
export const FILL_MS = 1200;

const START = 262;
const END = 34;
const STEPS = 30;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const filled = (t: number) => clamp((t - 0.07) / 0.87) ** 1.75;

function frames() {
  const level: string[] = [];
  const count: string[] = [];
  const surface: string[] = [];
  const stream: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const at = `${((i / STEPS) * 100).toFixed(2)}%`;
    const p = filled(t);
    const y = START + (END - START) * p;
    // The surface rocks while the stream lands on it and settles as the glass fills.
    const rough = Math.sin(Math.PI * clamp(p * 1.05)) * (1 - p * 0.5);
    const tilt = Math.sin(t * 23) * 7 * rough;
    const points = Array.from({ length: 9 }, (_, k) => {
      const x = (k / 8) * 150;
      const wave = Math.sin(k * 1.7 + t * 31) * 4 * rough;
      return `${x.toFixed(1)}px ${(y + (x / 150 - 0.5) * tilt * 2 + wave).toFixed(1)}px`;
    });
    level.push(`${at}{clip-path:polygon(${points.join(",")},150px 282px,0px 282px)}`);
    count.push(`${at}{--fill:${Math.round(p * 100)}}`);
    surface.push(`${at}{transform:translateY(${y.toFixed(1)}px) rotate(${(tilt * 0.75).toFixed(2)}deg);opacity:${p > 0.015 && p < 0.985 ? 1 : 0}}`);
    const width = t < 0.04 ? 0 : t < 0.72 ? 1 : clamp(1 - (t - 0.72) / 0.17);
    stream.push(`${at}{height:calc(50vh + ${(t < 0.1 ? (t / 0.1) * START : y).toFixed(1)}px);transform:rotate(${(5 + Math.sin(t * 17) * 0.7).toFixed(2)}deg) scaleX(${width.toFixed(2)})}`);
  }
  return `@keyframes sm-level{${level.join("")}}@keyframes sm-count{${count.join("")}}@keyframes sm-surface{${surface.join("")}}@keyframes sm-stream{${stream.join("")}}`;
}

export const fillKeyframes = frames();
