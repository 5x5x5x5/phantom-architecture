// Boullée's cenotaph for Newton: by day it is night inside, and by night, day.
//
// The entrance faces south and the flight is at the latitude of Paris; Boullée
// names no site. Axes: x east, y north, z up, in metres, with the ground of the
// terrace at zero and the middle of the sphere at C.

import * as T from "../vendor/three.module.min.js";
import { Air, air, dress, shader, sunAt } from "./air.js";
import { Builder, TAU, add, cross, dice, dot, lerp, mul, sub, unit } from "./build.js";
import { Curve, ramp, smooth } from "./stage.js";

const { sin, cos, sqrt, asin, acos, atan2, PI, hypot, min, max } = Math;
const DEG = PI / 180;

/** The building's measures, in metres. */
export function shapeOf(facts) {
  const d = facts.size.diameter;
  const { globe, way, steps, beasts } = facts.shape;
  const [[r1, top1], [r2, top2]] = globe.drums.map((p) => p.map((k) => k * d));
  const s = {
    d, way, steps, beasts, r1, top1, r2, top2,
    ro: globe.outer * d,
    ri: globe.inner * d,
    zc: d / 2,
    r0: globe.terrace * d,
    mouth: globe.mouth * d,
    arch: globe.arch.map((k) => k * d),
    gallery: globe.gallery.map((k) => k * d),
    ring: globe.armillary[0] * d,
    tilt: globe.armillary[1] * DEG,
    tomb: [0, 2.4, way.floor + 2.8],
  };
  s.bed = (r) => s.zc - sqrt(max(s.ri ** 2 - r * r, 0)); // the floor of the sphere
  s.belly = (r) => s.zc - sqrt(max(s.ro ** 2 - r * r, 0));
  s.gap = (z) => d * (globe.bowl[0] + globe.bowl[1] * sin((PI / 2) * min(z / top1, 1))); // half the opening in the drum
  return s;
}

/** Where a star's hole meets the inside and the outside of the vault. Every hole
 *  is bored towards the tomb, as Boullée's day section shows them. */
function bore(s, [up, round, mag]) {
  const [a, b] = [up * DEG, round * DEG];
  const inner = [s.ri * cos(a) * sin(b), s.ri * cos(a) * cos(b), s.zc + s.ri * sin(a)];
  const axis = unit(sub(inner, s.tomb));
  const q = sub(inner, [0, 0, s.zc]);
  const k = -dot(q, axis) + sqrt(dot(q, axis) ** 2 + s.ro ** 2 - s.ri ** 2);
  return { inner, axis, long: k, outer: add(inner, mul(axis, k)), radius: min(max(0.60 - 0.105 * mag, 0.13), 0.68), mag };
}

// --- materials

// What the cut and the dissolving front share. `uOpen` runs from 0 to 1 as the
// southern half of the building is taken away.
const uOpen = { value: 0 };
const OPEN = /* glsl */ `
uniform float uOpen;
void part(vec3 p){
  if (uOpen > 0.0 && p.y < -0.02) {
    /* stone by stone, from the crown downwards */
    float row = floor(p.z / 1.6 + 0.5), ring = floor(length(p.xy) / 5.0);
    float stone = floor(atan(p.x, -p.y) * (ring + 0.5) * 5.0 / 3.6 + 0.5 * mod(row, 2.0));
    float n = hash1(vec2(stone + ring * 57.0, row * 1.31));
    float gone = uOpen * 1.62 - (1.0 - p.z / 155.0) - n * 0.6;
    if (gone > 0.0 || uOpen > 0.995) discard;
  }
}`;

const lamp = { uWarm: { value: new T.Vector3() }, uLamp: { value: 0 }, uC: { value: new T.Vector3(0, 0, 75) } };

const COURSES = /* glsl */ `
/* ashlar: courses of height h, stones of length l; returns how much joint */
float ashlar(vec2 q, float h, float l, float wide, float reach){
  float row = floor(q.y / h);
  vec2 f = vec2(fract(q.x / l + 0.5 * mod(row, 2.0)), fract(q.y / h));
  vec2 w = fwidth(q) / vec2(l, h);
  vec2 e = 0.5 - abs(f - 0.5);
  float j = max(ss(wide / h + w.y, wide / h * 0.4, e.y), ss(wide / l + w.x, wide / l * 0.4, e.x));
  return j * ss(reach, reach * 0.25, max(fwidth(q.x) / l * 2.0, fwidth(q.y) / h));
}
float block(vec2 q, float h, float l){ float row = floor(q.y / h); return hash1(vec2(floor(q.x / l + 0.5 * mod(row, 2.0)), row)); }`;

/** Stone in the open air. `aux.w` says what it is: 0 plain, 1 drum wall, 2 the
 *  sphere, 3 paving, 4 a cut face, 5 a dark opening. */
function stone(s) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
  return dress(m, {
    key: "newton-stone",
    uniforms: { uOpen, ...lamp, uHole: { value: new T.Vector4() } },
    vertexHead: "attribute vec4 aux; varying vec4 vAux;",
    vertex: "vAux = aux;",
    head: `varying vec4 vAux; uniform vec3 uWarm; uniform float uLamp; uniform vec3 uC; ${OPEN} ${COURSES}`,
    color: /* glsl */ `
      part(vWorld);
      vec3 c = vec3(0.60, 0.545, 0.45);
      float wash = fbm(vWorld.xy * 0.05 + vWorld.z * 0.07);
      float kind = vAux.w;
      if (kind > 3.5 && kind < 4.5) {
        c = vec3(0.34, 0.20, 0.15) * (0.85 + 0.3 * vnoise(vWorld.xz * 0.9));
        c *= 1.0 - 0.35 * ashlar(vWorld.xz, 1.4, 3.1, 0.06, 0.8);
      } else if (kind > 4.5) {
        c = vec3(0.012);
      } else if (kind > 2.5) {
        c = vec3(0.52, 0.48, 0.41) * (0.78 + 0.44 * wash);
        c *= 1.0 - 0.3 * ashlar(vWorld.xy, 2.4, 3.4, 0.03, 0.7);
      } else if (kind > 1.5) {
        if (vWorld.z < 14.0 && abs(vWorld.x) < ${(s.way.half + 0.3).toFixed(2)} && vWorld.y > -32.0 && vWorld.y < -4.0) discard;
        vec3 d = normalize(vWorld - uC);
        float el = asin(clamp(d.z, -1.0, 1.0)), az = atan(d.y, d.x);
        vec2 q = vec2(az * ${s.ro.toFixed(1)} * max(cos(floor(el * ${s.ro.toFixed(1)} / 1.6) * 1.6 / ${s.ro.toFixed(1)}), 0.05), el * ${s.ro.toFixed(1)});
        c = vec3(0.63, 0.575, 0.48) * (0.80 + 0.36 * wash) * (0.95 + 0.1 * block(q, 1.6, 3.4));
        c *= 1.0 - 0.34 * ashlar(q, 1.6, 3.4, 0.035, 0.75);
        /* rain streaks below the holes and over the shoulders */
        c *= 1.0 - 0.10 * ss(0.4, 0.85, vnoise(vec2(az * 75.0, el * 4.0))) * ss(1.3, 0.4, el);
      } else if (kind > 0.5) {
        c *= (0.80 + 0.36 * wash) * (0.91 + 0.16 * block(vAux.xy, 1.1, 2.4)) * (0.94 + 0.12 * vnoise(vAux.xy * 2.3) * ss(0.4, 0.1, fwidth(vAux.x)));
        c *= 1.0 - 0.36 * ashlar(vAux.xy, 1.1, 2.4, 0.035, 0.95);
        c *= 1.0 - 0.25 * ss(5.0, 0.0, vWorld.z) * ss(-1.0, 0.5, vWorld.z);
      } else c *= 0.82 + 0.34 * wash;
      diffuseColor.rgb = c;`,
    glow: LAMPLIT,
  });
}

// The lamp's light where the open front lets it out: everything south of the cut.
const LAMPLIT = /* glsl */ `
  outgoingLight += diffuseColor.rgb * uWarm * (0.6 - 0.5 * worldN.z); /* sunlight off the ground */
  if (uLamp > 0.0 && uOpen > 0.0) {
    vec3 tl = uC - vWorld; float d2 = dot(tl, tl);
    float seen = ss(-0.1, -2.5, vWorld.y) * ss(0.5, 0.95, uOpen);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * uLamp * seen * max(dot(worldN, tl / sqrt(d2)), 0.0) * 5200.0 / (d2 + 60.0);
  }`;

