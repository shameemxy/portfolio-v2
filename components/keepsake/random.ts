export type Random = {
  next: () => number;
  range: (from: number, to: number) => number;
  int: (from: number, to: number) => number;
  pick: <T>(items: readonly T[]) => T;
};

/**
 * A repeatable number stream for one part of the drawing.
 * Each label gets its own stream, so changing the stars can never change the crystal.
 */
export function stream(seed: string, label: string): Random {
  // xmur3 spreads the text over the state, sfc32 runs from there.
  const text = `${label}:${seed}`;
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  const mix = () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
  let a = mix();
  let b = mix();
  let c = mix();
  let d = mix();

  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();

  const range = (from: number, to: number) => from + (to - from) * next();
  const int = (from: number, to: number) => Math.floor(range(from, to + 1));
  return { next, range, int, pick: (items) => items[int(0, items.length - 1)] };
}
