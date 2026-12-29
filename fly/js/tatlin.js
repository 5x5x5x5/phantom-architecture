// Petrograd, November 1920. Tatlin's tower astride the Neva.
//
// The tower's own axes are those of the drawing: x runs back along the lean
// from the foot of the mast, y across it. Here it leans north, so the drawing's
// x is south and its y is east. Shape and sizes come from data/facts.json.

import * as T from "../vendor/three.module.min.js";
import { Air, air, dress, shader, sunAt } from "./air.js";
import { Builder, TAU, add, cross, dice, len, lerp, mul, sub, unit } from "./build.js";
import { city, land, read, walls } from "./city.js";
import { Curve, ramp, smooth } from "./stage.js";
import { Water } from "./water.js";

const { sin, cos, tan, PI } = Math;

// --- the tower ----------------------------------------------------------------

/** Smooth interpolation through a table, monotone in its first column. */
function along(table, t) {
  t = Math.min(Math.max(t, table[0][0]), table.at(-1)[0]);
  let i = 0;
  while (i < table.length - 2 && table[i + 1][0] <= t + 1e-9) i++;
  const [[t0, p0], [t1, p1]] = [table[i], table[i + 1]];
  const before = i ? table[i - 1] : [2 * t0 - t1, 2 * p0 - p1];
  const after = i + 2 < table.length ? table[i + 2] : [2 * t1 - t0, 2 * p1 - p0];
  const m0 = ((p1 - before[1]) / (t1 - before[0])) * (t1 - t0);
  const m1 = ((after[1] - p0) / (after[0] - t0)) * (t1 - t0);
  const s = (t - t0) / (t1 - t0);
  const [s2, s3] = [s * s, s ** 3];
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * m1;
}

export function shapeOf(facts) {
  const { lean, girth, mast } = facts.shape;
  const [up, over] = [cos(lean), sin(lean)];
  return {
    up,
    over,
    /** A point `half` half-turns round the leaning axis and u metres along it. */
    wound(half, u, out = 0) {
      const r = along(girth, u);
      const a = -14 - r - (r + out) * cos(PI * half);
      return [a * up - u * over, -(r + out) * sin(PI * half), Math.max(a * over + u * up, 0)];
    },
    mast(z, inner) {
      const k = z / mast.height;
      return -mast.over * k - (inner ? mast.foot * (1 - k) + mast.tip : 0);
    },
    half: (z) => mast.half[0] + ((mast.half[1] - mast.half[0]) * z) / mast.height,
  };
}