/** Everything inside: no sun and no sky but what comes through the holes. */
function inside(s, beams, kind) {
  return shader({
    side: T.DoubleSide,
    uniforms: { uOpen, ...lamp, ...beams.uniforms, uDark: { value: 1 } },
    vertexShader: `attribute vec4 aux; attribute vec3 color; varying vec4 vAux; varying vec3 vWorld, vN, vC;
      void main(){ vAux = aux; vC = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${OPEN} ${COURSES} ${beams.glsl}
      varying vec4 vAux; varying vec3 vWorld, vN, vC;
      uniform float uLamp; uniform vec3 uC;
      const vec3 poles[6] = vec3[6](${RING_NORMALS.map((n) => `vec3(${n.map((c) => c.toFixed(4)).join(",")})`).join(",")});
      void main(){
        part(vWorld);
        vec3 n = normalize(vN); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
        vec3 c = vC;
        vec3 rel = vWorld - uC;
        ${kind === "vault" ? /* glsl */ `
        vec3 d = normalize(rel);
        if (uHole.w > 0.0 && length(cross(vWorld - uHole.xyz, uHoleAxis)) < uHole.w && dot(vWorld - uHole.xyz, uHoleAxis) > -20.0) discard;
        float el = asin(clamp(d.z, -1.0, 1.0)), az = atan(d.y, d.x);
        vec2 q = vec2(az * ${s.ri.toFixed(1)} * max(cos(floor(el * ${s.ri.toFixed(1)} / 1.6) * 1.6 / ${s.ri.toFixed(1)}), 0.05), el * ${s.ri.toFixed(1)});
        c *= 0.88 + 0.2 * fbm(q * 0.05); c *= 0.96 + 0.08 * block(q, 1.6, 3.4);
        c *= 1.0 - 0.16 * ashlar(q, 1.6, 3.4, 0.03, 0.7);` : /* glsl */ `
        c *= 0.86 + 0.28 * vnoise(vWorld.xy * 0.7 + vWorld.z);
        if (vAux.w > 0.5) c *= 1.0 - 0.4 * ashlar(vAux.xy, 0.8, 1.7, 0.02, 0.8);`}
        /* the sum of four hundred small windows, bluish, from above */
        vec3 e = vec3(0.0050, 0.0068, 0.0118) * (0.5 + 0.5 * n.z) * (0.45 + 0.75 * ss(120.0, 10.0, vWorld.z)) * uDay;
        /* the passage: daylight from its mouth, starlight down its stair */
        if (vWorld.y < ${(-14).toFixed(1)} && vWorld.z < ${s.bed(14).toFixed(1)} && abs(vWorld.x) < 9.0 && length(rel) > ${(s.ri + 0.12).toFixed(2)}) {
          float far = vWorld.y - (${s.mouth.toFixed(1)});
          float k = 7.0 / (far * far + 7.0);
          e = uHorizon * k * 0.9 * (0.55 + 0.45 * abs(n.y)) + e * ss(-26.0, -14.0, vWorld.y);
        }
        /* sunbeams */
        for (int i = 0; i < 6; i++) {
          vec4 b = uBeam[i]; if (b.w <= 0.0) continue;
          vec3 r = vWorld - b.xyz; float down = -dot(r, uSun);
          float off = length(r + uSun * down);
          float a = uBeamSize[i];
          float lit = ss(a + 0.0047 * down, a - 0.0047 * down, off) * step(0.0, down);
          vec3 inv = 1.0 / uSun, a0 = (vec3(-1.95, 1.55, 9.0) - vWorld) * inv, a1 = (vec3(1.95, 3.25, 11.1) - vWorld) * inv;
          vec3 lo = min(a0, a1), hi = max(a0, a1);
          float into = max(max(lo.x, lo.y), lo.z), out_ = min(min(hi.x, hi.y), hi.z);
          if (vWorld.z < 9.4 && out_ > max(into, 0.0)) lit = 0.0;
          e += uBeamLight * b.w * lit * max(dot(n, uSun), 0.0);
        }
        vec3 tb = uSpot - vWorld; float d2 = dot(tb, tb);
        e += uBounce * max(dot(n, tb / sqrt(d2 + 0.01)), 0.0) / (d2 + 3.0);
        /* the lamp, the light the vault throws back, and the shadows of the rings */
        if (uLamp > 0.0) {
          vec3 tl = -rel; float l2 = dot(tl, tl); float l = sqrt(l2);
          float cage = 1.0;
          if (l > ${(s.ring + 1.5).toFixed(1)}) for (int i = 0; i < 6; i++) cage *= 1.0 - 0.30 * ss(0.055, 0.008, abs(dot(rel / l, poles[i])));
          e += vec3(1.0, 0.88, 0.68) * uLamp * (max(dot(n, tl / l), 0.0) * cage * 1900.0 / (l2 + 60.0) + 0.09);
        }
        vec3 o = c * e;
        gl_FragColor = vec4(o, 1.0);
      }`,
  });
}

// Four meridian rings, the equator and the tilted band, by the way each faces.
const RING_NORMALS = [
  ...[0, 1, 2, 3].map((k) => [cos((k * PI) / 4 + PI / 8), sin((k * PI) / 4 + PI / 8), 0]),
  [0, 0, 1],
  [-sin(22 * DEG), 0, cos(22 * DEG)],
];

// --- the building

/** A profile spun about the axis, leaving out an arc on the south. */
function spun(b, prof, gap, aux, n = 128) {
  const row = ([r, z]) => {
    const g = gap(r, z);
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = -PI / 2 + g + ((TAU - 2 * g) * i) / n;
      return [r * cos(a), r * sin(a), z, r * (a + PI / 2)];
    });
  };
  for (let j = 0; j + 1 < prof.length; j++) {
    const [lo, hi] = [row(prof[j]), row(prof[j + 1])];
    const [dr, dz] = [prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]];
    const l = hypot(dr, dz) || 1;
    for (let i = 0; i < n; i++) {
      const c = [lo[i], lo[i + 1], hi[i + 1], hi[i]];
      const nn = c.map((p) => { const r = hypot(p[0], p[1]) || 1; return [(p[0] / r) * (dz / l), (p[1] / r) * (dz / l), -dr / l]; });
      b.quad(...c.map((p) => p.slice(0, 3)), c.map((p) => [p[3], Math.abs(dz) > 0.01 ? p[2] : p[1], 0, aux]), nn);
    }
  }
}

/** Part of a sphere between two heights, facing out or in. */
function globe(b, r, zc, z0, z1, aux, { rows = 72, sides = 144, flip = 1, skip } = {}) {
  const [a0, a1] = [z0, z1].map((z) => asin(min(max((z - zc) / r, -1), 1)));
  const at = (i, j) => {
    const [a, t] = [a0 + ((a1 - a0) * i) / rows, (TAU * j) / sides];
    return [cos(a) * cos(t), cos(a) * sin(t), sin(a)];
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < sides; j++) {
      let q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      if (skip?.(q.map((p) => [p[0] * r, p[1] * r, zc + p[2] * r]))) continue;
      if (flip < 0) q = q.reverse();
      b.quad(...q.map((p) => [p[0] * r, p[1] * r, zc + p[2] * r]), q.map(() => [0, 0, 0, aux]), q.map((p) => mul(p, flip)));
    }
}

/** The outside: sphere, drums, terrace, steps, beasts, altar, and the face of the cut. */
function shell(s, material) {
  const b = new Builder();
  for (const name of ["box", "lathe"]) {
    const was = b[name];
    b[name] = (...args) => {
      const from = b.a.length;
      was.apply(b, args);
      for (let i = from + 3; i < b.a.length; i += 4) b.a[i] = 0;
    };
  }
  const { ro, zc, r1, top1, r2, top2, r0, d } = s;
  globe(b, ro, zc, 0.05, d, 2, { rows: 110, sides: 220 });
  const open = (r, z) => asin(min(s.gap(z) / max(r, s.gap(z)), 1));
  const lip = top1 - 0.03 * d;
  // lower drum: its wall, the sides of the bowl, and the cornice across the front
  const wall = Array.from({ length: 17 }, (_, i) => [r1, (lip * i) / 16]);
  spun(b, wall, (r, z) => asin(min(s.gap(z) / r1, 1)), 1, 160);
  for (const e of [-1, 1])
    for (let i = 0; i < 16; i++) {
      const [z0, z1] = [wall[i][1], wall[i + 1][1]];
      const at = (z, k) => {
        const g = s.gap(z);
        const y1 = -sqrt(r1 * r1 - g * g);
        const belly = max(sqrt(max(ro * ro - (z - zc) ** 2, 0)), 17);
        const [x0, y0] = [min(sqrt(belly * belly - 100), g), -9];
        return [e * (g + (x0 - g) * k), y1 + (y0 - y1) * k ** 0.92, z];
      };
      for (let j = 0; j < 8; j++) {
        const q = [at(z0, j / 8), at(z0, (j + 1) / 8), at(z1, (j + 1) / 8), at(z1, j / 8)];
        if (e > 0) q.reverse();
        b.quad(...q, q.map((p) => [p[1], p[2], 0, 1]));
      }
    }
  const c1 = 0.02 * d;
  const none = () => 0;
  spun(b, [[r1 - c1, lip], [r1, lip], [r1 + c1 * 0.7, lip + 1.4], [r1 + c1 * 0.7, lip + 1.5], [r1 + c1, lip + 1.5], [r1 + c1, top1], [r2, top1]], none, 0, 192);
  spun(b, [[r1 - c1, lip], [r1 - c1 - 0.01, lip + 1.2], [ro * 0.90, lip + 1.2]], none, 0, 128); // the soffit across the bowl
  // brackets under the cornice
  const many = 210;
  for (let i = 0; i < many; i++) {
    const a = (TAU * (i + 0.5)) / many;
    b.box([(r1 + 0.9) * cos(a), (r1 + 0.9) * sin(a), lip - 0.2], [1.1, 1.8, 1.6], a - PI / 2);
  }
  // upper drum
  spun(b, [[r2, top1], [r2, top2 - 2.4]], none, 1, 160);
  spun(b, [[r2, top2 - 2.4], [r2 + 1.4, top2 - 2], [r2 + 1.4, top2], [sqrt(ro * ro - (top2 - zc) ** 2) - 0.5, top2]], none, 0, 160);
  // terrace, with broad steps in the middle of its front
  const foot = s.steps.foot;
  spun(b, [[r0, foot - 1], [r0, 0]], (r) => asin(s.steps.half / r), 1, 192);
  const front = -sqrt(r0 * r0 - s.steps.half ** 2);
  const n = 28;
  for (let i = 0; i < n; i++) {
    const y = front - s.steps.run * (1 - i / n);
    const [z0, z1] = [foot * (1 - i / n), foot * (1 - (i + 1) / n)];
    const y1 = front - s.steps.run * (1 - (i + 1) / n);
    const h = s.steps.half;
    b.quad([-h, y, z0], [h, y, z0], [h, y, z1], [-h, y, z1], [[-h, z0, 0, 0], [h, z0, 0, 0], [h, z1, 0, 0], [-h, z1, 0, 0]]);
    b.quad([-h, y, z1], [h, y, z1], [h, y1, z1], [-h, y1, z1]);
  }
  for (const e of [-1, 1]) b.box([e * (s.steps.half + 1.2), front - s.steps.run / 2 + 1, foot - 1], [2.4, s.steps.run + 3, 1 - foot + 0.8]);
  // the tunnel's mouth: an arch in a plain wall, running back to a low door
  mouth(b, s);
  // plinths and beasts
  const { x: [xa, xb], y, plinth } = s.beasts;
  for (const e of [-1, 1]) {
    b.box([(e * (xa + xb)) / 2, y, 0], [xb - xa + 5, 8, plinth]);
    b.box([(e * (xa + xb)) / 2, y, plinth], [xb - xa + 5.6, 8.6, 0.35]);
    for (const x of [xa, xb]) beast(b, [e * x, y, plinth + 0.35], 1.25);
  }
  // two flights up to the altar, and the block that stands below it
  const flight = 34;
  for (const e of [-1, 1])
    for (let i = 0; i < flight; i++) {
      const a = (-90 + e * (13 - (11.4 * (i + 0.5)) / flight)) * DEG;
      const r = r2 + 3.4;
      b.box([r * cos(a), r * sin(a), top1], [((11.4 * DEG) / flight) * r * 1.06, 6.4, ((top2 - top1) * (i + 1)) / flight], a + PI / 2);
    }
  b.box([0, -r2 - 3.4, top1], [5.2, 6.4, top2 - top1]);
  b.box([0, -r2 - 2.4, top2], [4.4, 4.4, 1.2]);
  b.box([0, -r2 - 2.4, top2 + 1.2], [3, 3, 2.2]);
  b.lathe([[0, 0], [1.9, 0], [2.1, 0.8], [1.7, 1.0], [0, 0.8]], [0, -r2 - 2.4, top2 + 3.4], 20);
  b.box([0, -r2 - 18, top1], [6, 3.4, 1]);
  b.box([0, -r2 - 18, top1 + 1], [5, 2.6, 2.2]);
  const whole = b.mesh(material);
  whole.name = "shell";
  // the cut, on the plane of the axis: seen once the front has gone
  const c = new Builder();
  cut(c, s);
  const face = c.mesh(material, { cast: false });
  face.name = "cut";
  return [whole, face];
}

