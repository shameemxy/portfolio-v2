import { Geometry, Mesh, Program, Renderer } from "ogl";
import { GLASS_H, poseAt, toMatrix, type Layout, type Pose, type Quat } from "./choreography";

const EYE_UP = 610;
const DISTANCE = 2100;

const VERTEX = /* glsl */ `#version 300 es
in vec3 position;
in vec3 normal;
uniform mat4 uView;
uniform mat4 uModel;
uniform mat3 uNormal;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
void main() {
  vec4 world = uModel * vec4(position, 1.0);
  vWorld = world.xyz;
  vLocal = position;
  vNormal = uNormal * normal;
  gl_Position = uView * world;
}`;

const CUBE_VERTEX = /* glsl */ `#version 300 es
in vec3 position;
in vec3 normal;
in vec3 corner;
uniform mat4 uView;
uniform mat4 uModel;
uniform mat3 uNormal;
uniform float uFlat;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
void main() {
  vec3 p = mix(position, corner, smoothstep(0.0, 0.6, uFlat));
  vec4 world = uModel * vec4(p, 1.0);
  vWorld = world.xyz;
  vLocal = p;
  vNormal = uNormal * normal;
  gl_Position = uView * world;
}`;

const COLORS = /* glsl */ `
const vec3 VOID = vec3(0.020, 0.027, 0.035);
const vec3 SURFACE = vec3(0.047, 0.063, 0.078);
const vec3 LINE = vec3(0.169, 0.204, 0.231);
const vec3 INK = vec3(0.933, 0.949, 0.941);
const vec3 MOJITO = vec3(0.486, 1.0, 0.420);
// A dark studio: one soft box up and to the left, a thin kicker on the right, green light from the floor.
vec3 studio(vec3 d) {
  vec3 c = VOID;
  c += vec3(0.66, 0.74, 0.77) * smoothstep(0.50, 0.97, dot(d, normalize(vec3(-0.58, 0.70, 0.42))));
  c += vec3(0.20, 0.25, 0.28) * smoothstep(0.78, 0.97, dot(d, normalize(vec3(0.82, 0.18, 0.54))));
  c += vec3(0.075, 0.09, 0.10) * exp(-abs(d.y) * 5.0);
  c += MOJITO * smoothstep(-0.05, -0.95, d.y) * 0.46;
  return c;
}
`;

