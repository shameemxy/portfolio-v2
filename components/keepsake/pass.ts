import { growCrystal, type Facet, type Point } from "./crystal";
import { stream } from "./random";

export const WIDTH = 1200;
export const HEIGHT = 1600;
const CENTRE: Point = [600, 640];

export type PassFonts = { display: string; body: string; mono: string; dot: string };
export type PassData = { seed: string; serial: string; place: string };
export type Step = (ctx: CanvasRenderingContext2D) => void;
export type Pass = { steps: Step[]; form: string; stars: Star[] };
export type Star = { name: string; ra: string; dec: string; at: Point; side: "left" | "right"; size: number };

const INK = "#EEF2F0";
const MUTED = "#8E9B95";
const VOID = "#050709";
const NOTE = "Thanks for stopping by. This shard is yours alone; come back and it will be the same one.";

// Ice, rock and mineral names.
const NAMES =
  "RIME FIRN MICA BERYL OPAL HALITE GARNET SPINEL QUARTZ FLINT GALENA PYRITE TOPAZ ZIRCON AGATE JASPER ONYX OLIVINE FELDSPAR GYPSUM BASALT HEMATITE CITRINE KYANITE EUCLASE SELENITE CELESTINE FLUORITE APATITE CALCITE GRAUPEL SERAC FRAZIL VERGLAS MORAINE CIRQUE TARN OBSIDIAN".split(
    " ",
  );

/** Canvas settings outlive a drawing, so each step starts clean. Otherwise a redraw could differ. */
const isolated =
  (step: Step): Step =>
  (ctx) => {
    ctx.save();
    step(ctx);
    ctx.restore();
  };

type Ramp = [number, [number, number, number]][];
const CHROME: Ramp = [
  [0, [9, 13, 16]],
  [0.22, [36, 45, 51]],
  [0.48, [98, 110, 117]],
  [0.74, [176, 187, 191]],
  [1, [242, 246, 245]],
];
const MOJITO: Ramp = [
  [0, [14, 38, 14]],
  [0.35, [46, 122, 40]],
  [0.65, [124, 255, 107]],
  [1, [206, 255, 198]],
];

