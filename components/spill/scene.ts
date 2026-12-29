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
const vec3 VOID = vec3(0.012, 0.055, 0.042);
const vec3 INK = vec3(0.933, 0.949, 0.941);
const vec3 MOJITO = vec3(0.40, 0.95, 0.60);
// A dark studio: one soft box up and to the left, a thin kicker on the right, green light from below.
vec3 studio(vec3 d) {
  vec3 c = VOID;
  c += vec3(0.80, 0.90, 0.88) * smoothstep(0.55, 0.97, dot(d, normalize(vec3(-0.58, 0.70, 0.42))));
  c += vec3(0.24, 0.38, 0.34) * smoothstep(0.76, 0.97, dot(d, normalize(vec3(0.82, 0.18, 0.54))));
  c += vec3(0.04, 0.12, 0.09) * exp(-abs(d.y) * 5.0);
  c += MOJITO * smoothstep(-0.05, -0.95, d.y) * 0.34;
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
uniform float uAlpha;
out vec4 color;
${COLORS}
float cloud(vec3 p) {
  return sin(p.x * 5.1 + sin(p.y * 4.3)) * sin(p.y * 6.2 + sin(p.z * 3.7)) * sin(p.z * 4.6 + p.x * 2.0);
}
void main() {
  // A little unevenness, so the faces read as frozen water and not as flat polygons.
  vec3 n = normalize(vNormal + uNormal * vec3(cloud(vLocal), cloud(vLocal.yzx), cloud(vLocal.zxy)) * 0.11 * (1.0 - uFlat));
  vec3 v = normalize(uEye - vWorld);
  float facing = clamp(dot(n, v), 0.0, 1.0);

  // Follow the view ray through the ice to the face it leaves by, so the far edges show inside.
  vec3 into = refract(-v, n, 0.77);
  vec3 ray = transpose(uNormal) * into + vec3(1e-4);
  vec3 reachable = (sign(ray) - vLocal) / ray;
  float path = max(0.0, min(reachable.x, min(reachable.y, reachable.z)));
  vec3 leave = vLocal + ray * path;
  vec3 back = normalize(uNormal * (step(reachable, vec3(path + 1e-4)) * sign(ray)));
  vec3 outward = refract(into, -back, 1.3);
  if (dot(outward, outward) < 0.01) outward = reflect(into, -back);
  vec3 a = abs(leave);
  float farEdge = smoothstep(0.78, 0.98, a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z)));
  vec3 b = abs(vLocal);
  float nearEdge = smoothstep(0.70, 0.94, b.x + b.y + b.z - max(b.x, max(b.y, b.z)) - min(b.x, min(b.y, b.z)));

  float fresnel = pow(1.0 - facing, 2.6);
  float frost = smoothstep(0.1, 0.8, cloud(leave * 0.8 + 0.3));
  vec3 tone = studio(normalize(outward)) * vec3(0.55, 0.95, 0.80) + studio(reflect(-v, n)) * (0.10 + 0.80 * fresnel);
  tone += MOJITO * (farEdge * 0.34 + frost * 0.05) + INK * nearEdge * 0.34;
  float alpha = clamp(0.30 + fresnel * 0.6 + nearEdge * 0.3 + farEdge * 0.2 + frost * 0.14, 0.0, 0.95);

  // Flattened, it is a thin clear pane with a hairline edge, ready to hand over to the card.
  float rim = smoothstep(0.965, 1.0, max(b.x, b.y));
  vec3 pane = mix(vec3(0.05, 0.19, 0.14), INK * 0.8, rim);
  tone = mix(tone, pane, uFlat);
  alpha = mix(alpha, mix(0.45, 0.85, rim), uFlat) * uAlpha;
  color = vec4(min(tone, vec3(1.0)) * alpha, alpha);
}`;

const LIQUID_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uLevel;
uniform float uSize;
uniform float uCap;
uniform float uAlpha;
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
    vec3 top = mix(vec3(0.03, 0.34, 0.18), vec3(0.34, 0.80, 0.50), smoothstep(uSize * 0.55, 0.0, below));
    top += sky * 0.55 + MOJITO * wall * 0.42;
    color = vec4(top, 1.0) * 0.94 * uAlpha;
    return;
  }
  vec3 n = normalize(vNormal);
  float face = clamp(dot(n, v), 0.0, 1.0);
  float d = below / uSize;
  vec3 deep = vec3(0.01, 0.30, 0.15);
  vec3 lit = vec3(0.52, 1.0, 0.68);
  vec3 tone = mix(lit, deep, smoothstep(0.05, 0.95, d));
  tone = mix(tone, lit * 0.95, smoothstep(0.85, 1.35, d) * 0.7);
  tone = mix(tone * 0.42, tone, smoothstep(0.05, 0.7, face));
  tone += MOJITO * exp(-below * 0.35) * 0.55;
  float streak = smoothstep(0.10, 0.0, abs(n.x + 0.55)) * 0.35 + smoothstep(0.07, 0.0, abs(n.x - 0.7)) * 0.2;
  float a = mix(0.40, 0.78, pow(1.0 - face, 1.5));
  color = vec4(min(tone + INK * streak, vec3(1.0)) * a, a) * uAlpha;
}`;

