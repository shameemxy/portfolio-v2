import { stream, type Random } from "./random";

export type Vec = [number, number, number];
export type Point = [number, number];

export type Facet = {
  points: Point[];
  area: number;
  /** 0 is unlit, 1 is a full highlight. */
  tone: number;
  mojito: boolean;
};
export type Solid = { back: Facet[]; front: Facet[]; rim: [Point, Point][] };
export type Crystal = { form: string; solids: Solid[]; bounds: { left: number; right: number; top: number; bottom: number } };

type Face = { corners: Vec[]; normal: Vec };
type Ring = { y: number; r: number; half?: boolean; tilt?: number };
type Shape = {
  sides: number;
  radius: number;
  /** Depth against width. Low values make a blade. */
  depth?: number;
  rings: Ring[];
  /** A tip closes that end in a point; without one the end is a flat cut. */
  top?: Vec;
  bottom?: Vec;
};

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => scale(a, 1 / (Math.hypot(...a) || 1));
const mean = (points: Vec[]): Vec => scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
const between = (a: Vec, b: Vec, t: number): Vec => add(a, scale(sub(b, a), t));

/** Upper left, in front of the crystal. The only light in the scene. */
const LIGHT = unit([-0.56, 0.62, 0.55]);
const HALF = unit(add(LIGHT, [0, 0, 1]));

function newell(corners: Vec[]): Vec {
  const n: Vec = [0, 0, 0];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return unit(n);
}

function build(random: Random, shape: Shape): Face[] {
  const { sides, radius, depth = 1, rings } = shape;
  const turn = (Math.PI * 2) / sides;
  const angles = Array.from({ length: sides }, (_, j) => (j + random.range(-0.2, 0.2)) * turn);
  const radii = Array.from({ length: sides }, () => radius * random.range(0.8, 1.14));
  const lean = random.range(0, Math.PI * 2);

  const loops = rings.map(({ y, r, half, tilt = 0 }) =>
    angles.map((angle, j): Vec => {
      const following = j === sides - 1 ? angles[0] + Math.PI * 2 : angles[j + 1];
      const at = half ? (angle + following) / 2 : angle;
      const reach = r * (half ? (radii[j] + radii[(j + 1) % sides]) / 2 : radii[j]);
      return [Math.cos(at) * reach, y + tilt * Math.cos(at - lean), Math.sin(at) * reach * depth];
    }),
  );

  const outlines: Vec[][] = [];
  for (let k = 0; k < loops.length - 1; k++) {
    const [low, high] = [loops[k], loops[k + 1]];
    const lowHalf = Boolean(rings[k].half);
    const highHalf = Boolean(rings[k + 1].half);
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      if (lowHalf === highHalf) outlines.push([low[j], low[n], high[n], high[j]]);
      else if (highHalf) outlines.push([low[j], low[n], high[j]], [high[j], low[n], high[n]]);
      else outlines.push([low[j], high[n], high[j]], [low[j], low[n], high[n]]);
    }
  }
  const cap = (loop: Vec[], tip?: Vec) => {
    if (tip) loop.forEach((corner, j) => outlines.push([corner, loop[(j + 1) % sides], tip]));
    else outlines.push(loop);
  };
  cap(loops[0], shape.bottom);
  cap(loops[loops.length - 1], shape.top);

  const middle = mean(loops.flat());
  return outlines.map((corners) => {
    const normal = newell(corners);
    return { corners, normal: dot(normal, sub(mean(corners), middle)) < 0 ? scale(normal, -1) : normal };
  });
}

/** Cuts a big face the way a cutter would: straight lines, each part tipped a little differently. */
function cut(random: Random, face: Face, minArea: number, depth: number): Face[] {
  const { corners, normal } = face;
  if (depth === 0 || corners.length > 4 || area3(corners) < minArea || random.next() < 0.18) return [face];
  const tip = (): Vec => unit(add(normal, [random.range(-0.2, 0.2), random.range(-0.2, 0.2), random.range(-0.2, 0.2)]));

  let parts: Vec[][];
  if (corners.length === 4) {
    const [a, b, c, d] = corners;
    const p = between(a, d, random.range(0.22, 0.78));
    const q = between(b, c, random.range(0.22, 0.78));
    parts = [
      [a, b, q, p],
      [p, q, c, d],
    ];
  } else {
    const start = random.int(0, 2);
    const [a, b, c] = [corners[start], corners[(start + 1) % 3], corners[(start + 2) % 3]];
    const p = between(b, c, random.range(0.3, 0.7));
    parts = [
      [a, b, p],
      [a, p, c],
    ];
  }
  return parts.flatMap((part) => cut(random, { corners: part, normal: tip() }, minArea, depth - 1));
}

