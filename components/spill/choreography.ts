/**
 * Where everything is at a given scroll position. Pure functions of t (0 to 1), so scrolling back
 * replays the same path in reverse. Units are CSS pixels with y pointing up and 0,0 at the stage centre.
 */
export type Cell = { x: number; y: number; w: number; h: number };
export type Layout = {
  w: number;
  h: number;
  /** Floor line, right edge of the glass zone and glass height, measured from the top left of the stage. */
  floor: number;
  right: number;
  glass: number;
  cells: Cell[];
  /** Keeps landed cubes as cubes, for the still picture. */
  hold?: boolean;
};
export type Quat = [number, number, number, number];
export type CubePose = { pos: number[]; rot: Quat; half: number[]; flat: number; wet: number; reveal: number };
export type Pose = {
  glass: { pos: number[]; rot: Quat; k: number };
  level: number;
  stream: { from: number[]; drop: number; reach: number; flow: number };
  puddle: { right: number; left: number; amount: number };
  floor: number;
  cubes: CubePose[];
};

/** Glass drawn at 256 tall and 74 in radius, scaled by k. */
export const GLASS_H = 256;
export const GLASS_R = 74;
const CUBE = 21.5;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};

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
const slerp = (a: Quat, b: Quat, t: number): Quat => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d = Math.min(1, d * s);
  const th = Math.acos(d);
  const n = Math.sin(th);
  const wa = n < 1e-4 ? 1 - t : Math.sin((1 - t) * th) / n;
  const wb = (n < 1e-4 ? t : Math.sin(t * th) / n) * s;
  return [0, 1, 2, 3].map((i) => a[i] * wa + b[i] * wb) as Quat;
};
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

/** Resting places inside the standing glass (from its base), and each cube's own flight. First out lands farthest. */
const cubes = [
  { at: [4, 176, 4], spin: [0.5, 0.7, 0.3], toss: 150, side: 52, turns: 2, yaw: 0.5, bounce: 50 },
  { at: [-25, 129, 13], spin: [0.2, -0.4, 0.5], toss: 95, side: -46, turns: 2, yaw: -0.42, bounce: 34 },
  { at: [24, 126, -14], spin: [-0.4, 0.3, 0.1], toss: 130, side: 66, turns: 2, yaw: 0.62, bounce: 44 },
  { at: [-23, 80, -16], spin: [0.3, 0.2, -0.3], toss: 70, side: -34, turns: 1, yaw: 0.3, bounce: 30 },
  { at: [25, 77, 12], spin: [0.1, -0.6, 0.2], toss: 90, side: 44, turns: 1, yaw: -0.55, bounce: 36 },
  { at: [-22, 31, 11], spin: [-0.2, 0.5, 0.1], toss: 48, side: -52, turns: 1, yaw: 0.45, bounce: 22 },
  { at: [25, 29, -12], spin: [0.2, 0.1, -0.1], toss: 34, side: 30, turns: 1, yaw: -0.35, bounce: 16 },
];

const release = (i: number) => 0.3 + i * 0.035;
const flight = (i: number) => 0.35 - i * 0.021;

function tilt(t: number) {
  const k = clamp((t - 0.02) / 0.4);
  const fall = (Math.PI / 2) * k * k * (0.72 + 0.28 * k);
  const settle = clamp((t - 0.42) / 0.09);
  return fall - Math.sin(settle * Math.PI) * 0.055 * (1 - settle * 0.4);
}

function glassAt(l: Layout, t: number) {
  const k = l.glass / GLASS_H;
  const a = tilt(t);
  const floor = l.h / 2 - l.floor;
  const half = (GLASS_H / 2) * k;
  const r = GLASS_R * k;
  const lean = a / (Math.PI / 2);
  // On a wet surface the centre drops almost straight down while the base slides out.
  const x = l.right - l.w / 2 - (r * Math.cos(a) + half * Math.sin(a));
  const rot = mul(axis(0, 1, 0, 0.36 * lean), axis(0, 0, 1, a));
  return { a, k, floor, half, r, pos: [x, floor + half * Math.cos(a) + r * Math.sin(a), 0], rot };
}

const inGlass = (g: ReturnType<typeof glassAt>, v: number[]) => {
  const p = rotate(g.rot, [v[0] * g.k, (v[1] - GLASS_H / 2) * g.k, v[2] * g.k]);
  return [p[0] + g.pos[0], p[1] + g.pos[1], p[2] + g.pos[2]];
};