const CUBE_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
uniform mat3 uNormal;
uniform vec3 uEye;
uniform float uFlat;
uniform float uWet;
uniform float uFloor;
uniform float uSize;
out vec4 color;
${COLORS}
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  float facing = clamp(dot(n, v), 0.0, 1.0);

  // Follow the view ray through the ice to the face it leaves by, so the far edges show inside.
  vec3 into = refract(-v, n, 0.77);
  vec3 ray = transpose(uNormal) * into;
  ray += vec3(1e-4);
  vec3 reachable = (sign(ray) - vLocal) / ray;
  float path = max(0.0, min(reachable.x, min(reachable.y, reachable.z)));
  vec3 leave = vLocal + ray * path;
  vec3 face = step(reachable, vec3(path + 1e-4)) * sign(ray);
  vec3 back = normalize(uNormal * face);
  vec3 outward = refract(into, -back, 1.3);
  if (dot(outward, outward) < 0.01) outward = reflect(into, -back);
  vec3 a = abs(leave);
  float second = a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z));
  vec3 inside = studio(normalize(outward)) * exp(-path * vec3(0.42, 0.30, 0.34));
  inside += vec3(0.16, 0.20, 0.205) * smoothstep(0.80, 0.97, second) * 0.55;

  // Matte skin over it: broad light only, no hot spots.
  float key = clamp(dot(n, normalize(vec3(-0.5, 0.78, 0.42))), 0.0, 1.0);
  float side = clamp(dot(n, normalize(vec3(0.62, 0.05, 0.78))), 0.0, 1.0);
  vec3 skin = mix(SURFACE * 1.2, vec3(0.62, 0.69, 0.715), pow(key, 1.4)) + LINE * 0.75 * side;
  float edge = pow(1.0 - facing, 3.0);
  inside = mix(vec3(dot(inside, vec3(0.30, 0.45, 0.25))), inside, 0.55);
  vec3 tone = mix(inside, skin, 0.52) + studio(reflect(-v, n)) * (0.05 + 0.45 * edge);

  float under = clamp(dot(n, normalize(vec3(0.66, -0.55, 0.40))), 0.0, 1.0);
  float near = exp(-max(0.0, vWorld.y - uFloor) / (uSize * 0.75));
  float air = exp(-max(0.0, vWorld.y - uFloor) / (uSize * 6.0));
  tone += MOJITO * (pow(under, 2.2) * 0.46 * (0.35 + 0.65 * air) + near * 0.12 + edge * 0.14);
  tone = mix(tone, tone * vec3(0.45, 1.0, 0.45) + MOJITO * 0.22, uWet);
  tone = mix(tone, SURFACE, uFlat);
  color = vec4(tone, 1.0);
}`;

const LIQUID_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uLevel;
uniform float uSize;
uniform float uCap;
out vec4 color;
${COLORS}
void main() {
  float below = uLevel - vWorld.y;
  if (below < 0.0) discard;
  vec3 v = normalize(uEye - vWorld);
  if (uCap > 0.5) {
    // Seen through the cut, the inside wall stands in for the level surface: shade the point on that surface.
    vec3 at = uEye + (vWorld - uEye) * ((uLevel - uEye.y) / (vWorld.y - uEye.y));
    vec3 up = normalize(vec3(sin(at.x * 0.035) * 0.05, 1.0, sin(at.z * 0.05 + at.x * 0.02) * 0.06));
    vec3 sky = studio(reflect(-v, up));
    float wall = exp(-below * 0.16);
    vec3 top = mix(vec3(0.045, 0.30, 0.085), vec3(0.20, 0.66, 0.21), smoothstep(uSize * 0.55, 0.0, below));
    top += sky * 0.55 + MOJITO * wall * 0.42;
    color = vec4(top, 1.0) * 0.94;
    return;
  }
  vec3 n = normalize(vNormal);
  float face = clamp(dot(n, v), 0.0, 1.0);
  float d = below / uSize;
  vec3 deep = vec3(0.018, 0.17, 0.045);
  vec3 lit = vec3(0.33, 0.90, 0.30);
  vec3 tone = mix(lit, deep, smoothstep(0.05, 0.95, d));
  tone = mix(tone, lit * 0.95, smoothstep(0.85, 1.35, d) * 0.7);
  tone = mix(tone * 0.42, tone, smoothstep(0.05, 0.7, face));
  tone += MOJITO * exp(-below * 0.35) * 0.55;
  color = vec4(tone, 1.0) * 0.74;
}`;

const GLASS_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uBack;
out vec4 color;
${COLORS}
float strip(vec3 r, float at, float width) {
  float a = atan(r.x, r.z);
  return smoothstep(width, width * 0.35, abs(a - at)) * smoothstep(-0.75, -0.2, r.y) * smoothstep(0.98, 0.6, r.y);
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  float face = abs(dot(n, v));
  if (dot(n, v) < 0.0) n = -n;
  vec3 r = reflect(-v, n);
  float rim = pow(1.0 - face, 2.4);
  float soft = strip(r, -1.05, 0.34) * 0.42 + strip(r, 1.35, 0.16) * 0.26;
  float top = smoothstep(0.72, 1.0, r.y) * 0.20;
  float below = pow(clamp(-n.y * 0.5 + 0.5, 0.0, 1.0), 4.0);
  vec3 light = INK * (rim * 0.62 + soft + top) + MOJITO * (below * (0.10 + rim * 0.55));
  float alpha = clamp(rim * 0.55 + soft * 0.5 + 0.035, 0.0, 0.85);
  color = vec4(light, alpha) * mix(1.0, 0.45, uBack);
}`;

const STREAM_VERTEX = /* glsl */ `#version 300 es
in vec3 position;
uniform mat4 uView;
uniform vec3 uFrom;
uniform vec3 uShape;
out vec3 vNormal;
out float vAlong;
void main() {
  float s = position.y;
  float radius = uShape.z * mix(1.0, 0.52, s);
  vec2 ring = vec2(cos(position.x), sin(position.x));
  vec3 centre = uFrom + vec3(-uShape.x * s, -uShape.y * s * s, 0.0);
  vNormal = vec3(ring.x, 0.0, ring.y);
  vAlong = s;
  gl_Position = uView * vec4(centre + vec3(ring.x * radius, 0.0, ring.y * radius), 1.0);
}`;

const STREAM_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vNormal;
in float vAlong;
out vec4 color;
${COLORS}
void main() {
  float face = clamp(vNormal.z, 0.0, 1.0);
  float gleam = smoothstep(0.55, 0.9, dot(normalize(vNormal), normalize(vec3(-0.6, 0.0, 0.8))));
  vec3 tone = mix(vec3(0.05, 0.34, 0.10), vec3(0.30, 0.84, 0.29), face) + INK * gleam * 0.22;
  color = vec4(tone, 1.0) * 0.86;
}`;