function area3(corners: Vec[]): number {
  let total = 0;
  for (let i = 1; i < corners.length - 1; i++) {
    const a = sub(corners[i], corners[0]);
    const b = sub(corners[i + 1], corners[0]);
    total += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2;
  }
  return total;
}

function area2(points: Point[]): number {
  return Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return sum + x * ny - nx * y;
    }, 0) / 2,
  );
}

type Placed = { shape: Shape; roll?: number; pitch?: number; move?: Vec };

const FORMS: { name: string; make: (random: Random) => Placed[] }[] = [
  {
    name: "Single point",
    make: (random) => [
      {
        shape: {
          sides: random.int(5, 7),
          radius: random.range(0.42, 0.56),
          rings: [
            { y: -1.05, r: random.range(0.55, 0.8), tilt: 0.12 },
            { y: -0.86, r: 1 },
            { y: random.range(0.2, 0.5), r: random.range(0.84, 0.98), tilt: random.range(0.08, 0.26) },
          ],
          top: [random.range(-0.2, 0.2), random.range(1.05, 1.3), random.range(-0.1, 0.1)],
        },
      },
    ],
  },
  {
    name: "Double point",
    make: (random) => [
      {
        shape: {
          sides: random.int(5, 8),
          radius: random.range(0.5, 0.68),
          rings: [
            { y: random.range(-0.62, -0.38), r: random.range(0.8, 0.96), tilt: random.range(0.04, 0.2) },
            { y: random.range(0.16, 0.46), r: 1, tilt: random.range(0.04, 0.22) },
          ],
          bottom: [random.range(-0.16, 0.16), random.range(-1.35, -1.1), 0],
          top: [random.range(-0.16, 0.16), random.range(1.1, 1.35), 0],
        },
      },
    ],
  },
  {
    name: "Blade",
    make: (random) => {
      const side = random.pick([-1, 1]);
      return [
        {
          shape: {
            sides: random.int(5, 7),
            radius: random.range(0.56, 0.72),
            depth: 0.46,
            rings: [
              { y: random.range(-0.72, -0.5), r: random.range(0.5, 0.7), tilt: 0.18 },
              { y: random.range(-0.12, 0.08), r: 1, half: true, tilt: 0.12 },
              { y: random.range(0.44, 0.66), r: random.range(0.62, 0.8), tilt: 0.2 },
            ],
            bottom: [side * random.range(0.1, 0.34), -1.3, 0],
            top: [-side * random.range(0.14, 0.42), 1.38, 0],
          },
        },
      ];
    },
  },
  {
    name: "Crossed twin",
    make: (random) => {
      const roll = random.range(0.42, 0.72);
      const side = random.pick([-1, 1]);
      const point = (size: number): Shape => ({
        sides: random.int(5, 6),
        radius: 0.4 * size,
        rings: [
          { y: -0.62 * size, r: 0.88, tilt: 0.1 },
          { y: 0.6 * size, r: 1, tilt: 0.14 },
        ],
        bottom: [0, -1.2 * size, 0],
        top: [random.range(-0.1, 0.1), 1.24 * size, 0],
      });
      return [
        { shape: point(random.range(0.78, 0.9)), roll: side * roll, move: [0, random.range(-0.1, 0.12), -0.5] },
        { shape: point(1), roll: -side * roll * random.range(0.3, 0.55), move: [0, 0, 0.5] },
      ];
    },
  },
  {
    name: "Cluster",
    make: (random) => {
      const spike = (length: number, radius: number): Shape => ({
        sides: random.int(5, 6),
        radius,
        rings: [
          { y: 0, r: 0.72 },
          { y: 0.16, r: 1 },
          { y: length * random.range(0.6, 0.74), r: 0.92, tilt: random.range(0.04, 0.14) },
        ],
        top: [random.range(-0.08, 0.08), length, 0],
      });
      const count = random.int(3, 5);
      const small = Array.from({ length: count }, (_, i): Placed => {
        const spread = ((i + 0.5) / count) * 2 - 1 + random.range(-0.14, 0.14);
        return {
          shape: spike(random.range(1, 1.62), random.range(0.2, 0.3)),
          roll: -spread * random.range(0.62, 0.92),
          pitch: random.range(-0.2, 0.2),
          move: [spread * 0.32, -1 + random.range(-0.05, 0.05), i % 2 ? 0.7 : -0.7],
        };
      });
      return [...small, { shape: spike(2.3, random.range(0.34, 0.42)), roll: random.range(-0.12, 0.12), move: [0, -1.1, 0] }];
    },
  },
  {
    name: "Drop cut",
    make: (random) => [
      {
        shape: {
          sides: random.int(6, 9),
          radius: random.range(0.76, 0.9),
          rings: [
            { y: -0.5, r: random.range(0.52, 0.66), half: true },
            { y: random.range(0, 0.14), r: 1 },
            { y: random.range(0.44, 0.56), r: random.range(0.68, 0.8), half: true },
            { y: random.range(0.7, 0.8), r: random.range(0.3, 0.44) },
          ],
          bottom: [random.range(-0.1, 0.1), random.range(-1.4, -1.2), 0],
        },
      },
    ],
  },
];