function mouth(b, s) {
  const [w, h] = [s.arch[0] / 2, s.arch[1]];
  const spring = h - w;
  const y = s.mouth - 2;
  const ring = [[-w, 0], [-w, max(spring, 0.01)]];
  for (let i = 1; i < 24; i++) ring.push([-w * cos((PI * i) / 24), spring + w * sin((PI * i) / 24)]);
  ring.push([w, max(spring, 0.01)], [w, 0]);
  const outer = [[-15, 0], ...ring.slice(0), [15, 0], [15, 11], [-15, 11]];
  b.flat(outer.reverse(), [], ([x, z]) => [x, y, z], [0, -1, 0], ([x, z]) => [x, z, 0, 1]);
  b.quad([-15, y, 11], [15, y, 11], [15, y + 9, 11], [-15, y + 9, 11]);
  for (const e of [-1, 1]) {
    const q = [[e * 15, y, 0], [e * 15, y + 9, 0], [e * 15, y + 9, 11], [e * 15, y, 11]];
    b.quad(...(e > 0 ? q : q.reverse()), [[0, 0, 0, 1], [9, 0, 0, 1], [9, 11, 0, 1], [0, 11, 0, 1]]);
  }
  // a quarter dome closing on the door, as the sections draw it
  const back = y + w;
  const rows = 8;
  for (let j = 0; j < rows; j++) {
    const at = (p, k) => { const t = (PI / 2) * (k / rows); return [p[0] * (0.4 + 0.6 * cos(t)), y + (back - y) * sin(t), p[1] * (0.72 + 0.28 * cos(t))]; };
    for (let i = 0; i + 1 < ring.length; i++) b.quad(at(ring[i], j), at(ring[i], j + 1), at(ring[i + 1], j + 1), at(ring[i + 1], j), [[i, j * 1.5, 0, 0], [i, j * 1.5 + 1.5, 0, 0], [i + 1, j * 1.5 + 1.5, 0, 0], [i + 1, j * 1.5, 0, 0]]);
  }
  // the wall round the door
  const end = ring.map((p) => [p[0] * 0.4, p[1] * 0.72]);
  const { half, high } = s.way;
  b.flat([[-w * 0.4, 0], [-half, 0], [-half, high], [half, high], [half, 0], [w * 0.4, 0], ...end.slice(1, -1).reverse()], [], ([x, z]) => [x, back, z], [0, -1, 0], ([x, z]) => [x, z, 0, 0]);
}

/** A crouching beast: a sphinx or a lion, too small in the drawing to say. */
function beast(b, [x, y, z], k) {
  const at = (u, v, h) => [x + u * k, y + v * k, z + h * k];
  const egg = (c, r, squash = [1, 1, 1]) => {
    const rows = 7, sides = 12;
    const p = (i, j) => { const [a, t] = [-PI / 2 + (PI * i) / rows, (TAU * j) / sides]; return [cos(a) * cos(t), cos(a) * sin(t), sin(a)]; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
      const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)];
      b.quad(...q.map((n) => at(c[0] + n[0] * r * squash[0], c[1] + n[1] * r * squash[1], c[2] + n[2] * r * squash[2])), null, q.map((n) => unit([n[0] / squash[0], n[1] / squash[1], n[2] / squash[2]])));
    }
  };
  b.box(at(0, 0, 0), [2.3 * k, 6 * k, 0.4 * k]);
  egg([0, 0.4, 1.35], 1, [0.8, 2.1, 0.85]); // body
  egg([0, 1.7, 1.15], 1, [1.0, 1.0, 0.9]); // haunches
  egg([0, -1.15, 1.7], 1, [0.72, 0.8, 1.15]); // chest
  egg([0, -1.5, 2.95], 0.62, [0.95, 1, 1.1]); // head
  egg([0, -1.25, 2.85], 0.85, [1.05, 0.6, 1]); // mane or headdress
  for (const e of [-1, 1]) b.box(at(0.55 * e, -2.1, 0.4), [0.5 * k, 2.3 * k, 0.55 * k]);
}

/** The faces of the section on the plane y = 0. */
function cut(b, s) {
  const { ro, ri, zc, r1, top1, r2, top2, d } = s;
  const lip = top1 - 0.03 * d;
  const face = (ring, holes = []) => b.flat(ring, holes, ([x, z]) => [x, 0, z], [0, -1, 0], ([x, z]) => [x, z, 0, 4]);
  const arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => [r * cos(a0 + ((a1 - a0) * i) / n), zc + r * sin(a0 + ((a1 - a0) * i) / n)]);
  const join = asin((top2 - zc) / ro);
  const inn = ri + 0.15; // a hair behind the vault's own face
  const pw = s.way.platform[0] / 2;
  const low = -acos((pw + 1.2) / inn);
  const [g0, gz, gr] = s.gallery;
  for (const e of [1, -1]) {
    const half = [
      [0, s.way.floor], [pw, s.way.floor], [pw + 1.08, s.way.floor - 0.54], ...arc(inn, low, PI / 2, 90), ...arc(ro, PI / 2, join, 60),
      [r2 + 1.4, top2], [r2 + 1.4, top2 - 2.4], [r2, top2 - 2.4], [r2, top1], [r1 + 0.02 * d, top1], [r1 + 0.02 * d, lip], [r1, lip], [r1, 0], [0, 0],
    ].map(([x, z]) => [e * x, z]);
    const vault = [[g0, gz], ...Array.from({ length: 17 }, (_, i) => [g0 + gr * cos((PI / 2) * (i / 16)), gz + gr * sin((PI / 2) * (i / 16))])].map(([x, z]) => [e * x, z]);
    face(half, [vault]);
    b.flat(vault, [], ([x, z]) => [x, 14, z], [0, -1, 0], () => [0, 0, 0, 5]); // the gallery runs on, dark
    for (let i = 0; i < vault.length; i++) {
      const [p, q] = [vault[i], vault[(i + 1) % vault.length]];
      b.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 14, q[1]], [p[0], 14, p[1]], [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 5], [0, 0, 0, 5]]);
    }
  }
}