function colour(ramp: Ramp, tone: number): string {
  const t = Math.min(1, Math.max(0, tone));
  const upper = Math.max(1, ramp.findIndex(([stop]) => stop >= t));
  const [[from, a], [to, b]] = [ramp[upper - 1], ramp[upper]];
  const k = (t - from) / (to - from);
  return `rgb(${a.map((channel, i) => Math.round(channel + (b[i] - channel) * k)).join(" ")})`;
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Adds every shape to one path, all wound the same way so overlaps never cancel out. */
function traceAll(ctx: CanvasRenderingContext2D, shapes: Point[][]) {
  ctx.beginPath();
  for (const shape of shapes) {
    const turn = shape.reduce((sum, [x, y], i) => {
      const [nx, ny] = shape[(i + 1) % shape.length];
      return sum + x * ny - nx * y;
    }, 0);
    (turn < 0 ? [...shape].reverse() : shape).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
}

function drawFacet(ctx: CanvasRenderingContext2D, facet: Facet, inside: boolean) {
  const { points, tone, mojito } = facet;
  // The sheen runs along the light: brightest at the corner nearest to it.
  const reach = points.map(([x, y]) => -0.56 * x - 0.62 * y);
  const from = points[reach.indexOf(Math.max(...reach))];
  const to = points[reach.indexOf(Math.min(...reach))];
  const ramp = mojito ? MOJITO : CHROME;
  const level = inside ? tone * 0.5 : mojito ? 0.36 + tone * 0.5 : tone;

  const fill = ctx.createLinearGradient(...from, ...to);
  fill.addColorStop(0, colour(ramp, level * 1.28 + 0.05));
  fill.addColorStop(0.5, colour(ramp, level));
  fill.addColorStop(1, colour(ramp, level * 0.58));

  ctx.save();
  ctx.lineJoin = "round";
  trace(ctx, points);
  ctx.globalAlpha = inside ? 1 : mojito ? 0.95 : 0.76 + Math.min(0.2, tone * 0.3);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.globalAlpha = inside ? 0.16 : 0.2 + tone * 0.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = inside ? 1 : 1.4;
  ctx.stroke();
  ctx.restore();
}

function stepped(ctx: CanvasRenderingContext2D, inset: number, step: number) {
  const [l, t, r, b] = [inset, inset, WIDTH - inset, HEIGHT - inset];
  const s = step;
  trace(ctx, [
    [l, t + 2 * s], [l + s, t + 2 * s], [l + s, t + s], [l + 2 * s, t + s], [l + 2 * s, t],
    [r - 2 * s, t], [r - 2 * s, t + s], [r - s, t + s], [r - s, t + 2 * s], [r, t + 2 * s],
    [r, b - 2 * s], [r - s, b - 2 * s], [r - s, b - s], [r - 2 * s, b - s], [r - 2 * s, b],
    [l + 2 * s, b], [l + 2 * s, b - s], [l + s, b - s], [l + s, b - 2 * s], [l, b - 2 * s],
  ]);
}

function drawGround(seed: string): Step {
  return (ctx) => {
    const random = stream(seed, "dust");
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const lift = ctx.createRadialGradient(...CENTRE, 60, ...CENTRE, 760);
    lift.addColorStop(0, "#1A2229");
    lift.addColorStop(0.55, "#0C1014");
    lift.addColorStop(1, VOID);
    ctx.fillStyle = lift;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = INK;
    for (let i = 0; i < 150; i++) {
      const size = random.pick([2, 2, 2, 3, 4]);
      ctx.globalAlpha = random.range(0.08, 0.42);
      ctx.fillRect(Math.round(random.range(60, WIDTH - 60)), Math.round(random.range(60, 1150)), size, size);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#3A454D";
    ctx.lineWidth = 2;
    stepped(ctx, 40, 14);
    ctx.stroke();
  };
}

function placeStars(seed: string): Star[] {
  const random = stream(seed, "stars");
  const names = [...NAMES];
  const field = { ra: random.range(0, 24), dec: random.range(-58, 58) };
  const pad = (n: number) => String(n).padStart(2, "0");

  const column = (side: Star["side"], count: number) => {
    const gap = 800 / count;
    return Array.from({ length: count }, (_, i): Star => {
      const x = Math.round(side === "left" ? random.range(100, 142) : random.range(1058, 1100));
      const y = Math.round(236 + gap * (i + random.range(0.12, 0.72)));
      // As on a real chart: right ascension grows to the left, declination grows upward.
      const hours = (field.ra + (CENTRE[0] - x) / 400 + 24) % 24;
      const degrees = field.dec + (CENTRE[1] - y) / 30;
      const minutes = (hours % 1) * 60;
      const arc = Math.abs(degrees);
      return {
        name: names.splice(random.int(0, names.length - 1), 1)[0],
        ra: `${pad(Math.floor(hours))}h ${pad(Math.floor(minutes))}m`,
        dec: `${degrees < 0 ? "-" : "+"}${pad(Math.floor(arc))}° ${pad(Math.floor((arc % 1) * 60))}′`,
        at: [x, y],
        side,
        size: random.pick([8, 10, 12, 16]),
      };
    });
  };
  const left = random.int(2, 4);
  return [...column("left", left), ...column("right", random.int(Math.max(2, 5 - left), 4))];
}

function drawConstellation(seed: string, stars: Star[]): Step {
  return (ctx) => {
    const random = stream(seed, "links");
    const left = stars.filter((star) => star.side === "left");
    const right = stars.filter((star) => star.side === "right");
    const chain = [...left, ...[...right].reverse()];
    ctx.strokeStyle = "#5B6870";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    chain.forEach(({ at }, i) => (i ? ctx.lineTo(...at) : ctx.moveTo(...at)));
    // One extra link across, so the figure reads as a shape and not a string.
    ctx.moveTo(...random.pick(left).at);
    ctx.lineTo(...random.pick(right).at);
    ctx.stroke();
  };
}

/** Labels sit clear of the line that runs down to the next star. */
const LABEL_GAP = 24;

const nearLabel = ([px, py]: Point, { at: [x, y], side }: Star) => {
  const reach = side === "left" ? px - x : x - px;
  return reach > -48 && reach < 205 && py > y - 52 && py < y + 136;
};

function drawStarLabels(stars: Star[], fonts: PassFonts): Step {
  return (ctx) => {
    ctx.lineJoin = "round";
    for (const { at, name, ra, dec, side, size } of stars) {
      const [x, y] = at;
      ctx.fillStyle = VOID;
      ctx.fillRect(x - size / 2 - 6, y - size / 2 - 6, size + 12, size + 12);
      ctx.fillStyle = INK;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.textAlign = side;
      const edge = side === "left" ? x + LABEL_GAP : x - LABEL_GAP;
      const line = (text: string, font: string, fill: string, down: number) => {
        ctx.font = font;
        ctx.strokeStyle = VOID;
        ctx.lineWidth = 9;
        ctx.strokeText(text, edge, y + down);
        ctx.fillStyle = fill;
        ctx.fillText(text, edge, y + down);
      };
      line(name, `500 25px ${fonts.mono}`, INK, 34);
      line(ra, `400 22px ${fonts.mono}`, MUTED, 63);
      line(dec, `400 22px ${fonts.mono}`, MUTED, 90);
    }
  };
}

function drawOrbit(seed: string, bounds: { left: number; right: number }, stars: Star[]): { behind: Step; ahead: Step } {
  const random = stream(seed, "orbit");
  const rx = Math.min(486, Math.max(400, (bounds.right - bounds.left) / 2 + random.range(110, 190)));
  const ry = random.range(84, 176);
  const tilt = random.range(0.12, 0.46) * random.pick([-1, 1]);
  const middle: Point = [CENTRE[0], CENTRE[1] + random.range(-30, 110)];
  const at = (t: number): Point => {
    const [x, y] = [Math.cos(t) * rx, Math.sin(t) * ry];
    return [middle[0] + x * Math.cos(tilt) - y * Math.sin(tilt), middle[1] + x * Math.sin(tilt) + y * Math.cos(tilt)];
  };
  // The satellite takes the first spot on the near side that no star label is using.
  const spots = Array.from({ length: 24 }, () => at(random.range(0.12, Math.PI - 0.12)));
  const [x, y] = spots.find((spot) => !stars.some((star) => nearLabel(spot, star))) ?? at(Math.PI / 2);

  const arc = (ctx: CanvasRenderingContext2D, from: number, to: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const point = at(from + ((to - from) * i) / 90);
      if (i) ctx.lineTo(...point);
      else ctx.moveTo(...point);
    }
    ctx.stroke();
  };

  return {
    behind: (ctx) => {
      ctx.strokeStyle = "#5B6870";
      ctx.lineWidth = 2;
      arc(ctx, Math.PI, Math.PI * 2);
    },
    ahead: (ctx) => {
      ctx.strokeStyle = VOID;
      ctx.lineWidth = 10;
      arc(ctx, 0.02, Math.PI - 0.02);
      ctx.strokeStyle = "#B9C4C8";
      ctx.lineWidth = 3;
      arc(ctx, 0, Math.PI);
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 24; i++) {
        const t = (Math.PI * i) / 24;
        const [here, ahead] = [at(t), at(t + 0.01)];
        const run = Math.hypot(ahead[0] - here[0], ahead[1] - here[1]);
        const length = (i % 4 ? 9 : 18) / run;
        ctx.beginPath();
        ctx.moveTo(...here);
        ctx.lineTo(here[0] + (ahead[1] - here[1]) * length, here[1] - (ahead[0] - here[0]) * length);
        ctx.stroke();
      }
      // The satellite is a small octahedron under the same light.
      const r = 21;
      const faces: [Point[], number][] = [
        [[[x, y - r * 1.4], [x - r, y], [x - 4, y + 5]], 0.95],
        [[[x, y - r * 1.4], [x + r, y], [x - 4, y + 5]], 0.62],
        [[[x, y + r * 1.4], [x - r, y], [x - 4, y + 5]], 0.46],
        [[[x, y + r * 1.4], [x + r, y], [x - 4, y + 5]], 0.26],
      ];
      ctx.strokeStyle = VOID;
      ctx.lineWidth = 12;
      ctx.lineJoin = "round";
      trace(ctx, [[x, y - r * 1.4], [x + r, y], [x, y + r * 1.4], [x - r, y]]);
      ctx.stroke();
      for (const [points, tone] of faces) {
        trace(ctx, points);
        ctx.fillStyle = colour(MOJITO, tone);
        ctx.fill();
      }
    },
  };
}

function drawWords({ serial, place }: PassData, form: string, fonts: PassFonts): Step {
  return (ctx) => {
    const left = 96;
    const right = WIDTH - 96;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `700 38px ${fonts.display}`;
    ctx.fillText("Orbital Chrome Shard", left, 142);
    ctx.textAlign = "right";
    ctx.fillStyle = MUTED;
    ctx.font = `500 30px ${fonts.body}`;
    ctx.fillText(form, right, 142);

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `800 176px ${fonts.dot}`;
    ctx.fillText(serial, left - 8, 1318);
    const used = ctx.measureText(serial).width;
    if (place) {
      ctx.textAlign = "right";
      let size = 44;
      do ctx.font = `700 ${size}px ${fonts.display}`;
      while (ctx.measureText(place).width > right - left - used - 40 && --size > 20);
      ctx.fillText(place, right, 1318);
    }

    ctx.fillStyle = "#3A454D";
    ctx.fillRect(left, 1364, right - left, 2);

    ctx.textAlign = "left";
    ctx.fillStyle = "#C6CFCB";
    ctx.font = `400 34px ${fonts.body}`;
    let line = "";
    let y = 1424;
    for (const word of NOTE.split(" ")) {
      if (ctx.measureText(`${line} ${word}`).width > 800) {
        ctx.fillText(line, left, y);
        line = word;
        y += 48;
      } else line = line ? `${line} ${word}` : word;
    }
    ctx.fillText(line, left, y);
    ctx.textAlign = "right";
    ctx.fillStyle = INK;
    ctx.font = `700 34px ${fonts.display}`;
    ctx.fillText("Shameem", right, y);
  };
}

/** The finished pass as an ordered list of drawing steps. Running them all always gives the same picture. */
export function composePass(data: PassData, fonts: PassFonts): Pass {
  const { seed } = data;
  const crystal = growCrystal(seed, CENTRE, 620, 860);
  const stars = placeStars(seed);
  const orbit = drawOrbit(seed, crystal.bounds, stars);
  const grain = stream(seed, "grain");

  const facets = crystal.solids.flatMap(({ back, front, rim }): Step[] => [
    (ctx) => {
      traceAll(ctx, front.map(({ points }) => points));
      ctx.fillStyle = "#070A0D";
      ctx.fill();
    },
    ...back.map((facet): Step => (ctx) => drawFacet(ctx, facet, true)),
    ...front.map((facet): Step => (ctx) => drawFacet(ctx, facet, false)),
    (ctx) => {
      // Fine parallel brushing takes the gloss off, then the edge toward the light gets a rim.
      ctx.save();
      traceAll(ctx, front.map(({ points }) => points));
      ctx.clip();
      ctx.lineWidth = 1;
      const corners = front.flatMap(({ points }) => points);
      const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
      for (let y = Math.min(...ys) - 200; y < Math.max(...ys); y += 3) {
        ctx.strokeStyle = grain.next() > 0.5 ? "rgb(255 255 255 / 0.045)" : "rgb(0 0 0 / 0.075)";
        ctx.beginPath();
        ctx.moveTo(Math.min(...xs), y + 200);
        ctx.lineTo(Math.max(...xs), y);
        ctx.stroke();
      }
      ctx.restore();
      ctx.lineCap = "round";
      ctx.strokeStyle = INK;
      for (const [a, b] of rim) {
        const towardLight = 0.56 * (CENTRE[0] - (a[0] + b[0]) / 2) + 0.62 * (CENTRE[1] - (a[1] + b[1]) / 2);
        ctx.globalAlpha = towardLight > 0 ? 0.88 : 0.4;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  ]);

  return {
    form: crystal.form,
    stars,
    steps: [
      drawGround(seed),
      drawConstellation(seed, stars),
      orbit.behind,
      ...facets,
      orbit.ahead,
      drawStarLabels(stars, fonts),
      drawWords(data, crystal.form, fonts),
    ].map(isolated),
  };
}

/** The same crystal before it is cut: outlines only. */
export function composeOutline(seed: string): Step[] {
  const crystal = growCrystal(seed, CENTRE, 620, 860);
  const orbit = drawOrbit(seed, crystal.bounds, placeStars(seed));
  return [
    drawGround(seed),
    orbit.behind,
    (ctx: CanvasRenderingContext2D) => {
      ctx.strokeStyle = "#4B575F";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      for (const { front } of crystal.solids) {
        traceAll(ctx, front.map(({ points }) => points));
        ctx.fillStyle = "#0A0E12";
        ctx.fill();
        for (const { points } of front) {
          trace(ctx, points);
          ctx.stroke();
        }
      }
    },
  ].map(isolated);
}