function frame(facts, iron, stone) {
  const { bandA, bandB, girth, rungs, lean, mast, rooms } = facts.shape;
  const s = shapeOf(facts);
  const b = new Builder();
  const piers = new Builder();
  const pier = ([x, y], r = 5) => piers.lathe([[r * 1.3, -3], [r * 1.3, 1.4], [r, 1.9], [r * 0.92, 4.6], [r * 0.8, 5], [0, 5]], [x, y, 0], 12);

  // The two bands: deep plate girders with a flange at each edge.
  for (const table of [bandA, bandB]) {
    const [t0, t1] = [table[0][0], table.at(-1)[0]];
    const k = Math.round((t1 - t0) * 48);
    const path = Array.from({ length: k + 1 }, (_, i) => {
      const t = t0 + ((t1 - t0) * i) / k;
      return s.wound(t, along(table, t));
    });
    const side = path.map((p, i) => {
      const d = sub(path[Math.min(i + 1, k)], path[Math.max(i - 1, 0)]);
      return unit([d[1], -d[0], 0]);
    });
    const at = (dz) => path.map(([x, y, z]) => [x, y, Math.max(z + dz, 0.6)]);
    const upright = (i) => [[0, 0, 1], side[i]];
    b.sweep(at(-4.5), upright, 8.6, 2.0);
    b.sweep(at(-0.3), upright, 0.8, 4.4);
    b.sweep(at(-8.7), upright, 0.8, 4.4);
    // a handrail on top, for scale
    for (const e of [-1.9, 1.9]) {
      const rail = at(1.15).map((p, i) => add(p, mul(side[i], e)));
      b.tube(rail, 0.07, 4);
      rail.forEach((p, i) => i % 2 || b.beam([p[0], p[1], p[2] - 1.1], p, 0.09, 0.09));
    }
    pier(path[0].slice(0, 2), 7);
  }

  // Struts hang from each pass of a band to the one below, and the lowest pass
  // stands on struts of its own. The drawing has them in pairs, thick and thin.
  const u1 = (facts.size.height + 14 * s.over) / s.up;
  const bars = [];
  const strut = (a, c, w) => {
    bars.push([a, c, w]);
    b.beam(a, c, w, w * 0.72, [a[1] - c[1] + 0.01, 0.3, 0]);
  };
  for (let k = 0; k < 42; k++) {
    const t = k / 20;
    const thick = k % 2 === 0;
    const skew = thick ? 0 : 0.045 * (k % 4 === 1 ? 1 : -1);
    const stops = [];
    for (const [j, tb] of [bandA, bandB].entries())
      for (const tt of [(t % 2) - 2, t % 2, (t % 2) + 2]) {
        const q = tt + (j ? skew : -skew);
        if (tb[0][0] <= q && q <= tb.at(-1)[0]) stops.push(s.wound(q, along(tb, q)));
      }
    stops.sort((p, q) => p[2] - q[2]);
    if (!stops.length) continue;
    const w = thick ? 2.6 : 1.5;
    if (stops[0][2] > 14) {
      const [x, y, z] = stops[0];
      const foot = [x + z * tan(lean) * 0.7, y, 2];
      if (foot[0] < 6) {
        strut(foot, [x, y, z - 6], w);
        pier(foot, thick ? 4 : 2.8);
      }
    }
    for (let i = 0; i + 1 < stops.length; i++)
      if (stops[i + 1][2] - stops[i][2] > 16) strut([stops[i][0], stops[i][1], stops[i][2] - 1], [stops[i + 1][0], stops[i + 1][1], stops[i + 1][2] - 7], w);
  }

  // The open cage at the head.
  for (let i = 0; i < 30; i++) {
    const t = i / 15;
    const foot = s.wound(t, along(bandB, t <= 1 ? 2 + t : 3 - (t - 1)));
    strut(foot, s.wound(t, u1), i % 3 ? 0.9 : 1.6);
  }
  const rim = Array.from({ length: 64 }, (_, i) => s.wound(i / 32, u1));
  b.tube(rim, 0.9, 6, true);
  b.tube(Array.from({ length: 64 }, (_, i) => s.wound(i / 32, u1 - 34)), 0.45, 5, true);

  // The mast: two ladder girders cut from plate, with rounded openings.
  const legs = (y) => {
    const X = (z, inner, d = 0) => s.mast(z, inner) + (inner ? d : -d);
    const outer = [];
    outer.push([X(0, false), 0]);
    for (const z of [90, 180, 270, mast.height]) outer.push([X(z, false), z]);
    for (const z of [mast.inner, 270, 180, 90, 0]) outer.push([X(z, true), z]);
    // between the feet, an arch
    outer.push([X(0, true, 7), 0]);
    for (let i = 0; i <= 14; i++) {
      const a = (PI * i) / 14;
      const z = 6 + 42 * sin(a) ** 0.8;
      const k = 0.5 - 0.5 * cos(a);
      outer.push([X(z, true, 6.5) * (1 - k) + X(z, false, 6.5) * k, z]);
    }
    outer.push([X(0, false, 7), 0]);
    const holes = [];
    const cells = [...rungs, mast.inner + 2];
    for (let i = 0; i + 1 < cells.length; i++) {
      const [z0, z1] = [cells[i] + 2.6, cells[i + 1] - 2.6];
      const wall = 3.6 - 1.4 * (z0 / mast.height);
      const width = X(z1, false, wall) - X(z1, true, wall);
      if (width < 2) continue;
      const r = Math.min(width * 0.42, (z1 - z0) * 0.3, 8);
      const hole = [];
      for (const [cx, cz, a0] of [[1, 1, 0], [0, 1, 1], [0, 0, 2], [1, 0, 3]])
        for (let j = 0; j <= 5; j++) {
          const a = ((a0 + j / 5) * PI) / 2;
          const z = (cz ? z1 - r : z0 + r) + r * sin(a);
          const [lo, hi] = [X(z, true, wall), X(z, false, wall)];
          hole.push([(cx ? hi - r : lo + r) + r * cos(a), z]);
        }
      holes.push(hole);
    }
    const thick = 2.2;
    for (const e of [-1, 1]) {
      const place = ([x, z]) => [x, y * s.half(z) + (e * thick) / 2, z + 0];
      const edge = (q) => [q[1], q[0], -2, 0];
      b.flat(outer, holes, place, [0, e, 0], edge);
    }
    for (const [ring, sign] of [[outer, 1], ...holes.map((h) => [h, -1])]) {
      let area = 0;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        area += p[0] * q[1] - q[0] * p[1];
      });
      const r = area * sign > 0 ? ring : [...ring].reverse();
      r.forEach((p, i) => {
        const q = r[(i + 1) % r.length];
        const at = ([x, z], e) => [x, y * s.half(z) + e * thick * 0.95, z];
        // the edge of the plate, seen from outside it: a flange wider than the web
        b.quad(at(p, 1), at(q, 1), at(q, -1), at(p, -1), [[0, 0, 9, 4], [4, 0, 9, 4], [4, 4, 9, 4], [0, 4, 9, 4]]);
        const lip = (g, e, d) => {
          const n = unit([q[1] - p[1], 0, -(q[0] - p[0])]);
          const a = at(g, e);
          return [a[0] - n[0] * d, a[1], a[2] - n[2] * d];
        };
        for (const e of [-1, 1]) {
          const [k1, k2] = e > 0 ? [p, q] : [q, p];
          b.quad(lip(k2, e, 0), lip(k1, e, 0), lip(k1, e, 0.9), lip(k2, e, 0.9));
        }
      });
    }
  };
  legs(-1);
  legs(1);
  for (const z of rungs)
    for (const inner of [false, true]) {
      const x = s.mast(z, inner) + (inner ? 2 : -2);
      b.beam([x, -s.half(z), z], [x, s.half(z), z], 2.6, 2.6);
    }
  for (let i = 0; i + 1 < rungs.length; i++)
    for (const inner of [false, true])
      for (const e of [-1, 1]) {
        const [z0, z1] = [rungs[i], rungs[i + 1]];
        const x = (z) => s.mast(z, inner) + (inner ? 2 : -2);
        b.beam([x(z0), -e * s.half(z0), z0], [x(z1), e * s.half(z1), z1], 0.9, 0.9);
      }
  // the arches that brace its foot
  for (const e of [-1, 1]) {
    const [p, q] = [[-24, 14 * e], [-116, 92 * e]];
    const dir = unit([q[0] - p[0], q[1] - p[1], 0]);
    const n = [dir[1], -dir[0], 0];
    const path = Array.from({ length: 33 }, (_, i) => {
      const c = (PI * i) / 32;
      const k = (1 - cos(c)) / 2;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 1 + 52.5 * sin(c) ** 0.8];
    });
    const out = path.map((_, i) => {
      const d = unit(sub(path[Math.min(i + 1, 32)], path[Math.max(i - 1, 0)]));
      return unit(cross(d, n));
    });
    b.sweep(path, (i) => [out[i], n], 5, 1.6);
    b.sweep(path.map((c, i) => add(c, mul(out[i], 2.4))), (i) => [out[i], n], 0.7, 4);
    b.sweep(path.map((c, i) => add(c, mul(out[i], -2.4))), (i) => [out[i], n], 0.7, 4);
    pier(q, 7);
  }
  for (const e of [-1, 1]) piers.box([-20, 14 * e, -3], [56, 13, 5.4]);

  // The cradles the rooms turn on: a ring of rollers on arms to the cage.
  const cradle = (cx, cy, z, r, arms) => {
    const ring = Array.from({ length: 73 }, (_, i) => [cx + r * cos((TAU * i) / 72), cy + r * sin((TAU * i) / 72), z]);
    const outward = (i) => [[0, 0, 1], [cos((TAU * i) / 72), sin((TAU * i) / 72), 0]];
    b.sweep(ring, outward, 2.6, 1.6, false);
    // each arm runs out to a strut, wherever that strut is at this height
    const held = bars.filter(([p, q, w]) => w > 1.5 && p[2] < z && q[2] > z).map(([p, q]) => lerp(p, q, (z - p[2]) / (q[2] - p[2])));
    const taken = new Set();
    for (let i = 0; i < arms; i++) {
      const want = (TAU * i) / arms;
      const off = (p) => Math.abs(((Math.atan2(p[1] - cy, p[0] - cx) - want + 3 * PI) % TAU) - PI);
      const k = held.reduce((best, p, j) => (off(p) < off(held[best]) ? j : best), 0);
      const far = held[k];
      if (!far || taken.has(k) || off(far) > 0.5) continue;
      taken.add(k);
      const d = unit([far[0] - cx, far[1] - cy, 0]);
      if (Math.hypot(far[0] - cx, far[1] - cy) > r + 3) b.beam([cx + d[0] * r, cy + d[1] * r, z], far, 1.5, 1.2);
    }
  };
  const { cube, pyramid, cylinder } = rooms;
  cradle(...cube.axis, cube.z[0] - 1.8, 52, 14);
  for (let i = 0; i < 12; i++) {
    // the lowest ring stands on its own legs
    const a = (TAU * (i + 0.5)) / 12;
    const [x, y] = [cube.axis[0] + 52 * cos(a), cube.axis[1] + 52 * sin(a)];
    b.beam([x + 6, y, 2], [x, y, cube.z[0] - 3], 1.5, 1.5);
    pier([x + 6, y], 2.6);
  }
  cradle(...pyramid.axis, pyramid.z[0] - 1.8, 42, 12);
  cradle(...cylinder.axis, cylinder.z[0] - 1.8, 17, 10);

  // two wireless masts, and the flagstaff
  for (const [x, y, z0, z1] of [[-234, -4, 322, 411], [-157, 6, 300, 409]]) {
    b.tube([[x, y, z0], [x, y, z1]], (k) => 0.9 - 0.6 * k, 6);
    b.beam([x - 6, y, z1 - 1], [x + 6, y, z1 + 1], 0.4, 0.4);
    b.beam([x, y - 6, z1 + 1], [x, y + 6, z1 - 1], 0.4, 0.4);
  }
  const tip = [s.mast(mast.height, false) - 1.4, 0, mast.height];
  b.tube([tip, [tip[0], 0, tip[2] + 21]], 0.35, 5);

  return { iron: b.mesh(iron), piers: piers.mesh(stone), bars, tip };
}

