/**
 * Where everything is at a given scroll position. Pure functions of t (0 to 1), so scrolling back
 * replays the same path in reverse. Units are CSS pixels with y pointing up and 0,0 at the stage centre.
 */
export type Box = { x: number; y: number; w: number; h: number };
/** Boxes are measured from the top left of the stage, centre and size. */
export type Layout = { w: number; h: number; hero: Box; cells: Box[] };
export type Quat = [number, number, number, number];
export type CubePose = { pos: number[]; rot: Quat; half: number[]; flat: number; alpha: number; reveal: number; inside: boolean };
export type Pose = {
  glass: { pos: number[]; rot: Quat; k: number; alpha: number };
  level: number;
  stream: { from: number[]; drop: number; reach: number; flow: number; foot: boolean };
  cubes: CubePose[];
};

/** Glass drawn at 256 tall and 74 in radius, scaled by k. */
export const GLASS_H = 256;
export const GLASS_R = 74;
export const POUR_AT = 0.17;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/** The parts of the dive that are plain page layers rather than WebGL. */
export function scene2d(t: number) {
  return {
    /** Headline and markers lifting away. */
    lift: smooth(0.01, 0.2, t),
    /** The room going dark around the glass. */
    dim: smooth(0.05, 0.22, t),
    /** The drink leaving the photograph. */
    gone: smooth(0.06, 0.12, t),
    /** The waterline as a fraction of the stage height from its top. */
    water: mix(1.06, -0.16, smooth(0.2, 0.5, t)),
    rays: smooth(0.4, 0.6, t),
    heading: smooth(0.66, 0.8, t),
  };
}

export const flatten = (i: number, t: number) => smooth(0.66 + i * 0.028, 0.8 + i * 0.028, t);
export const revealAt = (i: number, t: number) => smooth(0.72, 1, flatten(i, t));

const axis = (x: number, y: number, z: number, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
};
const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** Row-major rotation matrix. */
export const toMatrix = ([x, y, z, w]: Quat) => [
  1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
  2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
  2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
];
const rotate = (q: Quat, v: number[]) => {
  const m = toMatrix(q);
  return [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]);
};

/** Each cube: where it rests in the glass, where it first sinks to (fractions of the stage) and how it tumbles. */
const cubes = [
  { at: [4, 176, 4], sink: [-0.2, -0.24], turn: [1.2, 1.9, 0.6], rest: [0.5, 0.75] },
  { at: [-25, 129, 13], sink: [-0.02, -0.31], turn: [-0.8, 1.4, 1.1], rest: [0.42, -0.6] },
  { at: [24, 126, -14], sink: [0.11, -0.17], turn: [1.5, -1.0, 0.4], rest: [0.6, 0.45] },
  { at: [-23, 80, -16], sink: [-0.13, -0.05], turn: [0.7, -1.7, -0.9], rest: [0.35, -0.85] },
  { at: [25, 77, 12], sink: [0.2, -0.33], turn: [-1.3, 0.9, -0.5], rest: [0.55, 0.6] },
  { at: [-22, 31, 11], sink: [0.04, -0.1], turn: [1.0, 1.1, -1.2], rest: [0.45, -0.4] },
  { at: [25, 29, -12], sink: [0.26, -0.08], turn: [-1.1, -1.3, 0.8], rest: [0.5, 0.9] },
];

function glassAt(l: Layout, t: number) {
  const k0 = l.hero.h / GLASS_H;
  const go = smooth(0.08, 0.3, t);
  const leave = smooth(0.31, 0.39, t);
  const k = k0 * mix(1, 0.9, go);
  const x = l.hero.x - l.w / 2 - go * l.w * 0.1;
  const y = l.h / 2 - l.hero.y + go * l.h * 0.11 + leave * l.h * 0.16;
  // It tips to the left and keeps going until it is past level.
  const tip = smooth(0.09, 0.3, t) * 1.86;
  const rot = mul(axis(0, 1, 0, -0.3 * go), axis(0, 0, 1, tip));
  return { k, pos: [x, y, 0], rot, tip, alpha: smooth(0.05, 0.1, t) * (1 - leave) };
}

const inGlass = (g: ReturnType<typeof glassAt>, v: number[]) => {
  const p = rotate(g.rot, [v[0] * g.k, (v[1] - GLASS_H / 2) * g.k, v[2] * g.k]);
  return [p[0] + g.pos[0], p[1] + g.pos[1], p[2] + g.pos[2]];
};