export function poseAt(l: Layout, t: number): Pose {
  const g = glassAt(l, t);
  const { floor, k } = g;
  const cubeHalf = CUBE * k;

  const lip = Math.cos(g.a) * g.half - Math.sin(g.a) * 62 * k;
  const level = g.pos[1] + Math.max(-47 * k, Math.min(61 * k, lip - 2 * k));
  const from = inGlass(g, [-62, GLASS_H - 3, 0]);

  const right = g.pos[0] - g.half + 46 * k;
  const last = l.cells[0];
  const left = last.x - last.w / 2 - l.w / 2 + 26;

  return {
    glass: { pos: g.pos, rot: g.rot, k },
    level,
    floor,
    stream: {
      from,
      drop: Math.max(1, from[1] - floor),
      reach: 34 * k + Math.sin(g.a) * 46 * k,
      flow: smooth(0.55, 0.85, g.a) * (1 - smooth(0.4, 0.47, t)),
    },
    puddle: { right, left, amount: smooth(0.265, 0.72, t) },
    cubes: l.cells.map((cell, i) => {
      const c = cubes[i];
      const start = release(i);
      const own = mul(mul(axis(0, 1, 0, c.spin[1]), axis(0, 0, 1, c.spin[2])), axis(1, 0, 0, c.spin[0]));
      const cellX = cell.x - l.w / 2;
      const slide = smooth(start - 0.085, start, t);
      const mouth = [c.at[0] * 0.35, GLASS_H + 14, c.at[2] * 0.4];

      if (t <= start) {
        const local = c.at.map((v, n) => mix(v, mouth[n], slide * slide));
        return { pos: inGlass(g, local), rot: mul(g.rot, own), half: [cubeHalf, cubeHalf, cubeHalf], flat: 0, wet: 1 - slide * 0.5, reveal: 0 };
      }

      const g0 = glassAt(l, start);
      const p0 = inGlass(g0, mouth);
      const q0 = mul(g0.rot, own);
      const u = clamp((t - start) / flight(i));
      const along = 1 - (1 - u) ** 1.75;
      const rest = axis(0, 1, 0, c.yaw);
      let rot = mul(axis(0, 0, 1, Math.PI * 2 * c.turns * along), slerp(q0, rest, along));

      // First arc from the rim, then two shorter hops.
      let lift = 0;
      const first = 0.52;
      const second = 0.82;
      const m0 = toMatrix(rot);
      const reach = cubeHalf * (Math.abs(m0[3]) + Math.abs(m0[4]) + Math.abs(m0[5]));
      if (u < first) {
        const s = u / first;
        const h0 = p0[1] - floor - cubeHalf;
        const v0 = c.toss * k;
        lift = h0 + v0 * s - (h0 + v0) * s * s;
      } else if (u < second) {
        const s = (u - first) / (second - first);
        lift = c.bounce * k * 4 * s * (1 - s);
      } else {
        const s = (u - second) / (1 - second);
        lift = c.bounce * 0.24 * k * 4 * s * (1 - s);
      }
      const touch = u < first ? mix(cubeHalf, reach, smooth(0.2, 0.95, u / first)) : reach;
      let pos = [mix(p0[0], cellX, along), floor + touch + lift, p0[2] * (1 - along) + Math.sin(along * Math.PI) * c.side * k + (l.hold ? c.side * 1.15 * k * along : 0)];
      let half = [cubeHalf, cubeHalf, cubeHalf];

      const land = start + flight(i);
      const grow = l.hold ? 0 : smooth(land + 0.004, land + 0.12, t);
      if (grow > 0) {
        rot = axis(0, 1, 0, c.yaw * (1 - smooth(0, 0.7, grow)));
        half = [mix(cubeHalf, cell.w / 2, grow), mix(cubeHalf, cell.h / 2, grow), mix(cubeHalf, 2, grow)];
        pos = [cellX, mix(floor + cubeHalf, l.h / 2 - cell.y, grow), -mix(0, half[2], grow)];
      }
      return { pos, rot, half, flat: smooth(0.25, 0.95, grow), wet: 0.5 * (1 - along) ** 2, reveal: smooth(0.86, 1, grow) };
    }),
  };
}