const IRON = /* glsl */ `
  float grime = vnoise(vWorld.xz * 0.21 + vWorld.y * 0.17) * 0.6 + vnoise(vWorld.yz * 0.9 + vWorld.x) * 0.4;
  vec3 c = mix(vec3(0.105, 0.098, 0.096), vec3(0.17, 0.115, 0.09), ss(0.45, 0.8, grime));
  vec2 px = fwidth(vAux.xy);
  float W = vAux.w, L = vAux.z;
  float fine = 1.0 - ss(0.03, 0.14, max(px.x, px.y));
  if (L > 5.0 && W > 0.5 && W < 40.0) {
    /* built-up girders: angles along the edges, lacing or stiffeners between */
    float rim = min(vAux.y, W - vAux.y);
    float angle = ss(0.0, px.y + 0.02, rim - 0.16 * min(W, 3.0));
    float web = 1.0;
    float mid = 1.0 - ss(0.10, 0.4, px.x / max(W, 1.0));
    if (W < 4.0) {
      float s = vAux.x / W, u = (vAux.y / W - 0.5) * 2.0;
      float z = abs(fract(s * 0.5) - 0.5) * 4.0 - 1.0;
      float bar = min(abs(u - z), abs(u + z));
      web = mix(0.36, 1.0, ss(0.34, 0.24, bar));
    } else {
      float s = abs(fract(vAux.x / 4.2) - 0.5) * 4.2;
      web = mix(0.8, 1.18, ss(0.3, 0.18, s));
    }
    c *= mix(1.0, mix(1.12, web, angle), mid);
    vec2 r = vec2(fract(vAux.x / 0.34) - 0.5, (rim - 0.08 * min(W, 3.0)) / 0.34);
    c *= 1.0 + 0.4 * fine * ss(0.24, 0.12, length(r));
  }
  diffuseColor.rgb = c;`;

const metal = (key, color, more = {}) =>
  dress(new T.MeshStandardMaterial({ roughness: 0.55, metalness: 0.0 }), {
    key,
    vertexHead: "attribute vec4 aux; varying vec4 vAux;",
    vertex: "vAux = aux;",
    head: "varying vec4 vAux;",
    color,
    glow: `{ vec3 rr = reflect(look, worldN);
      float fr = 0.05 + 0.5 * pow(1.0 - max(dot(-look, worldN), 0.0), 4.0);
      outgoingLight += skyAt(normalize(vec3(rr.xy, max(rr.z, 0.02)))) * fr * ss(-0.7, 0.3, rr.z) * 0.55; }`,
    ...more,
  });

// --- the rooms ------------------------------------------------------------------

/** Glass with floors, walls and lamps behind it, worked out ray by ray. */
function glazing({ storey, deep, low, warmth, busy }) {
  const uniforms = {
    storey: { value: storey },
    deep: { value: deep },
    low: { value: low },
    lamps: { value: 0 },
    warmth: { value: new T.Vector3(...warmth) },
    busy: { value: busy },
  };
  const m = dress(new T.MeshLambertMaterial({ color: 0x111417 }), {
    key: "glazing",
    uniforms,
    vertexHead: "attribute vec4 aux; varying vec4 vAux; varying vec3 vIn, vEye, vOut;",
    vertex: "vAux = aux; vIn = position; vOut = normal; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;",
    head: /* glsl */ `
      varying vec4 vAux; varying vec3 vIn, vEye, vOut;
      uniform float storey, deep, low, lamps, busy; uniform vec3 warmth;
      float frameOf(vec2 p){
        vec2 w = fwidth(p) + 1e-4;
        vec2 big = abs(fract(vec2(p.x / (storey * 2.0), p.y / storey) + 0.5) - 0.5) * vec2(storey * 2.0, storey);
        vec2 small = abs(fract(vec2(p.x / (storey * 0.5), p.y / (storey * 0.5)) + 0.5) - 0.5) * storey * 0.5;
        vec2 a = clamp((vec2(0.30, 0.42) - big) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), vec2(0.7) / w);
        vec2 b = clamp((vec2(0.075) - small) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), vec2(0.15) / w);
        return max(max(a.x, a.y), 0.8 * max(b.x, b.y));
      }
      vec3 within(vec3 p, vec3 d, vec3 n, float day){
        float z = p.z - low, f = storey;
        float level = floor(z / f + 0.0001);
        float toFloor = ((d.z > 0.0 ? level + 1.0 : level) * f - z) / (abs(d.z) < 1e-3 ? (d.z > 0.0 ? 1e-3 : -1e-3) : d.z);
        toFloor = max(toFloor, 0.0);
        float into = max(dot(d, -n), 1e-3);
        float toBack = deep / into;
        vec3 side = normalize(vec3(-n.y, n.x, 0.0) + 1e-5);
        float s = dot(p, side), ds = dot(d, side), bay = f * 3.0;
        float cell = floor(s / bay);
        float toWall = ((ds > 0.0 ? cell + 1.0 : cell) * bay - s) / (abs(ds) < 1e-3 ? (ds > 0.0 ? 1e-3 : -1e-3) : ds);
        float walled = step(0.45, hash1(vec2(cell + (ds > 0.0 ? 1.0 : 0.0), level * 3.0 + floor(dot(n.xy, vec2(3.0, 5.0)) * 9.0))));
        if (walled < 0.5) toWall += bay / max(abs(ds), 1e-3);
        float t = min(min(toFloor, toBack), toWall);
        vec3 q = p + d * t;
        float room = hash1(vec2(floor(dot(q, side) / bay + 0.001 * ds), level + 11.0 * floor(n.x * 4.0 + 2.0)));
        float on = mix(0.05, 1.0, step(1.0 - busy, room)) * (0.22 + 0.95 * fract(room * 91.0));
        vec3 tone = mix(vec3(1.0, 0.86, 0.68), vec3(1.0, 1.06, 1.12), fract(room * 23.0));
        vec3 paint; float bright;
        if (t == toFloor) {
          vec2 g = fract(q.xy / f) - 0.5;
          if (d.z > 0.0) { paint = vec3(0.72, 0.68, 0.6); float w = ss(110.0, 25.0, t); bright = 0.22 + 4.6 * ss(0.17, 0.10, max(abs(g.x), abs(g.y) * 2.4)) * w + 0.5 * (1.0 - w); }
          else { paint = vec3(0.30, 0.22, 0.15); bright = 0.75 + 0.25 * ss(0.3, 0.0, length(g)); }
        } else {
          float up = fract((q.z - low) / f);
          paint = mix(vec3(0.55, 0.50, 0.42), vec3(0.42, 0.13, 0.09), step(0.9, fract(room * 17.0)));
          paint = mix(paint, vec3(0.30, 0.34, 0.32), step(0.72, fract(room * 37.0)));
          bright = 0.10 + 0.95 * up * up;
          float door = step(up, 0.62) * ss(0.09, 0.07, abs(fract(dot(q, side) / bay * 2.0) - 0.5));
          paint *= 1.0 - 0.65 * door;
        }
        /* people, a little way in from the glass */
        float tp = 2.6 / into;
        if (tp < t) {
          vec3 g = p + d * tp; float a = dot(g, side) / 1.3, k = floor(a), h = hash1(vec2(k, level + 40.0));
          float tall = 1.5 + 0.35 * fract(h * 77.0), z = g.z - low - level * f;
          vec2 b = vec2((fract(a) - 0.3 - 0.4 * fract(h * 31.0)) * 1.3, z);
          float body = max(ss(0.27, 0.21, abs(b.x)) * step(b.y, tall * 0.82), ss(0.14, 0.10, length(b - vec2(0.0, tall * 0.92))));
          body *= step(0.72, h) * step(0.0, z) * ss(0.35, 0.1, fwidth(a));
          paint = mix(paint, vec3(0.03, 0.028, 0.03), body);
        }
        vec3 lampLit = warmth * tone * paint * bright * on * lamps;
        vec3 dayLit = paint * day * exp(-dot(q - p, -n) * 0.10) * 0.55;
        return lampLit + dayLit * (0.5 + 0.5 * bright);
      }`,
    glow: /* glsl */ `
      vec3 ln = normalize(vOut), ld = normalize(vIn - vEye);
      float ribs = frameOf(vAux.xy);
      float face = max(dot(-look, worldN), 0.0);
      float fr = 0.045 + 0.955 * pow(1.0 - face, 5.0);
      vec3 mirror = reflect(look, worldN);
      vec3 rr = normalize(vec3(mirror.xy, abs(mirror.z)));
      float day = dot(uHorizon, vec3(0.4)) + 0.5 * dot(directLight.color, vec3(0.33)) * max(dot(worldN, uSun), 0.0);
      vec3 inn = within(vIn, ld, ln, day) * vec3(0.86, 0.95, 0.92);
      vec3 glint = directLight.color * pow(max(dot(rr, uSun), 0.0), 900.0) * 12.0;
      vec3 mirrored = skyAt(rr) * mix(1.0, 0.45, ss(0.0, -0.3, mirror.z)) + glint;
      vec3 bars = outgoingLight * 2.2 + skyAt(rr) * 0.05;
      outgoingLight = mix(mix(inn, mirrored, clamp(fr + 0.05, 0.0, 1.0)), bars, ribs);`,
  });
  m.userData.uniforms = uniforms;
  return m;
}