export function poseAt(l: Layout, t: number): Pose {
  const g = glassAt(l, t);
  const { k } = g;
  const from = inGlass(g, [-62, GLASS_H - 3, 0]);
  // The surface stays level with the world while the glass turns, and runs out through the lip.
  const lip = from[1] - g.pos[1];
  const drained = smooth(0.16, 0.34, t);
  const level = g.pos[1] + mix(Math.min(62 * k, lip + 2 * k), -70 * k, drained);
  // The pour stops on the surface of the water, not at the foot of the screen.
  const surface = l.h / 2 - scene2d(t).water * l.h - 40;
  const big = Math.min(l.h * 0.075, l.w * 0.05);

  return {
    glass: { pos: g.pos, rot: g.rot, k, alpha: g.alpha },
    level,
    stream: {
      from,
      drop: Math.max(1, from[1] - Math.max(surface, -l.h / 2)),
      foot: surface > -l.h / 2 && surface < from[1],
      reach: 26 * k + Math.sin(g.tip) * 34 * k,
      flow: smooth(POUR_AT, POUR_AT + 0.04, t) * (1 - smooth(0.31, 0.36, t)),
    },
    cubes: l.cells.map((cell, i) => {
      const c = cubes[i];
      const start = POUR_AT + i * 0.02;
      const g0 = glassAt(l, Math.min(t, start));
      const slide = smooth(start - 0.08, start, t);
      const inside = inGlass(g0, c.at.map((v, n) => mix(v, [0, GLASS_H + 10, 0][n], slide * slide)));

      const u = clamp((t - start) / (0.44 - start * 0.4));
      const sink = [c.sink[0] * l.w, c.sink[1] * l.h, ((i % 3) - 1) * 70];
      const grid = smooth(0.45 + i * 0.01, 0.63 + i * 0.01, t);
      const cellX = cell.x - l.w / 2;
      const cellY = l.h / 2 - cell.y;
      const grow = flatten(i, t);

      // Out of the glass: across steadily, down faster and faster, then braked by the water.
      const fall = u < 0.55 ? (u / 0.55) ** 2 * 0.8 : 0.8 + 0.2 * (1 - (1 - (u - 0.55) / 0.45) ** 2);
      let pos = [mix(inside[0], sink[0], u), mix(inside[1], sink[1], fall), mix(inside[2], sink[2], u)];
      const bob = Math.sin(t * 17 + i * 1.9) * l.h * 0.012 * (1 - grow);
      pos = [mix(pos[0], cellX, grid), mix(pos[1], cellY, grid) + bob * u, mix(pos[2], 0, grid)];

      const small = 23 * k;
      const size = mix(small, big, smooth(0, 0.8, u));
      // Tumbles with the scroll, eases into a three-quarter view, then squares up as it flattens.
      const spin = smooth(start, 0.7, t);
      const loose = mul(mul(axis(0, 1, 0, c.turn[1] * 3 * spin), axis(1, 0, 0, c.turn[0] * 2 * spin)), axis(0, 0, 1, c.turn[2] * 2 * spin));
      const posed = mul(axis(1, 0, 0, c.rest[0]), axis(0, 1, 0, c.rest[1]));
      const settle = smooth(0.52, 0.68, t);
      const blend = (a: Quat, b: Quat, m: number): Quat => {
        const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
        const q = a.map((v, n) => mix(v, b[n] * sign, m));
        const len = Math.hypot(...q) || 1;
        return q.map((v) => v / len) as Quat;
      };
      let rot = blend(t < start ? mul(g0.rot, loose) : blend(g0.rot, loose, smooth(0, 0.35, u)), posed, settle);
      rot = blend(rot, [0, 0, 0, 1], smooth(0, 0.65, grow));
      const half = [mix(size, cell.w / 2, grow), mix(size, cell.h / 2, grow), mix(size, 3, grow)];
      pos[2] -= mix(0, half[2], grow);

      const reveal = revealAt(i, t);
      const alpha = (t < start ? g.alpha * 0.8 : smooth(0.05, 0.1, t)) * (1 - reveal);
      return { pos, rot, half, flat: smooth(0.2, 0.95, grow), alpha, reveal, inside: t < start };
    }),
  };
}