function rotate([x, y, z]: Vec, yaw: number, pitch: number, roll: number): Vec {
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
  const z1 = z * Math.cos(yaw) - x * Math.sin(yaw);
  const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = z1 * Math.cos(pitch) + y * Math.sin(pitch);
  return [x1 * Math.cos(roll) - y2 * Math.sin(roll), x1 * Math.sin(roll) + y2 * Math.cos(roll), z2];
}

/** Satin metal: a broad body tone, one soft highlight, and a little light back off the ground. */
function shade(normal: Vec): number {
  const diffuse = Math.max(0, dot(normal, LIGHT));
  const highlight = Math.max(0, dot(normal, HALF)) ** 22;
  const bounce = Math.max(0, -normal[1]) * 0.16;
  return Math.min(1, 0.07 + 0.62 * diffuse ** 1.5 + 0.5 * highlight + bounce);
}

/** Everything about the crystal comes from the seed, fitted into a box centred on `centre`. */
export function growCrystal(seed: string, centre: Point, width: number, height: number): Crystal {
  const random = stream(seed, "crystal");
  const form = random.pick(FORMS);
  const yaw = random.range(0, Math.PI * 2);
  const pitch = random.range(-0.18, 0.34);
  const roll = random.range(-0.3, 0.3) * (form.name === "Cluster" ? 0.3 : 1);

  const placed = form.make(random).map(({ shape, roll: ownRoll = 0, pitch: ownPitch = 0, move = [0, 0, 0] }) => {
    const place = (v: Vec) => rotate(v, yaw, ownPitch, ownRoll);
    const view = (v: Vec) => rotate(v, 0, pitch, roll);
    const faces = build(random, shape).map(
      ({ corners, normal }): Face => ({
        corners: corners.map((corner) => view(add(place(corner), move))),
        normal: view(place(normal)),
      }),
    );
    return { faces, depth: move[2] };
  });
  placed.sort((a, b) => a.depth - b.depth);

  const every = placed.flatMap(({ faces }) => faces.flatMap(({ corners }) => corners));
  const xs = every.map((v) => v[0]);
  const ys = every.map((v) => v[1]);
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const zoom = Math.min(width / (right - left), height / (high - low));
  const flat = ([x, y]: Vec): Point => [
    centre[0] + (x - (left + right) / 2) * zoom,
    centre[1] - (y - (low + high) / 2) * zoom,
  ];

  const solids = placed.map(({ faces }): Solid => {
    const facet = ({ corners, normal }: Face, flip: number): Facet => {
      const points = corners.map(flat);
      return { points, area: area2(points), tone: shade(scale(normal, flip)), mojito: false };
    };
    const nearer = (a: Face, b: Face) => mean(a.corners)[2] - mean(b.corners)[2];
    const facing = faces.filter((face) => face.normal[2] > 0).sort(nearer);
    const hidden = faces.filter((face) => face.normal[2] <= 0).sort(nearer);

    // An edge used by exactly one visible face lies on the silhouette.
    const edges = new Map<string, { line: [Point, Point]; uses: number }>();
    for (const { corners } of facing) {
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length];
        const key = [a, b].map((v) => v.map((n) => n.toFixed(5)).join()).sort().join("|");
        const known = edges.get(key);
        if (known) known.uses++;
        else edges.set(key, { line: [flat(a), flat(b)], uses: 1 });
      });
    }
    return {
      back: hidden.map((face) => facet(face, -1)),
      front: facing.flatMap((face) => cut(random, face, 0.09, 2)).map((face) => facet(face, 1)),
      rim: [...edges.values()].filter(({ uses }) => uses === 1).map(({ line }) => line),
    };
  });

  const total = solids.reduce((sum, solid) => sum + solid.front.reduce((s, f) => s + f.area, 0), 0);
  const visible = solids.flatMap((solid) => solid.front);
  const suited = visible.filter((f) => f.area > total * 0.008 && f.area < total * 0.06 && f.tone > 0.12);
  const pool = suited.length >= 3 ? suited : visible;
  for (let left = random.int(2, 4); left > 0 && pool.length > 0; left--) {
    pool.splice(random.int(0, pool.length - 1), 1)[0].mojito = true;
  }

  const [w, h] = [((right - left) * zoom) / 2, ((high - low) * zoom) / 2];
  return {
    form: form.name,
    solids,
    bounds: { left: centre[0] - w, right: centre[0] + w, top: centre[1] - h, bottom: centre[1] + h },
  };
}