function hall(facts, which, iron) {
  const r = facts.shape.rooms[which];
  const [z0, z1] = r.z;
  const [ax, ay] = r.axis;
  const g = new T.Group();
  g.position.set(ax, ay, 0);
  const glass = new Builder();
  const trim = new Builder();
  const floors = { cube: 20, pyramid: 15, cylinder: 13, hemisphere: 4 }[which];
  const material = glazing({
    storey: (z1 - z0) / floors,
    deep: { cube: 22, pyramid: 14, cylinder: 9, hemisphere: 8 }[which],
    low: z0,
    warmth: { cube: [1.9, 1.15, 0.55], pyramid: [1.8, 1.2, 0.66], cylinder: [1.7, 1.25, 0.8], hemisphere: [1.2, 1.35, 1.5] }[which],
    busy: { cube: 0.8, pyramid: 0.7, cylinder: 0.92, hemisphere: 1 }[which],
  });
  const wall = (a, b, c, d) => {
    // aux.x runs level along the wall, aux.y is height
    const run = (p) => (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1];
    const e = unit([b[0] - a[0], b[1] - a[1], 0]);
    const aux = (p) => [run(p), p[2] - z0, 0, 0];
    d ? glass.quad(a, b, c, d, [a, b, c, d].map(aux)) : glass.tri(a, b, c, [a, b, c].map(aux));
  };
  const rim = (path, w) => path.forEach((p, i) => trim.beam(p, path[(i + 1) % path.length], w, w));
  if (which === "cube") {
    const [hx, hy] = r.size.map((v) => v / 2);
    const [cx, cy] = [r.at[0] - ax, r.at[1] - ay];
    const at = (z) => [[cx - hx, cy - hy, z], [cx + hx, cy - hy, z], [cx + hx, cy + hy, z], [cx - hx, cy + hy, z]];
    const [lo, hi] = [at(z0), at(z1)];
    for (let i = 0; i < 4; i++) wall(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]);
    trim.box([cx, cy, z0 - 0.6], [2 * hx, 2 * hy, 0.6]);
    trim.box([cx, cy, z1], [2 * hx, 2 * hy, 0.7]);
    rim(lo, 2);
    rim(hi, 2);
    lo.forEach((p, i) => trim.beam(p, hi[i], 1.8, 1.8, [1, 0, 0]));
    // roof lights, and girders under the floor
    for (let i = -4; i <= 4; i++) trim.box([cx + i * 15, cy, z1 + 0.7], [5, 2 * hy - 16, 1.6]);
    for (let i = -7; i <= 7; i++) trim.box([cx + i * 9.6, cy, z0 - 1.6], [0.7, 2 * hy, 1.1]);
  } else if (which === "pyramid") {
    const [[x0, y0], [x1, y1]] = r.base;
    const lo = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x - ax, y - ay, z0]);
    const top = [r.apex[0] - ax, r.apex[1] - ay, z1];
    lo.forEach((p, i) => {
      wall(p, lo[(i + 1) % 4], top);
      trim.beam(p, top, 1.5, 1.5);
    });
    rim(lo, 1.8);
    trim.box([(x0 + x1) / 2 - ax, (y0 + y1) / 2 - ay, z0 - 0.8], [x1 - x0, y1 - y0, 0.8]);
    for (let i = -5; i <= 5; i++) trim.box([(x0 + x1) / 2 - ax + i * 9.6, 0, z0 - 1.7], [0.6, y1 - y0, 1]);
  } else {
    const round = (r2, z, w) => trim.tube(Array.from({ length: 64 }, (_, i) => [r2 * cos((TAU * i) / 64), r2 * sin((TAU * i) / 64), z]), w, 6, true);
    if (which === "cylinder") {
      const n = 48;
      for (let i = 0; i < n; i++) {
        const [a, b2] = [(TAU * i) / n, (TAU * (i + 1)) / n];
        const p = (t, z) => [r.radius * cos(t), r.radius * sin(t), z];
        const q = [p(a, z0), p(b2, z0), p(b2, z1), p(a, z1)];
        const u = [a, b2, b2, a].map((t) => t * r.radius);
        glass.quad(...q, q.map((c, j) => [u[j], c[2] - z0, 0, 0]), [a, b2, b2, a].map((t) => [cos(t), sin(t), 0]));
      }
      trim.lathe([[0, z0 - 0.8], [r.radius + 0.5, z0 - 0.8], [r.radius + 0.5, z0]].map(([a, b2]) => [a, b2]), [0, 0, 0], 48);
      trim.lathe([[r.radius + 0.5, z1], [r.radius + 0.5, z1 + 0.8], [0, z1 + 0.8]], [0, 0, 0], 48);
      round(r.radius + 0.2, z0, 0.7);
      round(r.radius + 0.2, z1, 0.7);
      for (let i = 0; i < 12; i++) trim.beam([(r.radius + 0.3) * cos((TAU * i) / 12), (r.radius + 0.3) * sin((TAU * i) / 12), z0], [(r.radius + 0.3) * cos((TAU * i) / 12), (r.radius + 0.3) * sin((TAU * i) / 12), z1], 0.6, 0.6);
    } else {
      const rows = 8;
      const n = 40;
      const p = (i, j) => {
        const [a, e] = [(TAU * i) / n, (PI / 2) * (j / rows)];
        return [r.radius * cos(e) * cos(a), r.radius * cos(e) * sin(a), z0 + r.radius * sin(e)];
      };
      const nrm = (c) => unit([c[0], c[1], c[2] - z0]);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < n; i++) {
          const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
          const aux = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, c]) => [(a * TAU * r.radius) / n, (c / rows) * r.radius * 1.4, 0, 0]);
          glass.quad(...q, aux, q.map(nrm));
        }
      for (let i = 0; i < 10; i++) trim.tube(Array.from({ length: 13 }, (_, j) => add(p((i * n) / 10, (j * rows) / 12), mul(nrm(p((i * n) / 10, (j * rows) / 12)), 0.2))), 0.28, 5);
      round(r.radius + 0.2, z0, 0.7);
      trim.lathe([[0, z0 - 0.6], [r.radius + 0.3, z0 - 0.6], [r.radius + 0.3, z0]], [0, 0, 0], 40);
      // a slot for the lantern, so that the turning shows
      trim.box([r.radius * 0.62, 0, z0 + 0.4], [3.4, 4.4, r.radius * 0.8]);
    }
  }
  g.add(glass.mesh(material), trim.mesh(iron));
  g.userData = { glass: material.userData.uniforms, hours: r.hours, middle: new T.Vector3(ax, ay, (z0 + z1) / 2) };
  return g;
}