/** Inside: the passage, the stair, the platform and the tomb. */
function crypt(s) {
  const b = new Builder();
  const { way: { half, high, stair: [y0, y1], floor, platform }, mouth, tomb } = s;
  const door = mouth - 2 + s.arch[0] / 2;
  const wall = [0.44, 0.41, 0.35];
  b.color = wall;
  const head = -14;
  const lay = (a, c, e, f) => b.quad(a, c, e, f, [a, c, e, f].map((p) => [p[1], Math.abs(a[0] - c[0]) < 0.01 && Math.abs(c[0] - e[0]) < 0.01 ? p[2] : p[0], 0, 1]));
  const slope = (y) => (y < y0 ? 0 : (floor * (y - y0)) / (y1 - y0));
  // floor and roof, let into the walls
  const wide = half + 0.06;
  lay([-wide, door, 0], [wide, door, 0], [wide, y0, 0], [-wide, y0, 0]);
  lay([wide, door, high], [-wide, door, high], [-wide, y0, high], [wide, y0, high]);
  lay([wide, y0, high], [-wide, y0, high], [-wide, head, s.bed(head) - 0.7], [wide, head, s.bed(head) - 0.7]);
  lay([wide, head, s.bed(head) - 0.7], [-wide, head, s.bed(head) - 0.7], [-wide, head, s.bed(head) + 0.02], [wide, head, s.bed(head) + 0.02]);
  // walls, following the stair up to the floor of the sphere
  for (const e of [-1, 1]) {
    const x = e * half;
    const ys = [door, -34, y0, -17.5, head - 0.001, -12, -10, -8, y1];
    for (let i = 0; i + 1 < ys.length; i++) {
      const top = (y) => (y <= y0 ? high : y <= head ? high + ((s.bed(head) - 0.7 - high) * (y - y0)) / (head - y0) : max(s.bed(hypot(y, half)), floor));
      const [p, q] = [ys[i], ys[i + 1]];
      const w = [[x, p, slope(p) - 0.4], [x, q, slope(q) - 0.4], [x, q, i === 4 ? top(q) : top(q)], [x, p, i === 4 ? s.bed(hypot(head, half)) : top(p)]];
      b.quad(...(e < 0 ? w : w.reverse()), w.map((v) => [v[1], v[2], 0, 1]));
    }
  }
  // a curb round the opening in the sphere's floor
  b.color = [0.5, 0.47, 0.41];
  for (const e of [-1, 1])
    for (let i = 0; i < 16; i++) {
      const [p, q] = [head + ((y1 - head) * i) / 16, head + ((y1 - head) * (i + 1)) / 16];
      const [zp, zq] = [p, q].map((y) => max(s.bed(hypot(y, half + 0.4)), floor) + 0.32);
      const [xa, xb] = [e * (half - 0.02), e * (half + 0.42)];
      const f = [[xa, p, zp], [xb, p, zp], [xb, q, zq], [xa, q, zq]];
      b.quad(...(e > 0 ? f : f.reverse()));
      for (const x of [xa, xb]) b.quad([x, p, zp - 0.9], [x, q, zq - 0.9], [x, q, zq], [x, p, zp]);
    }
  b.box([0, head - 0.2, s.bed(head) - 0.75], [2 * half + 0.84, 0.44, 1.15]);
  b.color = wall;
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const [ya, yb] = [y0 + ((y1 - y0) * i) / steps, y0 + ((y1 - y0) * (i + 1)) / steps];
    const [za, zb] = [(floor * i) / steps, (floor * (i + 1)) / steps];
    b.quad([-wide, ya, za], [wide, ya, za], [wide, ya, zb], [-wide, ya, zb]);
    b.quad([-wide, ya, zb], [wide, ya, zb], [wide, yb, zb], [-wide, yb, zb]);
  }
  // the platform: open to the stair on the south, with steps down on the other sides
  b.color = [0.5, 0.47, 0.41];
  const [pw, pl] = platform.map((k) => k / 2);
  const c = 3.0;
  const deck = (hw, z) => {
    const ring = [[-hw, y1 - (hw - pw)], [-half, y1 - (hw - pw)], [-half, y1], [half, y1], [half, y1 - (hw - pw)], [hw, y1 - (hw - pw)], [hw, c + pl + (hw - pw)], [-hw, c + pl + (hw - pw)]];
    b.flat(ring, [], (q) => [...q, z], [0, 0, 1], (q) => [q[0], q[1], 0, 1]);
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (i !== 2) b.quad([...p, z - 0.6], [...q, z - 0.6], [...q, z], [...p, z]); });
  };
  deck(pw, floor);
  for (let i = 1; i < 4; i++) deck(pw + i * 0.36, floor - i * 0.18);
  // the tomb: a sarcophagus with a gabled lid and horns at its corners
  const [tx, ty] = tomb;
  b.color = [0.36, 0.34, 0.31];
  b.box([tx, ty, floor], [5.0, 2.9, 0.4]);
  b.box([tx, ty, floor + 0.4], [4.5, 2.4, 0.35]);
  const [L, W, z0, z1] = [1.95, 0.85, floor + 0.75, floor + 2.0];
  const box = (l, w, z) => [[-l, ty - w, z], [l, ty - w, z], [l, ty + w, z], [-l, ty + w, z]];
  const [lo, hi, eave] = [box(L * 0.9, W * 0.82, z0), box(L, W, z1), box(L + 0.14, W + 0.12, z1)];
  const top = box(L + 0.14, W + 0.12, z1 + 0.2);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(lo[i], lo[j], hi[j], hi[i]);
    b.quad(eave[i], eave[j], top[j], top[i]);
  }
  b.quad(...[...eave].reverse());
  const [ra, rb] = [[-L - 0.14, ty, z1 + 0.85], [L + 0.14, ty, z1 + 0.85]];
  b.quad(top[0], top[1], rb, ra);
  b.quad(top[2], top[3], ra, rb);
  b.tri(top[1], top[2], rb);
  b.tri(top[3], top[0], ra);
  for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.lathe([[0.3, 0], [0.3, 0.3], [0.2, 0.62], [0, 0.78]], [px * L, ty + py * W, z1 + 0.18], 8);
  return b;
}

/** Someone: a coat, shoulders and a head, and perhaps a wide skirt or a hat. */
function person(b, [x, y, z], rnd, tones) {
  const k = rnd(0.94, 1.06);
  b.color = tones[Math.floor(rnd() * tones.length)];
  const skirt = rnd() < 0.45;
  const a = rnd(0, TAU);
  b.lathe(skirt ? [[0.52, 0], [0.42, 0.5], [0.17, 1.02], [0.23, 1.3], [0.08, 1.42]] : [[0.17, 0], [0.2, 0.8], [0.24, 0.85], [0.2, 1.1], [0.25, 1.38], [0.08, 1.48]], [x, y, z], 8);
  b.color = [0.42, 0.3, 0.22];
  b.lathe([[0.07, 0], [0.11, 0.1], [0.11, 0.2], [0, 0.29]], [x, y, z + (skirt ? 1.4 : 1.46) * k], 7);
  if (!skirt) {
    b.color = [0.05, 0.045, 0.045];
    b.lathe([[0, 0], [0.24, 0.02], [0.13, 0.05], [0.12, 0.13], [0, 0.15]], [x + 0.02 * cos(a), y, z + 1.67 * k], 7);
  }
}

/** The armillary sphere: four meridians, the equator, the tilted band, and the
 *  smaller rings in the drawing, hung on a rod from the crown. */