const PUDDLE_VERTEX = /* glsl */ `#version 300 es
in vec3 position;
uniform mat4 uView;
uniform vec4 uSpan;
out vec2 vAt;
void main() {
  float x = mix(uSpan.x - 60.0, uSpan.y + 60.0, position.x);
  float z = position.z * 110.0;
  vAt = vec2(x, z);
  gl_Position = uView * vec4(x, uSpan.z, z, 1.0);
}`;

const PUDDLE_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vAt;
uniform vec4 uSpan;
uniform float uAmount;
uniform float uSize;
out vec4 color;
${COLORS}
void main() {
  float span = uSpan.y - uSpan.x;
  float front = uSpan.y - span * uAmount;
  float along = (uSpan.y - vAt.x) / span;
  float wave = sin(vAt.x * 0.017) * 7.0 + sin(vAt.x * 0.0083 + 0.6) * 11.0;
  float width = (uSize * mix(0.50, 0.16, smoothstep(0.0, 0.95, along)) + wave * 0.8) * smoothstep(0.0, 0.16, uAmount);
  width = max(width, 7.0 * smoothstep(0.0, 0.1, uAmount));
  float nose = clamp((vAt.x - front) / (width * 1.5), 0.0, 1.0);
  float tail = clamp((uSpan.y + 34.0 - vAt.x) / (width * 1.2), 0.0, 1.0);
  width *= sqrt(nose * (2.0 - nose)) * sqrt(tail * (2.0 - tail));
  float inside = width - abs(vAt.y - 14.0);
  if (inside <= 0.0 || uAmount <= 0.001) discard;
  float body = smoothstep(0.0, 5.0, inside);
  // The rim of the puddle curves down to the floor and catches the light; the middle stays dark and clear.
  float bead = exp(-pow((inside - 5.0) / 4.5, 2.0));
  float far = smoothstep(10.0, -20.0, vAt.y);
  float sheen = smoothstep(0.35, 0.95, sin(vAt.x * 0.013 + vAt.y * 0.03 + 1.1) * 0.5 + 0.5);
  vec3 tone = mix(vec3(0.022, 0.135, 0.045), vec3(0.075, 0.36, 0.11), far * 0.7 + 0.3 * smoothstep(1.0, 0.0, along));
  tone += vec3(0.16, 0.30, 0.18) * sheen * far * 0.5;
  tone += MOJITO * bead * (0.07 + 0.50 * far);
  color = vec4(tone, 1.0) * body * 0.92;
}`;

type Gl = Renderer["gl"];

/** Flat-faceted cube: every corner is cut by a slightly different amount, so no two cubes match. */
function cubeGeometry(gl: Gl, seed: number) {
  let s = seed * 7919 + 17;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const signs = [-1, 1];
  const cut = new Map<string, number>();
  for (const x of signs) for (const y of signs) for (const z of signs) cut.set(`${x},${y},${z}`, 0.13 + rand() * 0.2);
  // On each corner, one point lies on each of the three faces that meet there.
  const point = (c: number[], face: number) => {
    const k = 1 - (cut.get(c.join(",")) ?? 0.2);
    return c.map((v, i) => (i === face ? v : v * k));
  };
  const position: number[] = [];
  const normal: number[] = [];
  const corner: number[] = [];
  const triangle = (pts: { p: number[]; c: number[] }[]) => {
    const [a, b, c] = pts.map((q) => q.p);
    const u = b.map((v, i) => v - a[i]);
    const w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    n = n.map((v) => v / len);
    const out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]);
    const order = out < 0 ? [pts[0], pts[2], pts[1]] : pts;
    if (out < 0) n = n.map((v) => -v);
    for (const q of order) {
      position.push(...q.p);
      corner.push(...q.c);
      normal.push(...n);
    }
  };
  const quad = (q: { p: number[]; c: number[] }[]) => {
    triangle([q[0], q[1], q[2]]);
    triangle([q[0], q[2], q[3]]);
  };
  for (let f = 0; f < 3; f++) {
    const a = (f + 1) % 3;
    const b = (f + 2) % 3;
    const at = (vf: number, va: number, vb: number) => {
      const c = [0, 0, 0];
      c[f] = vf;
      c[a] = va;
      c[b] = vb;
      return c;
    };
    for (const v of signs) {
      quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => ({ p: point(at(v, p, q), f), c: at(v, p, q) })));
      for (const q of signs) {
        // Bevel between face f (side v) and face a (side q), running along b.
        const lo = at(v, q, -1);
        const hi = at(v, q, 1);
        quad([
          { p: point(lo, f), c: lo },
          { p: point(hi, f), c: hi },
          { p: point(hi, a), c: hi },
          { p: point(lo, a), c: lo },
        ]);
      }
    }
  }
  for (const x of signs) for (const y of signs) for (const z of signs) triangle([0, 1, 2].map((f) => ({ p: point([x, y, z], f), c: [x, y, z] })));
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(position) },
    normal: { size: 3, data: new Float32Array(normal) },
    corner: { size: 3, data: new Float32Array(corner) },
  });
}

/** Turns a profile (radius, height from the base) around the glass axis, with the centre at half height. */
function lathe(gl: Gl, profile: number[][], segments: number) {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const n = profile.length;
  const normals = profile.map((_, i) => {
    const p = profile[Math.max(0, i - 1)];
    const q = profile[Math.min(n - 1, i + 1)];
    const dr = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dr, dy) || 1;
    return [dy / len, -dr / len];
  });
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      position.push(Math.cos(a) * profile[i][0], profile[i][1] - GLASS_H / 2, Math.sin(a) * profile[i][0]);
      normal.push(Math.cos(a) * normals[i][0], normals[i][1], Math.sin(a) * normals[i][0]);
    }
  }
  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i;
      const b = a + n;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(position) },
    normal: { size: 3, data: new Float32Array(normal) },
    index: { data: new Uint16Array(index) },
  });
}

const OUTER = [
  [0, 0], [44, 0], [58, 2.5], [67, 9], [72.5, 20], [74, 34], [74, 90], [74, 150], [74, 206], [73.2, 216], [70.6, 226],
  [67.4, 234], [66.4, 241], [66.4, 247], [67, 251], [66, 254.6], [64, 256], [61.8, 254.6], [61, 251],
];
const INNER = [[0, 9], [42, 9.5], [55, 12.5], [63, 19], [67.5, 30], [68.4, 40], [68.4, 120], [68.4, 204], [67, 216], [63.6, 227], [61, 236], [60.6, 250]];

const idle = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => done(), { timeout: 700 });
    else setTimeout(done, 60);
  });

export type SpillScene = {
  setLayout: (layout: Layout) => void;
  render: (t: number, lookX: number) => Pose;
  destroy: () => void;
};

/** Builds the scene in short idle steps. Throws if there is no usable GPU, and the caller keeps the still. */
export async function createSpillScene(canvas: HTMLCanvasElement, options: { maxDpr: number; keep?: boolean }): Promise<SpillScene> {
  const attributes = {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: Boolean(options.keep),
  };
  const context = canvas.getContext("webgl2", attributes) as WebGL2RenderingContext | null;
  const info = context?.getExtension("WEBGL_debug_renderer_info");
  const name = context && info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (!context || (!options.keep && /swiftshader|llvmpipe|basic render/i.test(name))) throw new Error("No GPU for the spill scene");
  const renderer = new Renderer({ canvas, ...attributes, dpr: Math.min(window.devicePixelRatio || 1, options.maxDpr) });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);

  const view = new Float32Array(16);
  const eye = new Float32Array([0, 0, DISTANCE]);
  const shared = { uView: { value: view }, uEye: { value: eye } };
  const model = () => ({ uModel: { value: new Float32Array(16) }, uNormal: { value: new Float32Array(9) } });

  const blended = (vertex: string, fragment: string, uniforms: Record<string, { value: unknown }>, cullFace: number | false) => {
    const program = new Program(gl, { vertex, fragment, uniforms, transparent: true, depthWrite: false, cullFace: cullFace as GLenum });
    program.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return program;
  };

  const cubeUniforms = { ...shared, ...model(), uFlat: { value: 0 }, uWet: { value: 0 }, uFloor: { value: 0 }, uSize: { value: 1 } };
  const cubeProgram = new Program(gl, { vertex: CUBE_VERTEX, fragment: CUBE_FRAGMENT, uniforms: cubeUniforms, cullFace: gl.BACK });
  const cubeMeshes = Array.from({ length: 7 }, (_, i) => new Mesh(gl, { geometry: cubeGeometry(gl, i + 1), program: cubeProgram }));
  await idle();

  const body = model();
  const liquidGeometry = lathe(gl, INNER.map(([r, y]) => [r * 0.992, y + 0.4]).concat([[0, 250.4]]), 72);
  const level = { uLevel: { value: 0 }, uSize: { value: 1 } };
  const liquidCap = new Mesh(gl, { geometry: liquidGeometry, program: blended(VERTEX, LIQUID_FRAGMENT, { ...shared, ...body, ...level, uCap: { value: 1 } }, gl.FRONT) });
  const liquidSide = new Mesh(gl, { geometry: liquidGeometry, program: blended(VERTEX, LIQUID_FRAGMENT, { ...shared, ...body, ...level, uCap: { value: 0 } }, gl.BACK) });
  await idle();

  const shell = lathe(gl, OUTER, 96);
  const lining = lathe(gl, INNER, 96);
  const glassBack = blended(VERTEX, GLASS_FRAGMENT, { ...shared, ...body, uBack: { value: 1 } }, gl.FRONT);
  const glassFront = blended(VERTEX, GLASS_FRAGMENT, { ...shared, ...body, uBack: { value: 0 } }, gl.BACK);
  const glassMeshes = [
    new Mesh(gl, { geometry: shell, program: glassBack }),
    new Mesh(gl, { geometry: lining, program: glassBack }),
    new Mesh(gl, { geometry: shell, program: glassFront }),
  ];
  await idle();

  const tube: number[] = [];
  const tubeIndex: number[] = [];
  for (let y = 0; y <= 20; y++) for (let a = 0; a <= 16; a++) tube.push((a / 16) * Math.PI * 2, y / 20, 0);
  for (let y = 0; y < 20; y++) for (let a = 0; a < 16; a++) {
    const p = y * 17 + a;
    tubeIndex.push(p, p + 1, p + 17, p + 17, p + 1, p + 18);
  }
  const streamUniforms = { uView: shared.uView, uFrom: { value: new Float32Array(3) }, uShape: { value: new Float32Array(3) } };
  const stream = new Mesh(gl, {
    geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(tube) }, index: { data: new Uint16Array(tubeIndex) } }),
    program: blended(STREAM_VERTEX, STREAM_FRAGMENT, streamUniforms, false),
  });
  const puddleUniforms = { uView: shared.uView, uSpan: { value: new Float32Array(4) }, uAmount: { value: 0 }, uSize: level.uSize };
  const puddle = new Mesh(gl, {
    geometry: new Geometry(gl, {
      position: { size: 3, data: new Float32Array([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1]) },
      index: { data: new Uint16Array([0, 1, 2, 0, 2, 3]) },
    }),
    program: blended(PUDDLE_VERTEX, PUDDLE_FRAGMENT, puddleUniforms, false),
  });

  let layout: Layout | null = null;

  const place = (target: { uModel: { value: Float32Array }; uNormal: { value: Float32Array } }, pos: number[], rot: Quat, scale: number[]) => {
    const r = toMatrix(rot);
    const m = target.uModel.value;
    const n = target.uNormal.value;
    for (let c = 0; c < 3; c++) {
      for (let row = 0; row < 3; row++) {
        m[c * 4 + row] = r[row * 3 + c] * scale[c];
        n[c * 3 + row] = r[row * 3 + c];
      }
      m[c * 4 + 3] = 0;
      m[12 + c] = pos[c];
    }
    m[15] = 1;
  };

  /* The camera looks straight ahead from above, with a shifted lens: the plane z = 0 lands on exact CSS
     pixels, so a cube that stops there lines up with the link underneath it. */
  const aim = (l: Layout, lookX: number, floor: number) => {
    const ex = lookX * 150;
    const ey = floor + EYE_UP;
    const near = DISTANCE - 900;
    const far = DISTANCE + 900;
    const a = (far + near) / (far - near);
    const b = (2 * far * near) / (far - near);
    view.fill(0);
    view[0] = (2 * DISTANCE) / l.w;
    view[5] = (2 * DISTANCE) / l.h;
    view[8] = (-2 * ex) / l.w;
    view[9] = (-2 * ey) / l.h;
    view[10] = -a;
    view[11] = -1;
    view[14] = a * DISTANCE - b;
    view[15] = DISTANCE;
    eye[0] = ex;
    eye[1] = ey;
  };

  return {
    setLayout(next) {
      layout = next;
      renderer.dpr = Math.min(window.devicePixelRatio || 1, options.maxDpr);
      renderer.setSize(next.w, next.h);
    },
    render(t, lookX) {
      if (!layout) throw new Error("Layout is not set");
      const pose = poseAt(layout, t);
      const k = pose.glass.k;
      aim(layout, lookX, pose.floor);
      renderer.bindFramebuffer();
      renderer.setViewport(gl.canvas.width, gl.canvas.height);
      renderer.setDepthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      cubeUniforms.uFloor.value = pose.floor;
      pose.cubes.forEach((c, i) => {
        if (c.reveal >= 1) return;
        place(cubeUniforms, c.pos, c.rot, c.half);
        cubeUniforms.uFlat.value = c.flat;
        cubeUniforms.uWet.value = c.wet;
        cubeUniforms.uSize.value = 43 * k;
        cubeMeshes[i].draw();
      });

      puddleUniforms.uSpan.value.set([pose.puddle.left, pose.puddle.right, pose.floor, 0]);
      puddleUniforms.uAmount.value = pose.puddle.amount;
      level.uSize.value = 130 * k;
      if (pose.puddle.amount > 0.001) puddle.draw();

      place(body, pose.glass.pos, pose.glass.rot, [k, k, k]);
      level.uLevel.value = pose.level;
      glassMeshes[0].draw();
      liquidCap.draw();
      liquidSide.draw();
      if (pose.stream.flow > 0.01) {
        streamUniforms.uFrom.value.set(pose.stream.from);
        streamUniforms.uShape.value.set([pose.stream.reach, pose.stream.drop, 12 * k * pose.stream.flow]);
        stream.draw();
      }
      glassMeshes[1].draw();
      glassMeshes[2].draw();
      return pose;
    },
    destroy() {
      const meshes = [...cubeMeshes, liquidCap, liquidSide, ...glassMeshes, stream, puddle];
      new Set(meshes.map((m) => m.geometry)).forEach((g) => g.remove());
      new Set(meshes.map((m) => m.program)).forEach((p) => p.remove());
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