/** Words on cloth, as lettered in 1920. */
function lettering(lines, { w = 1024, h = 256, ink = "#1d1512", cloth = null, weight = 800 } = {}) {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const g = c.getContext("2d");
  if (cloth) {
    g.fillStyle = cloth;
    g.fillRect(0, 0, w, h);
  }
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const size = (h / lines.length) * 0.8;
  lines.forEach((line, i) => {
    g.font = `${weight} ${size}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
    const wide = g.measureText(line).width;
    g.save();
    g.translate(w / 2, ((i + 0.54) * h) / lines.length);
    if (wide > w * 0.93) g.scale((w * 0.93) / wide, 1);
    g.fillText(line, 0, 0);
    g.restore();
  });
  const t = new T.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

// --- the city -------------------------------------------------------------------

function landmarks(material, gold, stone) {
  const [b, g, s] = [new Builder(), new Builder(), new Builder()];
  const y = [0.62, 0.45, 0.2];
  const white = [0.72, 0.7, 0.66];
  const paint = (c) => (b.color = c);

  // the cathedral of SS Peter and Paul, in the fortress: 122.5 m to the cross
  let [cx, cy, t] = [649, 1338, (26 * PI) / 180];
  paint([0.66, 0.5, 0.26]);
  b.box([cx, cy, 3], [62, 28, 17], t);
  const [wx, wy] = [cx - 26 * cos(t), cy - 26 * sin(t)];
  b.box([wx, wy, 3], [16, 26, 32], t);
  b.box([wx, wy, 35], [13, 15, 12], t);
  b.box([wx, wy, 47], [10, 11, 12], t);
  paint(white);
  b.box([wx, wy, 59], [8, 8, 7], t);
  g.lathe([[5.6, 0], [4.4, 3.5], [3.2, 5.5], [2.6, 8], [2.9, 10], [2, 12], [0.9, 32], [0.25, 54], [0, 54]], [wx, wy, 66], 12);
  g.box([wx, wy, 118], [0.4, 3, 5], t);

  // St Isaac's: 101.5 m
  [cx, cy, t] = [72, -458, (36 * PI) / 180];
  paint([0.42, 0.4, 0.38]);
  b.box([cx, cy, 3], [62, 78, 28], t);
  b.box([cx, cy, 31], [56, 72, 4], t);
  for (const a of [0, 1, 2, 3]) {
    const u = t + (a * PI) / 2;
    const d = a % 2 ? 46 : 38;
    b.box([cx + d * cos(u), cy + d * sin(u), 3], [16, 40, 24], u);
    for (let i = -3; i <= 3; i++) s.lathe([[1.1, 0], [0.95, 17]], [cx + (d + 9) * cos(u) - i * 5.6 * sin(u), cy + (d + 9) * sin(u) + i * 5.6 * cos(u), 6], 8);
    for (const e of [-1, 1]) {
      const [px, py] = [cx + 24 * cos(u + e * 0.8) * 1.1, cy + 24 * sin(u + e * 0.8) * 1.1];
      if (e > 0) {
        b.box([px, py, 35], [8, 8, 11], t);
        g.lathe([[4.4, 0], [4.2, 2.5], [2.6, 5], [0.9, 6.4], [0.6, 9.5], [0, 10]], [px, py, 46], 12);
      }
    }
  }
  b.lathe([[17, 35], [17, 38], [12.4, 38], [12.4, 60], [15.6, 60], [15.6, 62], [13, 62], [13, 68], [12.8, 68]], [cx, cy, 3], 36);
  for (let i = 0; i < 24; i++) s.lathe([[0.9, 0], [0.75, 18]], [cx + 15.4 * cos((TAU * i) / 24), cy + 15.4 * sin((TAU * i) / 24), 44], 7);
  g.lathe([...Array.from({ length: 11 }, (_, i) => [13 * cos((PI / 2.35) * (i / 10)), 17 * sin((PI / 2.35) * (i / 10)) / sin(PI / 2.35)]), [3.2, 17], [3.2, 25], [2.6, 26], [0.6, 29], [0.3, 32], [0, 32]], [cx, cy, 71], 36);

  // the Admiralty's gilded needle: 72.5 m
  [cx, cy, t] = [200, -86, (36.5 * PI) / 180];
  paint([0.68, 0.52, 0.24]);
  b.box([cx, cy, 3], [30, 32, 20], t);
  paint(white);
  b.box([cx, cy, 23], [22, 22, 13], t);
  for (let i = 0; i < 28; i++) {
    const side = i >> 2 & 3;
    const k = -9 + (i % 7) * 3;
    const u = t + ((i % 4) * PI) / 2;
    s.lathe([[0.6, 0], [0.5, 9]], [cx + 12.4 * cos(u) - k * sin(u), cy + 12.4 * sin(u) + k * cos(u), 24 + 0 * side], 6);
  }
  b.box([cx, cy, 36], [10, 10, 6], t);
  g.lathe([[6, 0], [5, 3], [2.8, 5], [2.4, 8], [1.7, 9], [0.2, 32], [0.7, 32.4], [0.7, 33.2], [0.1, 34], [0, 34]], [cx, cy, 42], 10);
  g.box([cx, cy, 73.5], [2.2, 0.3, 1.7], t);

  // the old Exchange, a temple on the point of the island, and its two columns
  [cx, cy, t] = [-14, 589, (31 * PI) / 180];
  paint([0.6, 0.55, 0.46]);
  b.box([cx, cy, 3], [92, 74, 4], t);
  b.box([cx, cy, 7], [68, 50, 20], t);
  b.box([cx, cy, 22], [84, 66, 5], t);
  for (let i = 0; i < 14; i++)
    for (const e of [-1, 1]) {
      const at = (u, w) => [cx + u * cos(t) - w * sin(t), cy + u * sin(t) + w * cos(t)];
      s.lathe([[1.2, 0], [0.95, 15]], [...at(-40 + (80 * i) / 13, e * 31), 7], 8);
      if (i < 10) s.lathe([[1.2, 0], [0.95, 15]], [...at(e * 40, -31 + (62 * i) / 9), 7], 8);
    }
  for (const [px, py] of [[115, 546], [10, 721]]) {
    paint([0.42, 0.14, 0.09]);
    b.box([px, py, 3], [9, 9, 5], t);
    b.lathe([[2.2, 5], [1.9, 24], [2.6, 25], [2.6, 26], [1.4, 27], [1.4, 30], [0, 30.5]], [px, py, 3], 12);
    for (let i = 0; i < 4; i++) for (const e of [0, PI / 2]) b.box([px, py, 12 + i * 4], [7, 1, 1.2], t + e);
  }
  // the Kunstkamera's tower
  paint([0.35, 0.5, 0.53]);
  [cx, cy, t] = [-35, 366, (36 * PI) / 180];
  b.lathe([[7, 20], [7, 30], [5, 30], [5, 38], [5.4, 38], [3, 42], [2, 42], [2, 46], [0.6, 48], [0.1, 53], [0, 53]], [cx, cy, 3], 12);
  void y;
  return [b.mesh(material), g.mesh(gold), s.mesh(stone)];
}

/** A bridge: a deck on low arches between stone piers. */
function bridge(b, piers, [a, c], width, spans, crown = 9) {
  const d = unit([c[0] - a[0], c[1] - a[1], 0]);
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const n = [-d[1], d[0], 0];
  const turn = Math.atan2(d[1], d[0]);
  const deck = (k) => 4 + (crown - 4) * sin(PI * k);
  const at = (k, z) => [a[0] + d[0] * L * k, a[1] + d[1] * L * k, z];
  const road = Array.from({ length: 25 }, (_, i) => at(i / 24, deck(i / 24)));
  b.sweep(road, () => [[0, 0, 1], n], 1.5, width);
  for (const e of [-1, 1]) b.sweep(road.map((p) => add(p, [n[0] * e * (width / 2 - 0.3), n[1] * e * (width / 2 - 0.3), 1.6])), () => [[0, 0, 1], n], 0.25, 0.2);
  for (let i = 0; i < spans; i++) {
    const [k0, k1] = [i / spans, (i + 1) / spans];
    for (const e of [-0.42, -0.14, 0.14, 0.42]) {
      const arch = Array.from({ length: 13 }, (_, j) => {
        const k = k0 + ((k1 - k0) * j) / 12;
        const p = at(k, 1.4 + (deck(k) - 2.6) * sin((PI * j) / 12) ** 0.7);
        return add(p, mul(n, e * width));
      });
      b.sweep(arch, () => [[0, 0, 1], n], 0.9, 0.5);
      arch.forEach((p, j) => j % 2 || b.beam(p, [p[0], p[1], deck(k0 + ((k1 - k0) * j) / 12)], 0.3, 0.3));
    }
    if (i) piers.box(at(k0, -3), [6.5, width + 6, 3 + deck(k0) - 0.6], turn);
  }
  return { at: (k, side = 0) => add(at(k, deck(k) + 0.8), mul(n, side)), turn };
}

const PAINT = [[0.56, 0.38, 0.16], [0.6, 0.47, 0.27], [0.52, 0.31, 0.2], [0.47, 0.46, 0.39], [0.6, 0.53, 0.4], [0.42, 0.27, 0.2], [0.44, 0.45, 0.43], [0.58, 0.42, 0.29]];

// --- the flight -------------------------------------------------------------------

export const stops = [
  { t: 0, title: "Petrograd, 1920", text: "Upriver along the Neva, past the Nikolaevsky Bridge. Tatlin fixed no site on his drawings. The tower is usually said to have been meant to straddle the river, and here it does." },
  { t: 13, title: "The mast", text: "A lattice mast carries the lean: {lean}° from upright, which Tatlin meant for the tilt of the Earth’s axis. Its foot is on the Admiralty bank and it tips due north." },
  { t: 25, title: "Under the cube", text: "The legislature would have met here, in a room that turned once a year. Its floor is {cubeFloor} metres up. Measured from the elevations, its top corners would have struck the mast on the way round." },
  { t: 36, title: "Two spirals", text: "Two iron bands climb round the leaning axis and draw in as they go. The struts between them carry the rooms, which stand upright although nothing around them does." },
  { t: 50, title: "Between the rooms", text: "The slot between cube and pyramid is {slot} metres high. Punin says the rooms were to be reached only by electric lifts, built to cope with floors that turned at different speeds." },
  { t: 62, title: "A day goes by", text: "Twenty-seven hours in twenty-two seconds. The cylinder goes round once and a little more. The pyramid moves by about thirteen degrees and the cube by one. The half-sphere is usually said to turn every hour." },
  { t: 83, title: "The news", text: "The cylinder was for bulletins, manifestos and the telegraph. Punin puts projectors for a large screen in the half-sphere above it, and wireless masts over that." },
  { t: 101, title: "Words on the clouds", text: "Projectors were to throw text on to the clouds. These are the words on the banner over the model in 1920: “Long live the Third International!”" },
];

export async function make({ facts, load }) {
  const plan = await load("petrograd.json");
  const f = facts.tatlin;
  const s = shapeOf(f);
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.5, 0.51, 0.54], shadow: 560, map: 3072 });
  sky.focus.set(0, 130, 150);
  air.uScale.value = 210;
  air.uCloud.value = 0.55;

  const iron = metal("iron", IRON);
  const stone = metal("stone", `float g = vnoise(vWorld.xy * 1.3 + vWorld.z) ; diffuseColor.rgb = vec3(0.30, 0.26, 0.245) * (0.8 + 0.4 * g);
    { vec3 up = normalize(cross(dFdx(vWorld), dFdy(vWorld))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.78, 0.83), ss(0.75, 0.95, abs(up.z)) * step(1.2, vWorld.z) * 0.85); }`);
  const plaster = metal("plaster", `diffuseColor.rgb = vColor.rgb;
    { vec3 up = normalize(cross(dFdx(vWorld), dFdy(vWorld))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.78, 0.83), ss(0.5, 0.8, abs(up.z)) * 0.9); }`);
  plaster.vertexColors = true;
  const gold = metal("gold", `diffuseColor.rgb = vec3(0.95, 0.56, 0.16);`, {
    glow: `{ vec3 rr = reflect(look, worldN); rr.z = abs(rr.z);
      outgoingLight = outgoingLight * 0.55 + vec3(1.0, 0.68, 0.28) * skyAt(rr) * 0.8; }`,
  });
  gold.roughness = 0.32;

  // tower
  const tower = new T.Group();
  tower.rotation.z = -PI / 2;
  const { iron: ironwork, piers, bars, tip } = frame(f, iron, stone);
  const rooms = Object.fromEntries(Object.keys(f.shape.rooms).map((k) => [k, hall(f, k, iron)]));
  tower.add(ironwork, piers, ...Object.values(rooms));
  scene.add(tower);

  // the flag and the banner, both as drawn
  const cloth = (map, wave, w, h, color = 0xffffff) => {
    const m = dress(new T.MeshLambertMaterial({ color, map, side: T.DoubleSide }), {
      key: "cloth",
      vertexHead: "uniform float uClock;",
      glow: "outgoingLight *= 1.15;",
    });
    const g = new T.PlaneGeometry(w, h, 24, 6);
    const mesh = new T.Mesh(g, m);
    const rest = g.attributes.position.array.slice();
    mesh.userData.move = (clock) => {
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const k = rest[i] / w + 0.5;
        p[i + 2] = wave * k * sin(k * 7 - clock * 3.1 + rest[i + 1] * 0.08);
      }
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
    };
    return mesh;
  };
  const flag = cloth(null, 2.2, 21, 11, 0x9c1a14);
  {
    // cut to a swallowtail
    const p = flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > 10.4) p.setX(i, 10.5 - 6 * (1 - Math.abs(p.getY(i)) / 5.5));
  }
  flag.rotation.x = PI / 2;
  flag.position.set(tip[0] + 10.6, 0, tip[2] + 15);
  tower.add(flag);
  const banner = cloth(lettering(["СОВЕТ РАБОЧИХ И КРЕСТЬЯНСКИХ", "ДЕПУТАТОВ", "ЗЕМНОГО ШАРА"], { cloth: "#cfc6b2" }), 0.8, 56, 14);
  banner.rotation.x = PI / 2;
  const hung = s.wound(-0.08, 262, 3);
  banner.position.set(hung[0] + 14, hung[1] - 20, 226);
  banner.rotation.y = 0;
  tower.add(banner);

  // lifts climbing the mast, one each side
  const cabin = new Builder();
  cabin.box([0, 0, 0], [3.4, 3.4, 5]);
  const lit = shader({ vertexShader: "varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying vec3 vWorld; void main(){ gl_FragColor = vec4(hazed(mix(vec3(0.5, 0.45, 0.36), vec3(3.2, 2.0, 1.0), uNight), cameraPosition, vWorld), 1.0); }" });
  const lifts = [-1, 1].map((e) => {
    const m = new T.Mesh(cabin.geometry(), lit);
    m.userData.side = e;
    tower.add(m);
    return m;
  });

  // lamps in the rooms light the ironwork round them
  const lamps = Object.entries({ cube: 17000, pyramid: 11000, cylinder: 6000, hemisphere: 2000 }).map(([k, power]) => {
    const l = new T.PointLight(0xffa860, 0, 420, 1.75);
    l.position.copy(rooms[k].userData.middle);
    l.userData.power = power;
    tower.add(l);
    return l;
  });

  // city
  const facades = walls({ paint: PAINT, facade: [2.9, 4.3, 0.42, 0.56], snow: 0.95, litShare: 0.035, roof: [0.13, 0.1, 0.085] });
  const rnd = dice(1920);
  const town = city(read(plan), facades, {
    base: 3,
    extra(b, solid, top) {
        const [x, y] = solid.rings[0][0];
        if (Math.hypot(x, y) > 1500 || solid.height < 8) return;
        const r = solid.rings[0];
        for (let i = 0; i < Math.min(r.length, 10); i += 3) {
          const [p, q] = [r[i], r[(i + 2) % r.length]];
          const k = rnd(0.35, 0.65);
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 9) b.box([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, top - 2.5], [1.6, 0.9, 4], solid.seed * 6);
        }
      },
    });
  scene.add(town);
  const ground = metal("ground", /* glsl */ `
    vec3 c;
    if (vAux.w > 0.5) {
      float course = abs(fract(vWorld.z / 0.9) - 0.5), joint = abs(fract(vAux.x / 2.6 + 0.5 * floor(vWorld.z / 0.9)) - 0.5);
      float line = ss(0.5 - 0.05 - fwidth(vWorld.z), 0.5, course) + ss(0.5 - 0.02 - fwidth(vAux.x) * 0.4, 0.5, joint);
      c = vec3(0.34, 0.27, 0.25) * (0.8 + 0.4 * vnoise(vWorld.xy * 0.6 + vWorld.z)) * (1.0 - 0.3 * min(line, 1.0) * ss(0.6, 0.1, fwidth(vAux.x)));
      c = mix(c, vec3(0.03, 0.035, 0.03), ss(1.6, 0.4, vWorld.z));
      c = mix(c, vec3(0.78, 0.8, 0.85), ss(3.92, 3.99, vWorld.z));
    } else {
      float n = fbm(vWorld.xy * 0.018), m = vnoise(vWorld.xy * 0.45);
      c = mix(vec3(0.24, 0.225, 0.21), vec3(0.70, 0.72, 0.77), ss(0.34, 0.58, n * 0.75 + m * 0.34));
      float far = ss(2500.0, 3300.0, length(vWorld.xy));
      c = mix(c, vec3(0.36, 0.33, 0.32) * (0.6 + 0.8 * vnoise(vWorld.xy * 0.02)), far);
    }
    diffuseColor.rgb = c;`);
  scene.add(land(plan, ground));
  scene.add(...landmarks(plaster, gold, stone));

  const water = new Water({ ice: 0.55, swell: 1, deep: [0.02, 0.028, 0.03] });
  scene.add(water.mesh);
  // only the near streets need reflecting
  water.skip = (eye) => town.children.filter((m) => {
    m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere();
    return m.geometry.boundingSphere.center.distanceTo(eye) > 850 + m.geometry.boundingSphere.radius;
  });

  const [decks, footing] = [new Builder(), new Builder()];
  const palace = bridge(decks, footing, [[262, 226], [112, 452]], 24, 5, 10);
  const nikolai = bridge(decks, footing, [[-935, -215], [-775, -525]], 21, 8, 11);
  bridge(decks, footing, [[1354, 947], [1175, 1470]], 23, 9, 11);
  bridge(decks, footing, [[-87, 780], [-176, 1025]], 22, 6, 9);
  scene.add(decks.mesh(iron), footing.mesh(stone));

  // people, sledges and trams, for scale
  {
    const b = new Builder();
    const person = ([x, y, z]) => {
      b.color = [0.05, 0.045, 0.05].map((c) => c + rnd(0, 0.05));
      const h = rnd(1.55, 1.8);
      b.lathe([[0.27, 0], [0.24, h * 0.55], [0.26, h * 0.8], [0.1, h * 0.84], [0.13, h * 0.92], [0, h]], [x, y, z], 6);
    };
    for (const br of [palace, nikolai]) {
      for (let i = 0; i < 46; i++) person(br.at(rnd(0.02, 0.98), rnd(-1, 1) > 0 ? 9.2 : -9.2));
      for (const [k, side] of [[0.3, 2], [0.62, -2.4]]) {
        const p = br.at(k, side);
        b.color = [0.42, 0.06, 0.04];
        b.box([p[0], p[1], p[2] + 0.5], [10, 2.4, 1.3], br.turn);
        b.color = [0.62, 0.55, 0.4];
        b.box([p[0], p[1], p[2] + 1.8], [10, 2.3, 1.2], br.turn);
        b.color = [0.3, 0.3, 0.32];
        b.box([p[0], p[1], p[2] + 3], [10.4, 2.6, 0.3], br.turn);
      }
    }
    for (let i = 0; i < 260; i++) {
      const k = rnd();
      // the Admiralty quay
      person([-190 + 420 * k + rnd(-3, 3), -222 + 345 * k * 0.86 - rnd(3, 12), 3]);
    }
    scene.add(b.mesh(plasterless()));
  }

  // a few street lamps: the city was short of current
  {
    const n = 130;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const north = i % 2;
      const x = north ? -900 + 1050 * k : -760 + 1500 * k;
      const y = north ? -150 + 560 * k * 0.98 : -560 + 1010 * k;
      pos.set([x, y, 8], i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const m = shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(1400.0 / -p.z, 1.6, 18.0); }",
      fragmentShader: "varying vec3 vWorld; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - r, 0.0), 2.4) * uNight * (1.0 - hazeOf(cameraPosition, vWorld)); gl_FragColor = vec4(vec3(5.0, 3.0, 1.35) * a, 1.0); }",
    });
    const p = new T.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
  }

  // searchlights and what they write
  const beams = new T.Group();
  const DECK = 640;
  const written = new T.Vector3(150, 620, DECK);
  const source = new T.Vector3(-2, 209, 344);
  {
    const words = lettering(["ДА ЗДРАВСТВУЕТ", "III ИНТЕРНАЦИОНАЛ!"], { w: 2048, h: 512, ink: "#ffffff", cloth: "#000000", weight: 900 });
    const m = shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { words: { value: words }, on: { value: 0 } },
      vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vWorld; uniform sampler2D words; uniform float on;
        void main(){
          vec2 q = vWorld.xy * 0.006 + vec2(uClock * 0.012, 0.0);
          float cloud = 0.45 + 0.75 * fbm(q * 1.6);
          vec2 wob = (vec2(vnoise(q * 6.0), vnoise(q * 6.0 + 9.0)) - 0.5) * 0.012;
          float t = texture2D(words, vUv + wob, 1.5).r * 0.65 + texture2D(words, vUv + wob, 4.0).r * 0.35;
          vec2 e = abs(vUv - 0.5) * 2.0;
          float pool = ss(1.0, 0.25, length(e * vec2(1.0, 1.0)));
          vec3 c = vec3(0.95, 0.98, 1.0) * (t * 0.95 + 0.05 * pool * pool) * cloud * cloud * 1.3 * on;
          gl_FragColor = vec4(c * (1.0 - 0.55 * hazeOf(cameraPosition, vWorld)), 1.0);
        }`,
    });
    const sheet = new T.Mesh(new T.PlaneGeometry(1180, 660), m);
    sheet.position.copy(written);
    // read from below and from the south-west: its top is the side nearest us
    sheet.rotation.set(PI, 0, -0.372, "ZYX");
    beams.add(sheet);
    const cone = shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { on: m.uniforms.on },
      vertexShader: "attribute float far; varying float vFar; varying vec3 vWorld, vN; void main(){ vFar = far; vN = normal; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        varying float vFar; varying vec3 vWorld, vN; uniform float on;
        void main(){
          float edge = pow(abs(dot(normalize(vN), normalize(vWorld - cameraPosition))), 1.6);
          float mist = 0.55 + 0.6 * vnoise(vWorld.xz * 0.02 + vWorld.y * 0.02 - uClock * 0.1);
          gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * edge * mist * on * (0.012 + 0.30 * exp(-vFar * 7.0)), 1.0);
        }`,
    });
    for (let i = 0; i < 7; i++) {
      const to = new T.Vector3(written.x + (i - 3) * 150, written.y + (i % 2 ? 130 : -130) - (i - 3) * 58, DECK);
      const dir = to.clone().sub(source);
      const L = dir.length();
      dir.normalize();
      const u = new T.Vector3(0, 0, 1).cross(dir).normalize();
      const w = dir.clone().cross(u);
      const [p, n, far, ix] = [[], [], [], []];
      for (let j = 0; j <= 20; j++)
        for (let k = 0; k < 2; k++) {
          const a = (TAU * j) / 20;
          const o = u.clone().multiplyScalar(cos(a)).addScaledVector(w, sin(a));
          p.push(...source.clone().addScaledVector(dir, L * k).addScaledVector(o, k ? 95 : 1.4).toArray());
          n.push(...o.toArray());
          far.push(k);
          if (j < 20) ix.push(2 * j + k, 2 * j + 2, 2 * j + 1 + 2 * k);
        }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
      g.setAttribute("far", new T.Float32BufferAttribute(far, 1));
      g.setIndex(ix);
      const c = new T.Mesh(g, cone);
      c.frustumCulled = false;
      beams.add(c);
    }
    beams.userData.on = m.uniforms.on;
    scene.add(beams);
  }

  // --- time and movement
  const L = (x, y, z) => [y, -x, z]; // from the drawing's axes to the map's
  const path = [
    // time, eye, what it looks at, angle of view
    [0, [-1090, -500, 7], [-10, 170, 150], 46],
    [6, [-868, -384, 21], [-10, 160, 165], 46],
    [13, [-520, -220, 14], [0, 130, 170], 52],
    [19, [-262, -100, 12], [0, 70, 120], 58],
    [25, L(16, -140, 15), L(-150, 0, 62), 62],
    [28.6, L(-68, -52, 17), L(-190, 0, 58), 66],
    [31.4, L(-146, -57, 15), L(-215, -30, 40), 66],
    [34.2, L(-182, -119, 15), L(-262, -100, 50), 66],
    [38.5, L(-272, -196, 42), L(-200, 0, 108), 62],
    [43.5, L(-404, -92, 92), L(-190, 0, 150), 56],
    [48, L(-396, 102, 134), L(-190, 0, 166), 54],
    [52, L(-290, 186, 157), L(-176, 20, 157), 56],
    [56, L(-196, 60, 156.4), L(-150, -60, 157), 62],
    [60, L(-160, -64, 157), L(-20, -300, 160), 62],
    [63.5, L(-88, -240, 176), L(140, -560, 146), 56],
    [67.5, L(-10, -440, 206), L(330, -560, 150), 52],
    [71.5, L(-20, -560, 228), L(130, -210, 170), 48],
    [76, L(-150, -560, 236), L(-150, 0, 196), 48],
    [81, L(-290, -400, 246), L(-180, 0, 220), 47],
    [86, L(-300, -230, 262), L(-200, 0, 282), 46],
    [92, L(-330, 20, 306), L(-205, 0, 308), 46],
    [97, L(-262, 84, 356), L(-214, 0, 340), 54],
    [102, L(-150, 70, 402), L(-330, 60, 470), 62],
    [109, L(330, -170, 300), L(-300, 20, 420), 58],
    [118, L(620, -330, 150), L(-250, 40, 330), 54],
    [126, L(800, -470, 96), L(-230, 30, 300), 52],
  ];
  const curve = new Curve(path.map((k) => k[0]), path.map((k) => [...k[1], ...k[2], k[3]]));
  const clock = [[0, 13.7], [62, 14.7]];
  const linear = (t) => {
    // the day passes at an even rate, eased only at its ends
    if (t <= 62) return ramp(clock, t);
    if (t >= 84) return 41.95 + (t - 84) * 0.012;
    const k = (t - 62) / 22;
    const e = k < 0.14 ? (k * k) / 0.28 : k > 0.86 ? 0.86 - ((1 - k) * (1 - k)) / 0.28 + 0.0 : k - 0.07;
    return 14.7 + (27.25 * e) / 0.86;
  };

  return {
    scene,
    water,
    length: 126,
    path: curve,
    bars: bars.map(([a, c, w]) => [L(...a), L(...c), w]),
    credit: `City plan: ${plan.credit}`,
    fill: { lean: (f.shape.mast.over / f.shape.mast.height && (f.shape.lean * 180) / PI).toFixed(1), cubeFloor: f.shape.rooms.cube.z[0], slot: f.shape.rooms.pyramid.z[0] - f.shape.rooms.cube.z[1] },
    orbit: { target: [0, 150, 180], radius: [270, 1100], start: [620, -2.2, 0.16], low: 8 },
    update(t, w) {
      const hour = linear(t);
      const sun = sunAt(f.latitude, -19, hour);
      air.uClock.value = w;
      air.uTurn.value = ((hour - 12) / 24) * TAU;
      const shadows = sky.set(sun, { density: 1 / ramp([[0, 2500], [40, 3300], [62, 4600], [84, 4600], [126, 4200]], t), moonlight: 1.5, tint: 1.4 });
      const night = air.uNight.value;
      water.material.uniforms.sunlight.value.set(sky.sun.color.r, sky.sun.color.g, sky.sun.color.b);
      for (const [k, g] of Object.entries(rooms)) {
        g.rotation.z = (hour / g.userData.hours) * TAU - (13.7 / g.userData.hours) * TAU;
        g.userData.glass.lamps.value = 0.14 + 1.0 * smooth(0.15, 0.95, night);
        void k;
      }
      lamps.forEach((l) => (l.intensity = l.userData.power * 0.05 * smooth(0.3, 1, night)));
      lifts.forEach((m, i) => {
        const k = 0.5 - 0.5 * cos(w * 0.11 + i * 2.2);
        const z = 60 + 250 * k;
        m.position.set((s.mast(z, true) + s.mast(z, false)) / 2, m.userData.side * (s.half(z) - 4.2), z);
        m.rotation.y = 0;
      });
      flag.userData.move(w);
      banner.userData.move(w * 0.6);
      beams.userData.on.value = smooth(97.5, 103.5, t);
      beams.visible = t > 97;
      air.uCloud.value = ramp([[0, 0.55], [62, 0.5], [84, 0.6], [97, 1.0]], t);
      const turning = t > 61 && t < 85;
      return {
        shadows: shadows || turning,
        exposure: ramp([[0, 1.12], [62, 1.15], [84, 1.6], [126, 1.7]], t) * (1 + 0.9 * night * smooth(0.6, 1, night)),
        bloom: 0.35 + 0.35 * night,
      };
    },
  };
}

function plasterless() {
  const m = metal("figures", "diffuseColor.rgb = vColor.rgb;");
  m.vertexColors = true;
  return m;
}