function armillary(s) {
  const b = new Builder();
  b.color = [0.30, 0.23, 0.13];
  const r = s.ring;
  const circle = (normal, radius, width, depth, centre = [0, 0, 0], arc = [0, TAU]) => {
    const u = unit(cross(normal, Math.abs(normal[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1]));
    const w = cross(normal, u);
    const n = 96;
    const out = (i) => add(mul(u, cos(arc[0] + ((arc[1] - arc[0]) * i) / n)), mul(w, sin(arc[0] + ((arc[1] - arc[0]) * i) / n)));
    b.sweep(Array.from({ length: n + 1 }, (_, i) => add(centre, mul(out(i), radius))), (i) => [normal, out(i)], width, depth, arc[1] - arc[0] < TAU - 0.01);
  };
  for (const n of RING_NORMALS.slice(0, 5)) circle(n, r, 0.42, 0.42);
  circle(RING_NORMALS[5], r - 0.5, 2.0, 0.3);
  b.tube([[0, 0, -r], [0, 0, -2.0]], 0.2, 8);
  b.tube([[0, 0, 2.0], [0, 0, s.ri - 0.1]], 0.2, 8);
  b.tube([[-r, 0, 0], [-1.8, 0, 0]], 0.16, 8);
  b.tube([[1.8, 0, 0], [r, 0, 0]], 0.16, 8);
  circle([0, 1, 0], 3.7, 0.3, 0.3);
  circle([0, 1, 0], 8.4, 0.28, 0.28, [0, 0, 0], [-0.9 + PI / 2 + 0.25, TAU - 1.75 + PI / 2]);
  circle([0, 1, 0], 2.1, 0.24, 0.24, [8.6, 0, 0]);
  const g = b.geometry();
  return g;
}

// --- flight

export const stops = [
  { t: 0, title: "Cenotaph for Newton", text: "Boullée drew this in 1784. The sphere is about {diameter} metres across, judged from the figures he put beside it. He named no site, so here it stands on a plain." },
  { t: 15, title: "The way in", text: "The front of the drum is cut away to show the underside of the sphere. The tunnel opens at its lowest point." },
  { t: 28, title: "Underneath", text: "A low passage runs in under the vault, climbs a stair, and comes up beside the tomb." },
  { t: 39, title: "Night, at noon", text: "Each star is a hole through the vault. The drawing gives no date for its sky. This flight uses the one over London on the night Newton died, in March 1727. The large disc is the Moon." },
  { t: 54, title: "The Sun behind a star", text: "In his section the holes slope down towards the tomb. If it faced south at the latitude of Paris, this one, Spica, would let the Sun through on to it a little after noon, for a few days in {months}." },
  { t: 68, title: "Off the axis", text: "From the tomb every hole shows open sky. Rise away from it and most of them close to a glimmer." },
  { t: 83, title: "Outside", text: "The largest masonry domes then standing, in Florence and Rome, spanned a little over forty metres. This is more than three times as wide." },
  { t: 97, title: "Dusk", text: "Rings of clipped trees stand on each level, and smoke rises from an altar over the entrance." },
  { t: 109, title: "Day, after dark", text: "At night a lamp in an armillary sphere hangs at the centre and lights the whole room. With the front half taken away, this is Boullée’s second section." },
];

export async function make({ facts, load, stage }) {
  const sky = await load("stars.json");
  const f = facts["newton-cenotaph"];
  const s = shapeOf(f);
  const scene = new T.Scene();
  const day = new Air(scene, { ground: [0.5, 0.45, 0.33], shadow: 205, map: 3072 });
  day.focus.set(0, -10, 45);
  day.moon.set(-0.52, -0.5, 0.55).normalize();
  air.uScale.value = 320;
  lamp.uC.value.set(0, 0, s.zc);
  uOpen.value = 0;
  lamp.uLamp.value = 0;
  const rnd = dice(1784);

  // the stars, as holes
  const holes = sky.stars.map((r) => bore(s, r));
  const moon = bore(s, [...sky.wanderers.Moon.slice(0, 2), 0]);
  moon.radius = 1.45; // as large as the disc in the day section
  const spica = holes[sky.names.Spica];

  // The hour and the season when the Sun stands behind Spica's hole.
  const p = f.latitude * DEG;
  const [ax, ay, az] = spica.axis;
  const declination = asin(sin(p) * az + cos(p) * ay) / DEG;
  const noonish = 12 + atan2(-ax, cos(p) * az - sin(p) * ay) / DEG / 15;

  const beams = {
    uniforms: {
      uBeam: { value: Array.from({ length: 6 }, () => new T.Vector4()) },
      uBeamSize: { value: new Array(6).fill(1) },
      uBeamLight: { value: new T.Vector3() },
      uSpot: { value: new T.Vector3(...s.tomb) },
      uBounce: { value: new T.Vector3() },
      uDay: { value: 1 },
      uHole: { value: new T.Vector4(...spica.inner, spica.radius) },
      uHoleAxis: { value: new T.Vector3(...spica.axis) },
    },
    glsl: `uniform vec4 uBeam[6]; uniform float uBeamSize[6]; uniform vec3 uBeamLight, uSpot, uBounce, uHoleAxis; uniform float uDay; uniform vec4 uHole;`,
  };

  // outside
  const ashlar = stone(s);
  ashlar.onBeforeCompile = ((was) => (sh) => {
    was(sh);
    sh.uniforms.uHole = { value: new T.Vector4(...spica.outer, spica.radius) };
    sh.uniforms.uHoleAxis = beams.uniforms.uHoleAxis;
    sh.fragmentShader = sh.fragmentShader
      .replace("uniform vec3 uWarm;", "uniform vec3 uWarm; uniform vec4 uHole; uniform vec3 uHoleAxis;")
      .replace("} else if (kind > 1.5) {", "} else if (kind > 1.5) {\n if (length(cross(vWorld - uHole.xyz, uHoleAxis)) < uHole.w && dot(vWorld - uHole.xyz, uHoleAxis) > -20.0) discard;");
  })(ashlar.onBeforeCompile);
  const [building, section] = shell(s, ashlar);
  scene.add(building, section);

  // inside
  const vaultStone = inside(s, beams, "vault");
  const cryptStone = inside(s, beams, "crypt");
  {
    const b = new Builder();
    b.color = [0.60, 0.57, 0.51];
    const { half, stair } = s.way;
    globe(b, s.ri, s.zc, 0, s.d, 0, {
      rows: 100, sides: 200, flip: -1,
      skip: (q) => q.every(([x, y, z]) => z < 20 && Math.abs(x) < half + 0.1 && y > -14.2 && y < stair[1] + 1),
    });
    const m = b.mesh(vaultStone, { cast: true, receive: true });
    m.name = "vault";
    scene.add(m);
    // the narrow cells the coarse grid cannot cut are cut in the shader
    vaultStone.fragmentShader = vaultStone.fragmentShader.replace("vec3 d = normalize(rel);", `vec3 d = normalize(rel);
        if (vWorld.z < 20.0 && abs(vWorld.x) < ${half.toFixed(2)} && vWorld.y > -14.0 && vWorld.y < ${stair[1].toFixed(2)}) discard;`);
    const c = crypt(s).mesh(cryptStone);
    c.name = "crypt";
    scene.add(c);
  }
  // the bore of Spica's hole
  const tunnel = new T.Mesh(
    (() => {
      const b = new Builder();
      const back = add(spica.inner, mul(spica.axis, -1.2));
      b.tube([back, lerp(back, spica.outer, 0.5), add(spica.outer, mul(spica.axis, 1.0))], spica.radius, 28);
      return b.geometry();
    })(),
    shader({
      side: T.DoubleSide,
      uniforms: { uOpen, C: lamp.uC, far: { value: new T.Vector3(...spica.outer) }, uHoleAxis: beams.uniforms.uHoleAxis },
      vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `${OPEN} varying vec3 vWorld; uniform vec3 C, far, uHoleAxis;
        void main(){
          part(vWorld);
          float r = length(vWorld - C); if (r > ${s.ro.toFixed(2)} || r < ${s.ri.toFixed(2)}) discard;
          float in_ = dot(far - vWorld, uHoleAxis);
          vec3 c = vec3(0.55, 0.5, 0.42) * (0.75 + 0.5 * vnoise(vWorld.xy * 3.0 + vWorld.z * 2.0)) * (0.8 + 0.4 * vnoise(vWorld.xz * 19.0 + in_ * 7.0));
          c *= 1.0 - 0.45 * ss(0.03, 0.01, abs(fract(in_ / 1.6) - 0.5));
          float a = ${spica.radius.toFixed(3)};
          gl_FragColor = vec4(c * (skyAt(uHoleAxis) + vec3(0.25, 0.22, 0.17) * ss(0.0, 0.3, uSun.z)) * (0.07 + a * a / (a * a + in_ * in_ * 0.12)), 1.0);
        }`,
    }),
  );
  scene.add(tunnel);

  // every other hole, from outside: a dark mouth in the stone
  {
    const g = new T.CircleGeometry(1, 20);
    const m = shader({
      side: T.DoubleSide,
      uniforms: { uOpen },
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = position.xy; vec4 w = instanceMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `${OPEN} varying vec2 vUv; varying vec3 vWorld; void main(){ part(vWorld); float r = length(vUv); vec3 c = mix(vec3(0.012, 0.011, 0.01), skyAt(vec3(0.0, 0.0, 1.0)) * 0.16, ss(0.55, 1.0, r) * ss(-0.4, 1.0, dot(normalize(vUv), vec2(0.0, -1.0)))); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0); }`,
    });
    const list = [...holes.filter((h) => h !== spica), moon];
    const marks = new T.InstancedMesh(g, m, list.length);
    list.forEach((h, i) => {
      const o = new T.Object3D();
      const n = unit(sub(h.outer, [0, 0, s.zc]));
      o.position.set(...add(h.outer, mul(n, 0.03)));
      o.up.set(0, 0, 1);
      o.lookAt(...add(h.outer, mul(n, 2)));
      const slant = 1 / max(dot(n, h.axis), 0.4); // a slanted bore opens as an oval
      o.scale.set(h.radius, h.radius * slant, 1);
      o.updateMatrix();
      marks.setMatrixAt(i, o.matrix);
    });
    marks.frustumCulled = false;
    scene.add(marks);
  }

  // and from inside: sky, if the eye is in line with the bore
  const stars = (() => {
    const list = [...holes.filter((h) => h !== spica), moon];
    const n = list.length;
    const g = new T.BufferGeometry();
    const [pos, axis, more] = [0, 1, 2].map(() => new Float32Array(n * 3));
    list.forEach((h, i) => {
      const inner = add(h.inner, mul(unit(sub([0, 0, s.zc], h.inner)), 0.25));
      pos.set(inner, i * 3);
      axis.set(h.axis, i * 3);
      more.set([h.radius, h.long, h === moon ? 1 : 0], i * 3);
    });
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("axis", new T.BufferAttribute(axis, 3));
    g.setAttribute("more", new T.BufferAttribute(more, 3));
    const m = shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { uOpen, uLamp: lamp.uLamp, uDay: beams.uniforms.uDay, px: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute vec3 axis, more; varying vec3 vWorld, vAxis; varying float vSeen, vMoon, vSoft, vSize; uniform float px;
        void main(){
          vWorld = position; vAxis = axis; vMoon = more.z;
          vec4 p = viewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * vec4(p.xyz * (1.0 - min(4.0 / length(p.xyz), 0.5)), 1.0);
          vec3 look = normalize(position - cameraPosition);
          /* how much of the far mouth shows through the near one */
          float off = acos(clamp(dot(look, axis), -1.0, 1.0));
          float x = clamp(tan(min(off, 1.4)) * more.y / (2.0 * more.x), 0.0, 1.0);
          vSeen = 0.05 + 0.95 * (1.0 - 1.27 * x + 0.27 * x * x * x);
          float want = mix(2.0, 2.8, smoothstep(20.0, 80.0, -p.z)) * more.x * px / max(-p.z, 0.5);
          float size = max(want, 2.2);
          vSoft = 1.6 / size; vSize = want * want / (size * size);
          gl_PointSize = min(size, 400.0) + 1.0;
        }`,
      fragmentShader: /* glsl */ `
        ${OPEN} varying vec3 vWorld, vAxis; varying float vSeen, vMoon, vSoft, vSize; uniform float uDay, uLamp;
        void main(){
          part(vWorld);
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float disc = ss(1.0, 1.0 - min(vSoft * 1.6, 0.95), r);
          /* clouds going over outside dim them in turn */
          float veil = 0.62 + 0.5 * ss(0.25, 0.7, fbm(vAxis.xy * 2.4 / (vAxis.z + 0.2) + vec2(uClock * 0.03, 0.0)));
          vec3 sky = skyAt(vAxis) * veil; sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.5, 0.2))) * vec3(1.05, 1.0, 0.94), 0.45);
          sky *= vMoon > 0.5 ? 0.6 : 2.6;
          gl_FragColor = vec4(sky * vSeen * disc * mix(1.0, vSize, 0.75) * (uDay + 0.04), 1.0);
        }`,
    });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  })();

  // the sunbeams, as light on dust
  const shafts = Array.from({ length: 6 }, () => {
    const g = new T.CylinderGeometry(1, 1, 1, 24, 1, true);
    g.rotateX(PI / 2);
    g.translate(0, 0, 0.5);
    const m = shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { power: { value: 0 }, light: beams.uniforms.uBeamLight, width: { value: 1 } },
      vertexShader: "varying vec3 vWorld, vN; varying float vAlong; void main(){ vAlong = position.z; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `
        varying vec3 vWorld, vN; varying float vAlong; uniform float power; uniform vec3 light;
        void main(){
          vec3 v = normalize(vWorld - cameraPosition);
          float face = abs(dot(normalize(vN), v));
          float side = max(sqrt(1.0 - pow(dot(v, uSun), 2.0)), 0.12); /* the longer the way through, the more dust */
          vec2 q = vWorld.xz * 0.5 + vWorld.y * 0.23;
          float dust = 0.35 + 0.8 * vnoise(q * 0.22 + uClock * 0.05) * (0.6 + 0.8 * vnoise(q * 0.9 - uClock * 0.07)) + 0.2 * vnoise(q * 4.0 - uClock * 0.11);
          float ends = ss(0.0, 0.01, vAlong) * ss(1.0, 0.985, vAlong);
          float near = ss(0.5, 5.0, length(vWorld - cameraPosition));
          gl_FragColor = vec4(light * power * pow(face, 2.6) / side * dust * ends * near * 0.019, 1.0);
        }`,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  // motes drifting in the beam, close to
  const motes = (() => {
    const n = 900;
    const g = new T.BufferGeometry();
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [a, r, z] = [rnd(0, TAU), sqrt(rnd()), rnd()];
      pos.set([r * cos(a), r * sin(a), z], i * 3);
    }
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const m = shader({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false,
      uniforms: { power: { value: 0 }, light: beams.uniforms.uBeamLight },
      vertexShader: /* glsl */ `varying float vA; uniform float uClock;
        void main(){ vec3 q = position; q.xy += 0.12 * vec2(sin(uClock * 0.3 + q.z * 90.0), cos(uClock * 0.23 + q.z * 70.0)); q.z = fract(q.z + uClock * 0.0006);
          vec4 p = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * p; float d = -p.z; gl_PointSize = clamp(9.0 / d, 1.0, 2.6); vA = (1.0 - smoothstep(5.0, 26.0, d)) * smoothstep(0.3, 1.5, d) * (1.0 - smoothstep(0.85, 1.0, length(q.xy))) * (0.4 + 0.6 * fract(q.z * 977.0)); }`,
      fragmentShader: "varying float vA; uniform float power; uniform vec3 light; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(light * power * vA * max(1.0 - r, 0.0) * 0.4, 1.0); }",
    });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  })();

  // people
  const muted = [[0.10, 0.09, 0.09], [0.22, 0.17, 0.12], [0.33, 0.29, 0.22], [0.16, 0.2, 0.26], [0.34, 0.12, 0.09], [0.45, 0.4, 0.32], [0.12, 0.16, 0.12]];
  {
    const b = new Builder();
    for (let i = 0; i < 150; i++) {
      const far = rnd();
      person(b, [rnd(-1, 1) * (far < 0.6 ? 34 : 15), far < 0.6 ? rnd(-150, -56) : rnd(-420, -172), far < 0.6 ? 0 : s.steps.foot], rnd, muted);
    }
    for (let i = 0; i < 16; i++) person(b, [rnd(-26, 26), -s.r2 - rnd(12, 30), s.top1], rnd, muted);
    const cloth = dress(new T.MeshLambertMaterial({ vertexColors: true }), { key: "cloth18", uniforms: { uOpen, ...lamp }, head: `uniform vec3 uWarm; uniform float uLamp; uniform vec3 uC; ${OPEN}`, color: "if (vWorld.z > 20.0) part(vWorld);", glow: LAMPLIT });
    scene.add(b.mesh(cloth));
    const q = new Builder();
    const round = [[-3.1, -1.5], [-3.6, 1.2], [3.3, 0.2], [3.0, 5.4], [-2.4, 6.3], [1.6, -3.4], [0.4, 6.6], [-3.7, 4.2]];
    for (const [x, y] of round) person(q, [x, y, s.way.floor], rnd, muted);
    for (let i = 0; i < 44; i++) {
      const [a, r] = [rnd(-0.35, PI + 0.35), rnd(7.5, 23)];
      const [x, y] = [r * cos(a), 1.5 + r * sin(a)];
      if (Math.abs(x) < 5.5 && y < 9) continue;
      person(q, [x, y, s.bed(hypot(x, y)) - 0.02], rnd, muted);
    }
    for (const [x, y] of [[-1.6, -31.5], [-1.5, -32.6], [1.65, -25]]) person(q, [x, y, 0], rnd, muted);
    scene.add(q.mesh(cryptStone));
  }

  // cypresses: one shape, many times
  {
    const g = new Builder();
    g.lathe([[0.16, 0], [0.13, 1.6]], [0, 0, 0], 5);
    const [rows, sides] = [9, 9];
    const prof = (t) => 1.75 * Math.pow(sin(PI * Math.pow(t, 0.62)), 0.8) + 0.02;
    const r2 = dice(9);
    const grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: sides }, (_, j) => {
      const [t, a] = [i / rows, (TAU * j) / sides + i * 0.35];
      const r = prof(t) * (0.82 + 0.36 * r2());
      return [r * cos(a), r * sin(a), 1.2 + 9.3 * t + (i && i < rows ? r2(-0.25, 0.25) : 0)];
    }));
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      g.quad(grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j], [[0, i, 0, 1], [0, i, 0, 1], [0, i + 1, 0, 1], [0, i + 1, 0, 1]]);
    }
    const spots = [];
    for (const [r, z, rings, front] of [[s.r2, s.top2, 2, 0], [s.r1, s.top1, 4, 24], [s.r0 - 2, 0, 4, 26]])
      for (let q = 0; q < rings; q++) {
        const rr = r - 3.0 - (q + (q > 1 ? 0.45 : 0)) * (rings === 2 ? 2.9 : 5.0);
        const n = Math.round((TAU * rr) / 3.3);
        for (let i = 0; i < n; i++) {
          const a = -90 + (360 * (i + 0.5)) / n;
          if (Math.abs(((a + 270) % 360) - 180) <= front) continue;
          if (rr < (z === s.top2 ? s.ro + 1.9 : z === s.top1 ? s.r2 + 3 : s.r1 + 3)) continue;
          spots.push([rr * cos(a * DEG), rr * sin(a * DEG), z]);
        }
      }
    const leaf = dress(new T.MeshLambertMaterial({ color: 0xffffff }), {
      key: "cypress",
      uniforms: { uOpen, ...lamp },
      vertexHead: "attribute vec4 aux; varying vec2 vLeaf;",
      vertex: "vLeaf = vec2(aux.w, position.z);",
      head: `varying vec2 vLeaf; uniform vec3 uWarm; uniform float uLamp; uniform vec3 uC; ${OPEN}`,
      color: /* glsl */ `if (vWorld.z > 20.0) part(vWorld);
        float seed = hash1(floor(vWorld.xy * 0.3));
        vec3 c = mix(vec3(0.12, 0.09, 0.06), vec3(0.055, 0.085, 0.034) * (0.75 + 0.6 * seed), step(0.5, vLeaf.x));
        c *= (0.45 + 0.75 * vnoise(vWorld.xz * 3.2 + vWorld.y * 2.0)) * mix(0.5, 1.12, ss(1.0, 9.0, vLeaf.y));
        diffuseColor.rgb = c;`,
      glow: LAMPLIT.replace("max(dot(worldN, tl / sqrt(d2)), 0.0)", "(0.25 + 0.75 * max(dot(worldN, tl / sqrt(d2)), 0.0))"),
    });
    // by sixths of the circle, so that trees behind the eye cost nothing
    const geometry = g.geometry();
    for (let k = 0; k < 6; k++) {
      const mine = spots.filter(([x, y]) => Math.floor(((atan2(y, x) + PI) / TAU) * 5.9999) === k);
      const m = new T.InstancedMesh(geometry, leaf, mine.length);
      mine.forEach(([x, y, z], i) => {
        const o = new T.Object3D();
        o.position.set(x, y, z);
        o.rotation.z = rnd(0, TAU);
        const h = rnd(0.95, 1.05);
        o.scale.set(rnd(0.9, 1.08), rnd(0.9, 1.08), h);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      scene.add(m);
    }
  }

  // the plain
  {
    const g = new Builder();
    const rings = [0, 60, 120, 156, 200, 280, 420, 700, 1200, 2200, 4200, 9000];
    const foot = s.steps.foot;
    // the terrace
    g.lathe([[s.r0, 0], [0, 0]], [0, 0, 0], 128);
    for (let i = 3; i + 1 < rings.length; i++) g.lathe([[rings[i + 1], foot], [i === 3 ? s.r0 - 24 : rings[i], foot]], [0, 0, 0], 96);
    const plain = dress(new T.MeshLambertMaterial({ color: 0xffffff }), {
      key: "plain",
      uniforms: { uOpen, ...lamp },
      head: `uniform vec3 uWarm; uniform float uLamp; uniform vec3 uC; uniform float uOpen; ${COURSES}`,
      color: /* glsl */ `
        vec2 p = vWorld.xy; vec3 c;
        if (uOpen < 0.7 && vWorld.z > -1.0 && abs(p.x) < 2.12 && p.y > ${(s.mouth - 2 + s.arch[0] / 2).toFixed(2)} && p.y < 0.0) discard;
        float n = fbm(p * 0.035), m = vnoise(p * 0.9) * 0.5 + vnoise(p * 3.7) * 0.5 * ss(0.5, 0.1, fwidth(p.x));
        vec3 gravel = vec3(0.50, 0.44, 0.34) * (0.80 + 0.22 * m + 0.2 * n);
        if (vWorld.z > -1.0) {
          float r = length(p);
          c = gravel;
          /* turf under the trees */
          float a = abs(atan(p.x, -p.y));
          float bed = ss(131.5, 132.5, r) * ss(154.0, 153.0, r) * ss(0.44, 0.455, a);
          c = mix(c, vec3(0.115, 0.135, 0.052) * (0.7 + 0.6 * m), bed);
        } else {
          /* meadow and stubble in long strips, and an avenue on the axis */
          vec2 f = p * mat2(0.94, 0.34, -0.34, 0.94) / vec2(310.0, 145.0);
          vec2 id = floor(f); float h = hash1(id + 3.0);
          vec3 field = mix(vec3(0.17, 0.18, 0.066), vec3(0.40, 0.32, 0.13), ss(0.45, 0.75, h));
          field = mix(field, vec3(0.25, 0.18, 0.11), step(0.88, h));
          float rows = sin((f.y * 145.0) * 1.4) * ss(1.2, 0.3, fwidth(f.y * 145.0));
          field *= 0.9 + 0.08 * rows + 0.3 * (n - 0.5);
          vec2 e = 0.5 - abs(fract(f) - 0.5);
          field = mix(field, vec3(0.05, 0.075, 0.03), ss(5.5, 2.5, min(e.x * 310.0, e.y * 145.0)) * ss(0.35, 0.5, vnoise(p * 0.03)));
          vec3 grass = vec3(0.150, 0.145, 0.062) * (0.72 + 0.5 * m) + vec3(0.09, 0.062, 0.018) * n;
          c = mix(grass, field, ss(430.0, 520.0, length(p) + 40.0 * n));
          float way = ss(17.0, 16.2, abs(p.x) + 0.8 * m) * step(p.y, 0.0);
          way = max(way, ss(186.0, 185.0, length(p)) );
          c = mix(c, gravel, way);
        }
        diffuseColor.rgb = c;`,
      glow: /* glsl */ `
        outgoingLight += diffuseColor.rgb * uWarm * 0.5 * ss(170.0, 120.0, length(vWorld.xy));
        if (uLamp > 0.0 && uOpen > 0.0) {
          vec3 tl = uC - vWorld; float d2 = dot(tl, tl);
          float seen = ss(1.0, -1.0, vWorld.y) * ss(0.5, 0.95, uOpen);
          /* shadows of the trees on the terrace, which stand in rings */
          float R = length(vWorld.xy), a = abs(atan(vWorld.x, -vWorld.y)), dark = 0.0;
          float rim[4] = float[4](${[0, 1, 2, 3].map((q) => (s.r0 - 5 - (q + (q > 1 ? 0.45 : 0)) * 5).toFixed(2)).join(",")});
          for (int i = 0; i < 4; i++) {
            float z = mix(uC.z, vWorld.z, rim[i] / R);
            float gate = ss(0.448, 0.46, a) * step(rim[i], R);
            float many = floor(6.28318 * rim[i] / 3.3 + 0.5);
            float gap = abs(fract(a * many / 6.28318) - 0.0); gap = min(gap, 1.0 - gap);
            float leafy = ss(0.47, 0.30, abs(fract(a * many / 6.28318) - 0.5)) ;
            dark = max(dark, gate * leafy * ss(1.0, 2.2, z) * ss(10.5, 7.0, z));
          }
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * uLamp * seen * (1.0 - 0.9 * dark) * max(dot(worldN, tl / sqrt(d2)), 0.0) * 5200.0 / (d2 + 60.0);
        }`,
    });
    const m = g.mesh(plain, { cast: false });
    m.name = "plain";
    scene.add(m);
  }

  // smoke from the altar
  const smoke = (() => {
    const n = 46;
    const g = new T.InstancedBufferGeometry();
    const q = new T.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    g.setAttribute("uv", q.attributes.uv);
    g.setAttribute("seed", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i / n)), 1));
    g.instanceCount = n;
    const m = shader({
      transparent: true, depthWrite: false,
      uniforms: { uOpen, from: { value: new T.Vector3(0, -s.r2 - 2.4, s.top2 + 4.4) }, ...lamp },
      vertexShader: /* glsl */ `attribute float seed; varying vec2 vUv; varying float vAge; varying vec3 vWorld; uniform vec3 from; uniform float uClock;
        void main(){ float age = fract(seed + uClock * 0.022); vAge = age; vUv = uv;
          float lift = 26.0 * pow(age, 0.8);
          vec3 at = from + vec3(3.0 * age * sin(seed * 40.0 + uClock * 0.21) + 15.0 * age * age, 2.0 * age * sin(seed * 71.0), lift);
          float size = 1.4 + 11.0 * age; float t = seed * 60.0 + uClock * 0.1 * (seed - 0.5); vec2 o = mat2(cos(t), sin(t), -sin(t), cos(t)) * position.xy * size;
          vec4 p = viewMatrix * vec4(at, 1.0); p.xy += o; vWorld = at; gl_Position = projectionMatrix * p; }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; varying float vAge; varying vec3 vWorld; uniform float uOpen;
        void main(){ float r = length(vUv - 0.5) * 2.0; float n = fbm(vUv * 3.0 + vAge * 7.0);
          float a = ss(1.0, 0.1, r + n * 0.5 - 0.15) * ss(0.0, 0.05, vAge) * pow(1.0 - vAge, 1.5) * 0.5 * (1.0 - ss(0.0, 0.25, uOpen));
          vec3 c = (uZenith * vec3(0.6, 0.5, 0.36) + uHorizon * 0.7 + uGlow * 0.12) * 0.62 + vec3(3.0, 1.1, 0.3) * ss(0.12, 0.0, vAge) * (0.25 + uNight);
          gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), a); }`,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return mesh;
  })();

  // the armillary lamp
  const lantern = new T.Group();
  lantern.position.set(0, 0, s.zc);
  {
    const brass = shader({
      uniforms: { ...lamp },
      vertexShader: "varying vec3 vWorld, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `varying vec3 vWorld, vN; uniform float uLamp; uniform vec3 uC;
        void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld), l = uC - vWorld; float d2 = dot(l, l); l /= sqrt(d2);
          if (dot(n, v) < 0.0) n = -n;
          float di = max(dot(n, l), 0.0), sp = pow(max(dot(n, normalize(l + v)), 0.0), 24.0);
          vec3 c = vec3(0.34, 0.23, 0.10) * (di * 900.0 / (d2 + 70.0) + 0.32) + vec3(1.0, 0.75, 0.4) * sp * 260.0 / (d2 + 70.0);
          gl_FragColor = vec4(c * uLamp, 1.0); }`,
    });
    const rings = new T.Mesh(armillary(s), brass);
    const flame = new T.Mesh(new T.SphereGeometry(0.95, 24, 16), shader({ uniforms: { ...lamp }, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uLamp; void main(){ gl_FragColor = vec4(vec3(1.0, 0.84, 0.58) * 60.0 * uLamp, 1.0); }" }));
    // light on the air of the room: rays, as he drew them
    const halo = new T.Mesh(new T.PlaneGeometry(2 * s.ri, 2 * s.ri), shader({
      transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: true,
      uniforms: { ...lamp, R: { value: s.ri } },
      vertexShader: "varying vec2 vP; uniform float R; void main(){ vP = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy; gl_Position = projectionMatrix * p; }",
      fragmentShader: /* glsl */ `varying vec2 vP; uniform float uLamp, R;
        void main(){ float r = length(vP) / R; if (r > 1.0) discard; float a = atan(vP.y, vP.x);
          float ray = 0.72 + 0.30 * vnoise(vec2(a * 9.0 + 20.0, 1.0)) + 0.22 * vnoise(vec2(a * 31.0 + 90.0, 4.0));
          float g = (0.030 / (r + 0.03) - 0.016) * pow(max(1.0 - r * r, 0.0), 1.4) * mix(1.0, ray, ss(0.02, 0.3, r));
          gl_FragColor = vec4(vec3(1.0, 0.84, 0.56) * max(g, 0.0) * uLamp * 3.2, 1.0); }`,
    }));
    lantern.add(rings, flame, halo);
    lantern.userData = { halo };
    scene.add(lantern);
  }

  // --- time and movement
  const on = (k, off = [0, 0, 0]) => add(add(spica.inner, mul(spica.axis, k)), off); // along Spica's bore
  const eye = s.way.floor + 1.65;
  const beyond = (k) => on(spica.long + k);
  const path = [
    [0, [-250, -470, 34], [0, 0, 62], 40],
    [7, [-120, -372, 17], [0, 0, 60], 44],
    [13, [-24, -262, 7], [0, 0, 54], 50],
    [18, [-3, -182, 4.2], [0, -40, 32], 58],
    [22.5, [0, -112, 3.4], [0, -45, 13], 60],
    [26.5, [0, -62, 2.6], [0, -36, 3.2], 60],
    [30, [0, -38, 1.95], [0, -20, 2.6], 62],
    [33.2, [0, -24, 2.05], [0, -12, 7.4], 64],
    [36.4, [0, -14.6, 5.6], [0, -2, 15], 66],
    [39.6, [0, -8.2, 9.4], [0, 4, 21], 68],
    [44, [-2.2, -6.2, eye], [4, 12, 34], 70],
    [49, [-6.2, -4.4, eye + 0.3], [14, -26, 74], 70],
    [53, [-10.2, 0, 10.9], [-5, -27, 60], 68],
    [59.5, [-11.5, 8.6, 13.0], [0, 0.5, 14], 62],
    [62.6, [-10, 11.5, 17], [0, -1, 20], 64],
    [66.5, [-6.5, 11, 31], [-3, -16, 52], 68],
    [69.5, [-4, 8, 43], [-5, -28, 72], 70],
    [72.2, on(-64, [3.0, 5, 0]), on(-30, [0, 0, -2]), 72],
    [75.4, on(-34), on(-10), 68],
    [77.6, on(-15), on(6), 60],
    [79.2, on(-3.5), on(18), 58],
    [80.4, on(4.6), on(30), 60],
    [81.8, beyond(6), beyond(60), 62],
    [84.8, beyond(26), add(beyond(60), [-34, -14, -26]), 60],
    [87.4, add(beyond(44), [-16, -2, 3]), add(beyond(44), [-76, -8, -34]), 58],
    [90.4, add(beyond(48), [-62, 4, 8]), [-52, -44, 66], 55],
    [94.6, [-178, -62, 158], [0, 0, 62], 50],
    [99.5, [-226, -150, 104], [0, -20, 52], 46],
    [104, [-128, -282, 66], [0, -30, 56], 44],
    [109, [-16, -330, 64], [0, 0, 66], 42],
    [114, [0, -318, 70], [0, 0, 72], 42],
    [119, [0, -196, 72], [0, 0, 74], 46],
    [124, [-17, -98, 58], [0, 0, 73], 56],
    [129, [-31, -45, 27], [0, 0, 62], 64],
    [136, [-6, -262, 66], [0, 0, 69], 44],
  ];
  const gone = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  gone.onBeforeCompile = (sh) => {
    sh.uniforms.uOpen = uOpen;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <project_vertex>", `#include <project_vertex>
      vec4 at = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        at = instanceMatrix * at;
      #endif
      vAt = (modelMatrix * at).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt; uniform float uOpen;").replace("void main() {", "void main() {\n if (uOpen > 0.45 && vAt.y < 0.0 && (vAt.z > 20.0 || length(vAt.xy) < 119.0)) discard;");
  };
  scene.traverse((o) => o.isMesh && o.castShadow && (o.customDepthMaterial = gone));

  const curve = new Curve(path.map((k) => k[0]), path.map((k) => [...k[1], ...k[2], k[3]]));

  const HOLD = noonish;
  const hourAt = (t) => ramp([[0, 10.6], [30, 12.05]], t) + (t > 30 ? ramp([[30, 0], [57, HOLD - 12.05]], t) : 0) + ramp([[57, 0], [83, 0.1]], t) + ramp([[84, 0], [100, 19.05 - HOLD], [109, 21.3 - HOLD], [136, 21.6 - HOLD]], t);

  const month = declination > 0 ? "early May and early August" : "winter";
  const from = new T.Vector3();
  const dome = new T.Vector3(0, 0, s.zc);
  const all = [...holes, moon];

  return {
    scene,
    bore: spica,
    length: 136,
    path: curve,
    credit: sky.credit ? `Stars: ${sky.credit}` : "",
    fill: { diameter: s.d, months: month, declination, noonish },
    near: (t) => (t > 24 && t < 84 ? 0.12 : 1),
    orbit: { target: [0, 0, 66], radius: [40, 700], start: [330, -PI / 2, 0.03], low: 3, fov: 44, dip: -0.12 },
    update(t, w, camera, free) {
      const hour = hourAt(free ? 136 : t);
      const sun = sunAt(f.latitude, declination, hour);
      air.uClock.value = w;
      air.uTurn.value = ((hour - 12) / 24) * TAU;
      from.set(...(free ? [0, -400, 60] : curve.at(t).slice(0, 3)));
      if (free && camera) from.copy(camera.position);
      // in the room, or on the way to it, there is no haze of daylight
      const within = !free && t > 25 && t < 81.4 && (from.distanceTo(dome) < s.ro || from.y > -60);
      const moved = day.set(sun, { density: within ? 1e-7 : 1 / 3000, moonlight: 0.8, tint: 1.3 });
      { // white stone all round takes the blue out of the shade
        const c = day.sky.color;
        const g = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
        c.setRGB(...[c.r, c.g, c.b].map((x, i) => x + (g * [1.02, 1, 0.95][i] - x) * 0.45));
      }
      air.uCloud.value = ramp([[0, 0.55], [60, 0.55], [70, 0.12], [86, 0.12], [98, 0.6], [109, 0.35]], t);

      // the light through the holes
      const u = beams.uniforms;
      const up = max(sun.z, 0);
      lamp.uWarm.value.set(day.sun.color.r, day.sun.color.g * 0.9, day.sun.color.b * 0.72).multiplyScalar(0.11 * sqrt(up) * (sun.z > 0 ? 1 : 0));
      const daylight = smooth(-0.04, 0.12, sun.z);
      u.uDay.value = daylight;
      u.uBeamLight.value.set(day.sun.color.r, day.sun.color.g, day.sun.color.b).multiplyScalar(0.42);
      const lit = up > 0.05
        ? all.map((h) => {
            const c = h.axis[0] * sun.x + h.axis[1] * sun.y + h.axis[2] * sun.z;
            const x = (Math.tan(acos(min(c, 1))) * h.long) / (2 * h.radius);
            return { h, k: c > 0.9 ? max(1 - 1.27 * x + 0.27 * x ** 3, 0) * (x < 1 ? 1 : 0) : 0 };
          }).filter((o) => o.k > 0.02).sort((a, b) => b.k * b.h.radius - a.k * a.h.radius).slice(0, 6)
        : [];
      let best = null;
      for (let i = 0; i < 6; i++) {
        const o = lit[i];
        const b = u.uBeam.value[i];
        const shaft = shafts[i];
        shaft.visible = !!o && t < 90 && !free;
        if (!o) {
          b.w = 0;
          continue;
        }
        const { h, k } = o;
        b.set(...h.inner, k);
        u.uBeamSize.value[i] = h.radius * sqrt(k);
        // where it lands: the platform, or else the curve of the floor
        const at = new T.Vector3(...h.inner);
        const down = sun.clone().negate();
        let L = (at.z - s.way.floor) / sun.z;
        const q = at.clone().addScaledVector(down, L);
        if (Math.abs(q.x) > 4.5 || q.y < -6 || q.y > 7.5) {
          const rel = at.clone().sub(dome);
          L = -2 * rel.dot(down);
        }
        if (Math.abs(q.x) < 2 && Math.abs(q.y - s.tomb[1]) < 1.2) L -= 2.6 / sun.z;
        shaft.position.copy(at);
        shaft.lookAt(at.clone().addScaledVector(down, 10));
        shaft.scale.set(u.uBeamSize.value[i] * 1.3, u.uBeamSize.value[i] * 1.3, L);
        shaft.material.uniforms.power.value = k;
        const spot = at.clone().addScaledVector(down, L);
        if (!best || k * h.radius ** 2 > best.k) best = { k: k * h.radius ** 2, spot, shaft };
      }
      if (best) {
        u.uSpot.value.copy(best.spot).add(new T.Vector3(0, 0, 0.35));
        u.uBounce.value.copy(u.uBeamLight.value).multiplyScalar(best.k * 0.95);
        motes.position.copy(best.shaft.position);
        motes.quaternion.copy(best.shaft.quaternion);
        motes.scale.copy(best.shaft.scale);
        motes.material.uniforms.power.value = lit[0].k;
      } else u.uBounce.value.set(0, 0, 0);
      motes.visible = !!best && t > 40 && t < 82 && !free;

      // the lamp, and the front half going
      const T_ = free ? 136 : t;
      lamp.uLamp.value = smooth(105.5, 110, T_);
      uOpen.value = smooth(107, 114.5, T_);
      lantern.visible = T_ > 104;
      const showing = uOpen.value > 0 || within || t > 24;
      stars.visible = showing;
      tunnel.visible = t > 60 && t < 112;
      stars.material.uniforms.px.value = camera ? (camera.projectionMatrix.elements[5] * stage.h) / 2 : 600;
      smoke.visible = uOpen.value < 0.3;
      section.visible = uOpen.value > 0;

      const night = air.uNight.value;
      const dark = ramp([[24, 0], [38, 1], [76, 1], [80.2, 0.16], [83, 0]], free ? 136 : t);
      const lampy = lamp.uLamp.value;
      return {
        shadows: moved || (t > 84 && t < 113),
        exposure: 1.12 * (1 + 6.2 * dark) * (1 + 1.1 * night * (1 - lampy * 0.62)),
        bloom: 0.34 + 0.22 * dark + 0.25 * lampy,
        fadeTo: [0, 0, 0],
      };
    },
  };
}