const GLASS_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uBack;
uniform float uAlpha;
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
  color = vec4(light, alpha) * mix(1.0, 0.45, uBack) * uAlpha;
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
  float radius = uShape.z * mix(1.0, 0.34, sqrt(s)) * (1.0 + sin(s * 26.0) * 0.14 * s);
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
uniform float uAlpha;
out vec4 color;
${COLORS}
void main() {
  vec3 n = normalize(vNormal);
  float edge = pow(1.0 - abs(n.z), 1.6);
  float gleam = smoothstep(0.80, 0.98, dot(n, normalize(vec3(-0.5, 0.0, 0.86))));
  float ripple = 0.5 + 0.5 * sin(vAlong * 34.0 + n.x * 3.0);
  vec3 tone = mix(vec3(0.16, 0.62, 0.40), vec3(0.86, 1.0, 0.92), max(edge, gleam)) + vec3(0.10) * ripple;
  float a = clamp(0.26 + edge * 0.62 + gleam * 0.5 + ripple * 0.08, 0.0, 0.94);
  color = vec4(min(tone, vec3(1.0)) * a, a) * uAlpha;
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
  render: (t: number) => Pose;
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

  const cubeUniforms = { ...shared, ...model(), uFlat: { value: 0 }, uAlpha: { value: 1 } };
  const cubeProgram = blended(CUBE_VERTEX, CUBE_FRAGMENT, cubeUniforms, gl.BACK);
  const glassAlpha = { value: 0 };
  const cubeMeshes = Array.from({ length: 7 }, (_, i) => new Mesh(gl, { geometry: cubeGeometry(gl, i + 1), program: cubeProgram }));
  await idle();

  const body = model();
  const liquidGeometry = lathe(gl, INNER.map(([r, y]) => [r * 0.992, y + 0.4]).concat([[0, 250.4]]), 72);
  const level = { uLevel: { value: 0 }, uSize: { value: 1 }, uAlpha: glassAlpha };
  const liquidCap = new Mesh(gl, { geometry: liquidGeometry, program: blended(VERTEX, LIQUID_FRAGMENT, { ...shared, ...body, ...level, uCap: { value: 1 } }, gl.FRONT) });
  const liquidSide = new Mesh(gl, { geometry: liquidGeometry, program: blended(VERTEX, LIQUID_FRAGMENT, { ...shared, ...body, ...level, uCap: { value: 0 } }, gl.BACK) });
  await idle();

  const shell = lathe(gl, OUTER, 96);
  const lining = lathe(gl, INNER, 96);
  const glassBack = blended(VERTEX, GLASS_FRAGMENT, { ...shared, ...body, uBack: { value: 1 }, uAlpha: glassAlpha }, gl.FRONT);
  const glassFront = blended(VERTEX, GLASS_FRAGMENT, { ...shared, ...body, uBack: { value: 0 }, uAlpha: glassAlpha }, gl.BACK);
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
  const streamUniforms = { uView: shared.uView, uFrom: { value: new Float32Array(3) }, uShape: { value: new Float32Array(3) }, uAlpha: glassAlpha };
  const stream = new Mesh(gl, {
    geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(tube) }, index: { data: new Uint16Array(tubeIndex) } }),
    program: blended(STREAM_VERTEX, STREAM_FRAGMENT, streamUniforms, false),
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
  const aim = (l: Layout) => {
    const ex = 0;
    const ey = EYE_UP - l.h / 2;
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
    render(t) {
      if (!layout) throw new Error("Layout is not set");
      const pose = poseAt(layout, t);
      const k = pose.glass.k;
      aim(layout);
      renderer.bindFramebuffer();
      renderer.setViewport(gl.canvas.width, gl.canvas.height);
      renderer.setDepthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      glassAlpha.value = pose.glass.alpha;

      const cube = (i: number) => {
        const c = pose.cubes[i];
        if (c.alpha <= 0.004) return;
        place(cubeUniforms, c.pos, c.rot, c.half);
        cubeUniforms.uFlat.value = c.flat;
        cubeUniforms.uAlpha.value = c.alpha;
        cubeMeshes[i].draw();
      };
      // Far cubes first, because every surface here lets light through.
      const order = pose.cubes.map((_, i) => i).sort((a, b) => pose.cubes[a].pos[2] - pose.cubes[b].pos[2]);

      const glass = pose.glass.alpha > 0.004;
      place(body, pose.glass.pos, pose.glass.rot, [k, k, k]);
      level.uLevel.value = pose.level;
      level.uSize.value = 130 * k;
      if (glass) glassMeshes[0].draw();
      order.filter((i) => !pose.cubes[i].inside).forEach(cube);
      if (glass) {
        liquidCap.draw();
        liquidSide.draw();
        // Ice still in the glass goes over the drink, faintly, or the drink would bury it.
        order.filter((i) => pose.cubes[i].inside).forEach(cube);
        if (pose.stream.flow > 0.01) {
          streamUniforms.uFrom.value.set(pose.stream.from);
          streamUniforms.uShape.value.set([pose.stream.reach, pose.stream.drop, 13 * k * pose.stream.flow]);
          stream.draw();
        }
        glassMeshes[1].draw();
        glassMeshes[2].draw();
      }
      return pose;
    },
    destroy() {
      const meshes = [...cubeMeshes, liquidCap, liquidSide, ...glassMeshes, stream];
      new Set(meshes.map((m) => m.geometry)).forEach((g) => g.remove());
      new Set(meshes.map((m) => m.program)).forEach((p) => p.remove());
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
