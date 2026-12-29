// Chicago, October 1956. Wright's Illinois on the lakefront.
//
// The tower is one straight taper. The lifts and the first garden go up plumb,
// so they come out through its leaning faces: that is all there is to its shape.
// Every dimension comes from data/facts.json. x east, y north, z up, in metres.

import * as T from "../vendor/three.module.min.js";
import { Air, air, dress, shader, sunAt } from "./air.js";
import { Builder, TAU, add, dice, lerp, mul, sub, unit } from "./build.js";
import { city, land, read, walls } from "./city.js";
import { CLOUD, Clouds } from "./clouds.js";
import { Curve, ramp, smooth } from "./stage.js";
import { Water } from "./water.js";

const { sin, cos, sqrt, asin, atan2, abs, PI, hypot, min, max, floor, round } = Math;
const MINUTE = 1609.344 / 60; // a mile a minute, in metres a second
const START = 35; // when the lifts leave the ground
const TOP = START + 60; // and when they arrive
const LOOP = [-1551, 1053, 4300]; // the city's survey is drawn within this circle

// --- the shape, as Wright's plan and elevations give it --------------------------

export function shapeOf(f) {
  const { kite, taper } = f.shape;
  const H = f.size.height;
  const k = (z) => 1 - (1 - taper.tip) * min(max((z - taper.from) / (H - taper.from), 0), 1);
  const at = (s) => {
    const [cx, cy] = kite.corner;
    return [[0, kite.prow], [cx, cy], [0, kite.nose], [-cx, cy]].map(([x, y]) => [x * s, taper.about + (y - taper.about) * s]);
  };
  return { H, k, kite: at, plan: (z) => (z < taper.nose_end - 0.5 ? at(k(z)) : at(k(z)).filter((_, i) => i !== 2)) };
}

// --- light: the sun by height, the tower's own shadow, the city's, the clouds' ----

const LIGHT = /* glsl */ `
${CLOUD}
uniform sampler2D farMap; uniform mat4 farMat; uniform float uAlt, farOn;
float breadth(float z){
  float w = mix(60.0, 4.0, clamp((z - 37.0) / 1572.0, 0.0, 1.0));
  if (z < 1376.0) w = max(w, 27.0); else if (z < 1609.0) w = max(w, 13.0); else w = 1.3;
  return w * ss(1734.0, 1728.0, z);
}
/* how much of the sun the tower leaves uncovered: its edges soften with distance */
float spire(vec3 p){
  float flat_ = max(length(uSun.xy), 1e-4); vec2 u = uSun.xy / flat_;
  vec2 r = vec2(0.0, -16.0) - p.xy; float along = dot(r, u);
  if (along < 0.0) return 1.0;
  float off = abs(r.x * u.y - r.y * u.x), z = p.z + along * uSun.z / flat_;
  float half_ = breadth(z), pen = along * 0.0047 / max(flat_, 0.2) + 0.7;
  float a = clamp((half_ - off) / pen * 0.5 + 0.5, 0.0, 1.0), b = clamp((half_ + off) / pen * 0.5 + 0.5, 0.0, 1.0);
  return 1.0 - clamp(a + b - 1.0, 0.0, 1.0);
}
float farLit(vec3 p){
  vec4 q = farMat * vec4(p, 1.0); vec3 c = q.xyz / q.w * 0.5 + 0.5;
  if (farOn < 0.5 || min(c.x, c.y) < 0.002 || max(c.x, c.y) > 0.998 || c.z > 1.0) return 1.0;
  float sum = 0.0, e = 0.7 / float(textureSize(farMap, 0).x);
  for (int i = 0; i < 4; i++) sum += step(c.z - 0.0007, texture2D(farMap, c.xy + e * vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0)).r);
  return sum * 0.25;
}
/* the higher you are, the farther round the Earth you see the sun */
float risen(float z){ float dip = 0.0293 * sqrt(max(z, 0.0)); return ss(-dip - 0.32, -dip + 0.32, uAlt); }
float sunlit(vec3 p){ return risen(p.z) * spire(p) * dapple(p, 1090.0) * farLit(p); }`;

const TOWER_LIGHT = "reflectedLight.directDiffuse *= mix(1.0, risen(vWorld.z) * mix(dapple(vWorld, 1090.0), 1.0, 0.45), step(-3.0, uAlt));";
const CITY_LIGHT = "reflectedLight.directDiffuse *= mix(1.0, sunlit(vWorld), step(-3.0, uAlt));";

// --- the tower's surfaces -------------------------------------------------------------

/** Floors behind parapets, worked out ray by ray so that they have depth. */
const SKIN = /* glsl */ `
float pane; vec3 seen;
const float S = 3.0480;
float rod(float x, float half_, float w){ return clamp((half_ - abs(x)) / max(w, 1e-4) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * half_ / max(w, 1e-4)); }`;

const skin = (uniforms, kind) =>
  dress(new T.MeshLambertMaterial({ color: 0xffffff }), {
    key: "skin" + kind,
    uniforms,
    light: TOWER_LIGHT,
    vertexHead: "attribute vec4 aux; varying vec4 vAux; varying vec3 vFlat;",
    vertex: "vAux = aux; vFlat = normal;",
    head: `varying vec4 vAux; varying vec3 vFlat; uniform float busy;\n${LIGHT}\n${SKIN}`,
    color: /* glsl */ `
      pane = 0.0; seen = vec3(0.0);
      vec3 N = normalize(vFlat), dv = normalize(vWorld - cameraPosition);
      if (N.z > 0.6) {
        float n = vnoise(vWorld.xy * 0.8) * 0.5 + vnoise(vWorld.xy * 2.9) * 0.5;
        diffuseColor.rgb = vec3(0.30, 0.25, 0.19) * (0.8 + 0.4 * n);
      } else {
        vec2 side = normalize(vec2(-N.y, N.x));
        float u = dot(vWorld.xy, side), y = (vWorld.z - 37.5) / S;
        float into = max(dot(dv, -N), 0.05), dz = dv.z / into, du = dot(dv.xy, side) / into;
        float id = floor(y), f = y - id, wy = fwidth(y), wu = fwidth(u);
        ${kind === "floors" ? /* glsl */ `
        const float P = 0.36, D = 1.25;
        float par = clamp((P - f) / max(wy, 1e-4) + 0.5, 0.0, 1.0) + clamp((f - 1.0) / max(wy, 1e-4) + 0.5, 0.0, 1.0);
        float rib = rod(fract(u / 6.096) * 6.096 - 3.048, 0.05, wu);
        vec3 metal = vec3(0.62, 0.47, 0.27) * (0.90 + 0.2 * hash1(vec2(id, floor(u / 6.096)))) * (1.0 - 0.45 * rib) * (0.86 + 0.28 * ss(0.0, P, f));
        /* past the parapet: the soffit above, the balcony below, or the glass */
        float y1 = f + dz * D / S, u1 = u + du * D;
        float soffit = step(1.0, y1), ledge = step(y1, 0.0);
        float dq = mix(D, D, soffit);
        vec3 under = vec3(0.30, 0.25, 0.18);
        float q = u1 / 1.524; float bar = rod((fract(q) - 0.5) * 1.524, 0.045, wu) + rod((y1 - 0.97) * S, 0.08, wy * S);
        float cell = floor(u1 / 6.096), r = hash1(vec2(cell, id) + floor(side * 9.0));
        float on = step(1.0 - busy, r) * (0.45 + 0.75 * fract(r * 71.0));
        /* a little of the room */
        float reach_ = dz > 0.0 ? (1.0 - clamp(y1, 0.0, 1.0)) * S / max(dz, 1e-3) : clamp(y1, 0.0, 1.0) * S / max(-dz, 1e-3);
        float back = 7.5; float t_ = min(reach_, back);
        float strip = mix(ss(0.32, 0.22, abs(fract((u1 + du * t_) / 1.524) - 0.5)) * ss(0.45, 0.35, abs(fract(t_ / 2.4) - 0.5)), 0.45, ss(0.05, 0.22, max(wu, wy * S)));
        vec3 room = reach_ < back ? (dz > 0.0 ? vec3(0.62, 0.58, 0.50) * (0.35 + 1.5 * strip) : vec3(0.22, 0.16, 0.11)) : mix(vec3(0.44, 0.37, 0.28), vec3(0.32, 0.12, 0.08), step(0.8, fract(r * 13.0)));
        room *= exp(-t_ * 0.05);
        float blur = ss(0.30, 0.95, wy);
        vec3 meanRoom = vec3(0.42, 0.36, 0.28);
        float lively = ss(0.30, 0.72, vnoise(vec2(u / 21.0, id / 3.0) + side * 40.0) * 0.55 + 0.45 * hash1(vec2(floor(u / 12.2), floor(id / 2.0))));
        seen = mix(room * on, meanRoom * busy * 1.5 * lively, blur);
        float glassy = (1.0 - par) * (1.0 - soffit) * (1.0 - ledge) * (1.0 - min(bar, 1.0) * 0.85);
        pane = mix(glassy, 0.56, blur);
        vec3 body = mix(under * mix(0.55, 0.9, ledge), metal, par);
        body = mix(body, metal * 0.55, (1.0 - par) * (1.0 - soffit) * (1.0 - ledge) * min(bar, 1.0));
        diffuseColor.rgb = mix(body, vec3(0.62, 0.47, 0.27) * 0.92, blur);` : /* glsl */ `
        /* the lifts: ribs of dark red metal, a joint at every fifth floor */
        float m = 2.4, x = (fract(u / m) - 0.5) * m;
        float rib = rod(m * 0.5 - abs(x), 0.32, wu), five = rod((fract(y / 5.0) - 0.5) * 5.0 * S, 0.30, wy * S), one = rod((f - 0.5) * S, 0.07, wy * S);
        float blur = ss(0.4, 1.4, wu);
        vec3 metal = vec3(0.46, 0.215, 0.105) * (0.88 + 0.24 * hash1(vec2(floor(u / m), floor(y / 5.0))));
        float slot = (1.0 - rib) * (1.0 - five);
        pane = mix(slot * 0.42 * (1.0 - one), 0.17, blur);
        seen = vec3(0.30, 0.19, 0.10) * busy * 0.5;
        diffuseColor.rgb = metal * mix(1.0 - 0.52 * slot, 0.68, blur);`}
      }`,
    glow: /* glsl */ `
      if (pane > 0.002) {
        vec3 rr = reflect(look, worldN);
        float fr = 0.07 + 0.93 * pow(1.0 - max(dot(-look, worldN), 0.0), 5.0);
        vec3 below = uHorizon * 0.34 + uZenith * 0.10;
        vec3 mirrored = mix(skyAt(normalize(vec3(rr.xy, max(rr.z, 0.0)))), below, ss(0.02, -0.12, rr.z));
        float day = dot(uHorizon, vec3(0.33));
        float up = risen(vWorld.z);
        vec3 inside_ = seen * (mix(vec3(1.0, 0.80, 0.52), vec3(1.0, 0.70, 0.36), uNight) * (0.55 + 2.4 * uNight * uNight)) + vec3(0.050, 0.060, 0.062) * day;
        vec3 c = mix(inside_, mirrored * vec3(0.86, 0.97, 1.02), clamp(fr + 0.20, 0.0, 1.0));
        c += directLight.color * up * pow(max(dot(rr, uSun), 0.0), 900.0) * 2.4;
        outgoingLight = mix(outgoingLight, c, pane);
      }
      { /* a low sheen on the metal */
        vec3 rr = reflect(look, worldN);
        outgoingLight += diffuseColor.rgb * (skyAt(normalize(vec3(rr.xy, abs(rr.z)))) * 0.22 + directLight.color * risen(vWorld.z) * pow(max(dot(rr, uSun), 0.0), 24.0) * 0.5) * (1.0 - pane); }`,
  });

/** One plain colour a vertex, in the same light. */
const paint = (uniforms, { key = "paint", color = "", glow = "", lightOf = TOWER_LIGHT, head = "", vertexHead = "", vertex = "" } = {}) => {
  const m = dress(new T.MeshLambertMaterial({ color: 0xffffff }), {
    key,
    uniforms,
    light: lightOf,
    vertexHead: "attribute vec4 aux; varying vec4 vAux; varying vec3 vFlat;" + vertexHead,
    vertex: "vAux = aux; vFlat = normal;" + vertex,
    head: `varying vec4 vAux; varying vec3 vFlat; uniform float busy;\n${LIGHT}\n${head}`,
    color: `diffuseColor.rgb = vColor.rgb; ${color}`,
    glow,
  });
  m.vertexColors = true;
  return m;
};

function tower(f, s, uniforms) {
  const { lifts, garden, balconies, taper } = f.shape;
  const { H } = s;
  const [floors, shafts, plain] = [new Builder(), new Builder(), new Builder()];
  const wall = (b, lo, hi, z0, z1) => lo.forEach((p, i) => {
    const j = (i + 1) % lo.length;
    b.quad([...p, z0], [...lo[j], z0], [...hi[j], z1], [...hi[i], z1]);
  });
  const lid = (b, ring, z) => b.flat(ring, [], (q) => [...q, z], [0, 0, 1], () => [0, 0, -1, 0]);

  // the taper
  const base = f.shape.base.levels * f.shape.base.drop;
  const end = taper.nose_end;
  wall(floors, s.kite(s.k(base)), s.kite(s.k(end)), base, end);
  const [mid, tip] = [s.plan(end), s.plan(H - 0.5)];
  wall(floors, mid, tip, end, H - 0.5);
  lid(floors, s.kite(s.k(end)), end);
  lid(floors, tip, H - 0.5);

  // the first garden
  const [cx] = s.plan(garden.top)[1];
  const bed = [[0, garden.nose], [-cx, garden.nose - cx * garden.slope], [cx, garden.nose - cx * garden.slope]];
  wall(floors, bed, bed, 300, garden.top);
  lid(floors, bed, garden.top);

  // the lifts
  const cabs = [];
  const block = (e, [x0, x1], [y0, y1], z0, z1, b = shafts) => {
    const r = e > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]];
    wall(b, r, r, z0, z1);
    lid(b, r, z1);
  };
  for (const e of [-1, 1]) {
    lifts.floors.forEach((top, i) => {
      const [y0, y1] = [lifts.y[i], lifts.y[i + 1]];
      block(e, lifts.x, [y0, y1], base, top);
      block(e, [lifts.x[1] - 4.4, lifts.x[1]], [y0, y0 + 4.4], top, top + lifts.parapet);
      plain.color = [0.42, 0.2, 0.1];
      for (const x of [lifts.x[0] + 0.2, lifts.x[1] - 0.2]) plain.box([e * x, (y0 + y1) / 2, top], [0.35, y1 - y0, 1.2]);
      cabs.push({ e, x: lifts.x[1], y: i === 3 ? y0 + 3.4 : (y0 + y1) / 2, top });
    });
    const top = lifts.last.tops[e < 0 ? 0 : 1];
    block(e, lifts.last.x, lifts.last.y, lifts.floors.at(-1) - 60, top);
    cabs.push({ e, x: lifts.last.x[1], y: (lifts.last.y[0] + lifts.last.y[1]) / 2, top });
  }

  // the two small gardens, each on a bracket like an arrowhead
  const beds = [{ ring: bed, z: garden.top, pole: [0, garden.nose - 3], out: 26, flag: 38 }];
  balconies.forEach(([z, half, bracket], i) => {
    const back = s.plan(z)[1][1] - 1;
    const rim = [[half, back], [0, back + half * 0.8], [-half, back]];
    rim.forEach((p, j) => {
      const q = rim[(j + 1) % 3];
      floors.tri([0, back, z - bracket], [...q, z], [...p, z]);
      floors.tri([0, back, z - bracket], [...p, z], [...q, z]);
    });
    lid(floors, rim, z);
    beds.push({ ring: rim, z, pole: [0, back + half * 0.6], out: i ? 11 : 17, flag: i ? 20 : 34 });
  });
  for (const { ring, z, pole, out } of beds) {
    plain.color = [0.6, 0.46, 0.27];
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      plain.beam([...p, z + 0.55], [...q, z + 0.55], 1.1, 0.3, [0, 0, 1]);
    });
    plain.color = [0.4, 0.2, 0.1];
    plain.tube([[...pole, z], [pole[0], pole[1] + out, z + out * 0.48]], (k) => 0.42 - 0.27 * k, 6);
  }

  // the aerial
  const foot = [0, -19, H - 0.5];
  plain.color = [0.44, 0.25, 0.15];
  const mast = (z) => 2.6 * (1 - min(z / 92, 1)) + 0.26;
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 + 0.5;
    plain.tube(Array.from({ length: 24 }, (_, k) => {
      const z = (k / 23) * 122.4;
      return [foot[0] + mast(z) * cos(a), foot[1] + mast(z) * sin(a), foot[2] + z];
    }), (k) => 0.2 - 0.09 * k, 5);
  }
  for (let z = 3; z < 92; z += 4) {
    for (let i = 0; i < 3; i++) {
      const [a, b] = [i, i + 1].map((j) => (TAU * j) / 3 + 0.5);
      const at = (t, h) => [foot[0] + mast(h) * cos(t), foot[1] + mast(h) * sin(t), foot[2] + h];
      plain.tube([at(a, z), at(b, z)], 0.07, 4);
      plain.tube([at(a, z), at(b, z + 4)], 0.06, 4);
    }
  }

  // the entrances: a faceted glass porch under a spire
  const porch = (y, turn, size) => {
    const at = (x, d, z) => [x * size, y + turn * d * size, z];
    const rings = [[1, 37.5], [0.72, 37.5 + 29 * size], [0.13, 37.5 + 41 * size]].map(([k, z]) => [[-29 * k, -13 * k], [29 * k, -13 * k], [0, 15 * k]].map(([x, d]) => at(x, d, z)));
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const [a, b, c, d] = [rings[i][j], rings[i][(j + 1) % 3], rings[i + 1][(j + 1) % 3], rings[i + 1][j]];
        if (turn > 0) floors.quad(a, b, c, d);
        else floors.quad(b, a, d, c);
        plain.color = [0.42, 0.2, 0.1];
        plain.beam(a, d, 0.8 * size, 0.8 * size, [0, 0, 1]);
        plain.beam(d, c, 0.6 * size, 0.6 * size, [0, 0, 1]);
      }
    plain.tube([at(0, -3, 37.5 + 38 * size), at(0, -3, 37.5 + 91 * size)], (k) => (3.6 * (1 - k) + 0.15) * size, 6);
  };
  porch(56, 1, 1);
  porch(-90, -1, 0.42);

  const g = new T.Group();
  const [a, b, c] = [skin(uniforms, "floors"), skin(uniforms, "lifts"), paint(uniforms)];
  g.add(floors.mesh(a), shafts.mesh(b), plain.mesh(c));
  return { group: g, cabs, beds, tip: [foot[0], foot[1], foot[2] + 122.4] };
}

// --- the ground it stands on --------------------------------------------------------------

function terraces(f, s, uniforms, rnd) {
  const { base, kite } = f.shape;
  const b = new Builder();
  const top = base.levels * base.drop;
  const [cars, copters, trees, people] = [[], [], [], []];
  const between = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const ccw = (r) => (r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) > 0 ? r : [...r].reverse());
  // aux on walls: along, up, 0, height; on decks: along, out, kind, 0
  const deck = (ring, z, kind, frame, foot = 0) => {
    const r = ccw(ring);
    b.color = [0.52, 0.44, 0.33];
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      const w = hypot(q[0] - p[0], q[1] - p[1]);
      b.quad([...p, foot], [...q, foot], [...q, z + 1], [...p, z + 1], [[0, foot, 0, z + 1], [w, foot, 0, z + 1], [w, z + 1, 0, z + 1], [0, z + 1, 0, z + 1]]);
      b.quad([...q, z], [...p, z], [...p, z + 1], [...q, z + 1], [[0, z + 0.8, 0, z + 1], [w, z + 0.8, 0, z + 1], [w, z + 1, 0, z + 1], [0, z + 1, 0, z + 1]]);
    });
    b.flat(r, [], (q) => [...q, z], [0, 0, 1], (q) => [...frame(q), kind, 0]);
  };
  const [cx, cy] = kite.corner;
  for (const e of [-1, 1]) {
    const [A, B, C, D] = base.park.map(([x, y]) => [-e * x, y]);
    const [a, n] = [unit([e * cx, cy - kite.prow]), unit([e * (cy - kite.prow), -cx])];
    const frame = (p) => [p[0] * a[0] + (p[1] - kite.prow) * a[1], p[0] * n[0] + (p[1] - kite.prow) * n[1]];
    for (let i = 0; i < base.levels; i++) {
      const z = top - base.drop * i;
      const at = (u, v) => between(between(A, B, v), between(D, C, v), u);
      deck([at(0, i / 5), at(0, (i + 1) / 5), at(1, (i + 1) / 5), at(1, i / 5)], z, 1, frame, max(z - 14, 0));
      for (const [v, way] of [[0.2, 1], [0.8, -1]]) {
        const [p, q] = [at(0.03, (i + v) / 5), at(0.97, (i + v) / 5)];
        const m = floor(hypot(q[0] - p[0], q[1] - p[1]) / 2.8);
        for (let k = 0; k < m; k++) if (rnd() < 0.8) cars.push([...between(p, q, (k + 0.5) / m), z, atan2(n[1] * way, n[0] * way) + rnd(-0.03, 0.03)]);
      }
      for (let k = 0; k < 9; k++) trees.push([...at(rnd() < 0.5 ? rnd(0.0, 0.03) : rnd(0.97, 1.0), (i + rnd(0.1, 0.9)) / 5), z, rnd(2.6, 4.6)]);
    }
    // the landing decks
    const [nose, corner] = [[0, kite.nose], [e * cx, cy]];
    const [g, o] = [unit(sub([...corner, 0], [...nose, 0])), unit([e * (nose[1] - corner[1]), cx, 0])];
    const pads = (p) => [(p[0] - nose[0]) * g[0] + (p[1] - nose[1]) * g[1], (p[0] - nose[0]) * o[0] + (p[1] - nose[1]) * o[1]];
    const ring = ccw(base.deck.map(([x, y]) => [-e * x, y]));
    deck(ring, top - base.drop, 2, pads);
    const inside = (p, r) => r.every((q, i) => {
      const t = r[(i + 1) % r.length];
      const w = hypot(t[0] - q[0], t[1] - q[1]);
      return ((t[0] - q[0]) * (p[1] - q[1]) - (t[1] - q[1]) * (p[0] - q[0])) / w > 11;
    });
    for (let i = -3; i < 7; i++)
      for (let j = 0; j < 5; j++) {
        const p = [nose[0] + g[0] * (i * 26 + 13) + o[0] * (j * 26 + 13), nose[1] + g[1] * (i * 26 + 13) + o[1] * (j * 26 + 13)];
        if (inside(p, ring) && rnd() < 0.72) copters.push([...p, top - base.drop, rnd(0, TAU)]);
      }
    for (let i = 0; i < 26; i++) {
      const p = between(ring[floor(rnd(0, 4))], ring[floor(rnd(0, 4))], rnd());
      trees.push([p[0] * 0.985, p[1] * 0.985, top - base.drop, rnd(3, 6)]);
    }
  }
  // the four ramps, each half road and half garden
  base.ramps.forEach(([p, q]) => {
    const d = unit([q[0] - p[0], q[1] - p[1], 0]);
    const n = [d[1], -d[0]];
    const W = base.wide / 2;
    const at = (k, w, z = 0) => [p[0] + (q[0] - p[0]) * k + n[0] * w, p[1] + (q[1] - p[1]) * k + n[1] * w, (top - 0.02) * (1 - k) + 0.6 * k + z];
    const L = hypot(q[0] - p[0], q[1] - p[1]);
    for (const [w0, w1, kind] of [[-W, 0, 3], [0, W, 4]]) b.quad(at(0, w0), at(0, w1), at(1, w1), at(1, w0), [[0, w0, kind, 0], [0, w1, kind, 0], [L, w1, kind, 0], [L, w0, kind, 0]].map((v) => v), [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]]);
    b.color = [0.52, 0.44, 0.33];
    for (const w of [-W, W]) {
      const [u, v] = w < 0 ? [at(1, w), at(0, w)] : [at(0, w), at(1, w)];
      b.quad([u[0], u[1], 0], [v[0], v[1], 0], [v[0], v[1], v[2] + 1], [u[0], u[1], u[2] + 1], [[0, 0, 0, 0.5], [L, 0, 0, 0.5], [L, 20, 0, 0.5], [0, 20, 0, 0.5]]);
      b.quad([v[0], v[1], v[2]], [u[0], u[1], u[2]], [u[0], u[1], u[2] + 1], [v[0], v[1], v[2] + 1], [[0, 20, 0, 0.5], [L, 20, 0, 0.5], [L, 20, 0, 0.5], [0, 20, 0, 0.5]]);
    }
    for (let i = 0; i < 26; i++) trees.push([...at(rnd(0.03, 0.42), rnd(1.5, W - 1)), rnd(3, 7)]);
    for (let i = 0; i < 5; i++) cars.push([...at(rnd(0.15, 0.95), -W * 0.72 + (i % 2) * W * 0.42), atan2(d[1], d[0]) + (i % 2) * PI]);
  });
  // the walk round the foot of the tower
  deck(s.kite(1.1), top, 5, (p) => p);
  for (let i = 0; i < 150; i++) {
    const r = s.kite(rnd(1.03, 1.08));
    const j = floor(rnd(0, 4));
    people.push([...between(r[j], r[(j + 1) % 4], rnd()), top]);
  }

  const mesh = b.mesh(paint(uniforms, {
    key: "terrace",
    color: /* glsl */ `
      if (vAux.w > 0.4) {
        /* open floors of cars, one above another */
        float level = fract((vAux.w - 1.0 - vAux.y) / 3.75), wz = fwidth(vAux.y) / 3.75, wu = fwidth(vAux.x);
        float edge = max(ss(0.30 + wz, 0.30 - wz, level), step(vAux.w - 1.05, vAux.y)); if (vAux.w < 0.6) edge = 1.0;
        float post = clamp((0.35 - abs(fract(vAux.x / 7.6) - 0.5) * 7.6) / max(wu, 0.02) + 0.5, 0.0, 1.0);
        float solid_ = max(edge, post * 0.7);
        float n = vnoise(vec2(vAux.x * 0.4, vAux.y));
        diffuseColor.rgb = mix(vec3(0.030, 0.028, 0.026) + 0.05 * step(0.62, hash1(vec2(floor(vAux.x / 2.5), floor(vAux.y / 3.75)))) * vec3(1.0, 0.8, 0.6), vColor.rgb * (0.85 + 0.3 * n), solid_);
      } else {
        float kind = vAux.z, w = max(fwidth(vAux.x), fwidth(vAux.y)); float n = vnoise(vWorld.xy * 0.35) * 0.6 + vnoise(vWorld.xy * 1.9) * 0.4;
        vec3 c = vec3(0.40, 0.35, 0.28) * (0.85 + 0.3 * n);
        if (kind < 1.5) {
          float across = mod(vAux.y - 5.5, 15.3); float bay = step(across, 5.6) + step(9.7, across);
          float line = clamp((0.07 - abs(fract(vAux.x / 2.8) - 0.5) * 2.8) / max(w, 0.02) + 0.5, 0.0, 1.0) * min(1.0, 0.14 / max(w, 0.02));
          c = mix(vec3(0.175, 0.175, 0.185) * (0.8 + 0.4 * n), vec3(0.75), bay * line * 0.8);
        } else if (kind < 2.5) {
          vec2 g = mod(vAux.xy, 26.0) - 13.0; float r = length(g);
          float mark = clamp((0.35 - abs(r - 8.0)) / max(w, 0.02) + 0.5, 0.0, 1.0) + clamp((0.4 - abs(abs(g.x) - 1.7)) / max(w, 0.02) + 0.5, 0.0, 1.0) * step(abs(g.y), 3.0) + clamp((0.4 - abs(g.y)) / max(w, 0.02) + 0.5, 0.0, 1.0) * step(abs(g.x), 1.7);
          c = mix(vec3(0.33, 0.31, 0.27) * (0.8 + 0.4 * n), vec3(0.80, 0.70, 0.42), min(mark, 1.0) * 0.75);
        } else if (kind < 3.5) {
          float mid = clamp((0.12 - abs(vAux.y + 3.5)) / max(w, 0.02) + 0.5, 0.0, 1.0) * step(0.5, fract(vAux.x / 6.0));
          c = mix(vec3(0.21, 0.20, 0.20), vec3(0.8), mid * 0.8);
        } else if (kind < 4.5) {
          c = mix(vec3(0.11, 0.15, 0.05), vec3(0.22, 0.20, 0.07), n);
          c = mix(c, vec3(0.05, 0.16, 0.19), ss(0.42, 0.44, vAux.x / 115.0) * ss(0.78, 0.76, vAux.x / 115.0));
        }
        diffuseColor.rgb = c;
      }`,
  }));
  return { mesh, cars, copters, trees, people };
}

/** The same small thing many times over: [x, y, z, turn, size]. */
function flock(geometry, material, places, tint) {
  const m = new T.InstancedMesh(geometry, material, places.length);
  const o = new T.Object3D();
  const c = new T.Color();
  places.forEach(([x, y, z, turn = 0, k = 1], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, 0, turn);
    o.scale.setScalar(k);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (tint) m.setColorAt(i, c.setRGB(...tint(i)));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

const carShape = () => {
  const b = new Builder();
  b.color = [1, 1, 1];
  b.box([0, 0, 0.32], [5.0, 1.9, 0.62]);
  b.color = [0.06, 0.07, 0.08];
  b.box([-0.25, 0, 0.94], [2.5, 1.62, 0.42]);
  b.color = [0.9, 0.9, 0.86];
  b.box([-0.3, 0, 1.36], [1.9, 1.56, 0.1]);
  b.color = [0.02, 0.02, 0.02];
  for (const x of [-1.5, 1.55]) b.box([x, 0, 0], [0.66, 1.84, 0.5]);
  return b.geometry();
};

const copterShape = (rotor = true) => {
  const b = new Builder();
  b.color = [0.55, 0.62, 0.66];
  b.lathe([[0, -1.3], [0.9, -0.95], [1.3, 0], [0.9, 0.95], [0, 1.3]], [1.2, 0, 1.9], 12);
  b.color = [0.55, 0.13, 0.08];
  b.box([-0.6, 0, 1.0], [2.2, 1.7, 1.5]);
  b.tube([[-1.4, 0, 2.0], [-7.6, 0, 2.6]], (k) => 0.36 - 0.24 * k, 6);
  b.box([-7.6, 0, 2.2], [0.7, 0.1, 1.5]);
  b.color = [0.1, 0.1, 0.1];
  for (const y of [-1.1, 1.1]) b.tube([[-1.9, y, 0.12], [2.2, y, 0.12], [2.6, y, 0.4]], 0.07, 4);
  b.tube([[0, 0, 2.4], [0, 0, 3.4]], 0.12, 5);
  if (rotor) b.box([0, 0, 3.4], [10.8, 0.32, 0.06]);
  return b.geometry();
};

const treeShape = () => {
  const b = new Builder();
  const rnd = dice(4);
  b.color = [0.2, 0.14, 0.1];
  b.tube([[0, 0, 0], [0, 0, 0.45]], 0.035, 5);
  b.color = [1, 1, 1];
  for (const [x, y, z, r] of [[0, 0, 0.66, 0.34], [0.17, 0.1, 0.5, 0.24], [-0.16, 0.08, 0.54, 0.23], [0.02, -0.18, 0.52, 0.23]])
    b.lathe([[0, -1], [0.62, -0.72], [0.98, -0.1], [0.72, 0.62], [0, 1]].map(([a, h]) => [a * r * rnd(0.92, 1.08), h * r]), [x, y, z], 7);
  return b.geometry();
};
const FALL = [[0.13, 0.17, 0.05], [0.17, 0.18, 0.05], [0.3, 0.21, 0.05], [0.36, 0.17, 0.04], [0.3, 0.09, 0.03], [0.1, 0.13, 0.05]];

const personShape = () => {
  const b = new Builder();
  b.color = [1, 1, 1];
  b.lathe([[0.2, 0], [0.22, 0.85], [0.25, 1.35], [0.09, 1.45]], [0, 0, 0], 7);
  b.color = [0.6, 0.42, 0.32];
  b.lathe([[0, -0.14], [0.12, 0], [0, 0.15]], [0, 0, 1.58], 7);
  b.color = [0.1, 0.08, 0.07];
  b.lathe([[0.2, 0], [0.11, 0.02], [0.1, 0.13], [0, 0.14]], [0, 0, 1.68], 7);
  return b.geometry();
};

// --- the city ------------------------------------------------------------------------------

const PAINT = [[0.52, 0.49, 0.43], [0.44, 0.41, 0.36], [0.5, 0.42, 0.32], [0.33, 0.2, 0.15], [0.37, 0.24, 0.17], [0.29, 0.27, 0.25], [0.56, 0.53, 0.47], [0.4, 0.33, 0.27]];

const GROUND = /* glsl */ `
uniform vec3 ring_;
vec3 roofOf(float h){ return h < 0.45 ? mix(vec3(0.105, 0.10, 0.10), vec3(0.19, 0.18, 0.17), fract(h * 9.0)) : h < 0.72 ? vec3(0.21, 0.135, 0.10) * (0.7 + 0.7 * fract(h * 31.0)) : mix(vec3(0.15, 0.17, 0.16), vec3(0.30, 0.28, 0.25), fract(h * 17.0)); }
vec3 leaves(float n){ return mix(vec3(0.10, 0.125, 0.045), vec3(0.24, 0.165, 0.055), n); }
vec3 plain_(vec2 w){
  /* streets on the city's own grid: sixteen blocks to the mile one way, eight the other */
  vec2 c = vec2(100.584, 201.168), q = (w - vec2(-1781.0, 2157.0)) / c, id = floor(q), f = (q - id) * c;
  float px = max(length(fwidth(w)), 0.01), dist = length(w - ring_.xy);
  float n = fbm(w * 0.0021), m = vnoise(w * 0.09);
  float street = 1.0 - ss(9.0 - px, 9.0 + px, min(f.x, c.x - f.x)) * ss(9.0 - px, 9.0 + px, min(f.y, c.y - f.y));
  float main_ = 1.0 - ss(15.0 - px, 15.0 + px, min(mod(w.x + 1781.0, 804.67), 804.67 - mod(w.x + 1781.0, 804.67))) * ss(15.0 - px, 15.0 + px, min(mod(w.y - 2157.0, 804.67), 804.67 - mod(w.y - 2157.0, 804.67)));
  float in_ = f.x > c.x * 0.5 ? c.x - f.x : f.x; float lot = floor(f.y / 7.62);
  float h = hash1(id * vec2(2.0, 1.0) + vec2(f.x > c.x * 0.5 ? 1.0 : 0.0, 0.0) + lot * 0.137 + 3.0);
  float far_ = 27.0 + 9.0 * fract(h * 53.0);
  float roof = ss(13.0 - px, 13.0 + px, in_) * ss(far_ + px, far_ - px, in_) * step(0.10, fract(h * 7.0));
  float shed = ss(39.0 - px, 39.0 + px, in_) * ss(46.0 + px, 46.0 - px, in_) * step(0.4, fract(h * 11.0)) * 0.8;
  vec3 yard = mix(vec3(0.15, 0.15, 0.085), leaves(fract(h * 5.0)), 0.5 * ss(0.4, 0.7, m));
  vec3 c0 = mix(yard, roofOf(h), max(roof, shed));
  vec3 mean = vec3(0.158, 0.143, 0.115);
  c0 = mix(c0, mean, ss(4.0, 11.0, px));
  c0 = mix(c0, vec3(0.155, 0.155, 0.158), street * (1.0 - ss(14.0, 50.0, px)));
  c0 = mix(c0, vec3(0.20, 0.20, 0.20), main_ * (1.0 - ss(20.0, 90.0, px)));
  /* works, yards and parks among the houses */
  vec2 big = floor((w + vec2(1781.0, -2157.0)) / 804.67); float k = hash1(big + 5.0);
  if (k > 0.86) c0 = mix(c0, mix(vec3(0.16, 0.15, 0.14), vec3(0.25, 0.23, 0.20), step(0.5, hash1(floor(w / vec2(67.0, 41.0))))), 0.8 * (1.0 - main_));
  else if (k < 0.07) c0 = mix(leaves(m), vec3(0.17, 0.19, 0.07), 0.6) * (0.8 + 0.4 * n);
  /* and beyond them the prairie, in fields */
  vec2 field = floor(w / vec2(402.0, 804.0)); float g = hash1(field + 9.0);
  vec3 farm = mix(mix(vec3(0.24, 0.20, 0.10), vec3(0.16, 0.12, 0.085), step(0.5, g)), vec3(0.13, 0.16, 0.06), step(0.78, g));
  return mix(c0, farm, ss(15000.0, 24000.0, dist + 5000.0 * (n - 0.5) * 2.0));
}`;

function ground(uniforms) {
  return dress(new T.MeshLambertMaterial({ color: 0xffffff }), {
    key: "chicago",
    uniforms: { ...uniforms, ring_: { value: new T.Vector3(...LOOP) } },
    light: CITY_LIGHT,
    vertexHead: "attribute vec4 aux; varying vec4 vAux;",
    vertex: "vAux = aux;",
    head: `varying vec4 vAux;\n${LIGHT}\n${GROUND}`,
    color: /* glsl */ `
      vec2 w = vWorld.xy; vec3 c;
      if (vAux.w > 0.5) c = vec3(0.36, 0.33, 0.28) * (0.75 + 0.4 * vnoise(vec2(vAux.x * 0.2, vWorld.z)));
      else {
        float px = max(length(fwidth(w)), 0.01);
        c = plain_(w);
        float n = vnoise(w * 0.021), m = vnoise(w * 0.21), city_ = ss(ring_.z + 60.0, ring_.z - 60.0, length(w - ring_.xy));
        /* where the buildings are modelled the ground is only streets and yards */
        vec3 paved = mix(vec3(0.150, 0.148, 0.146), vec3(0.235, 0.22, 0.20), 0.6 * m + 0.3 * n);
        vec3 yards = mix(paved, leaves(m), 0.45 * ss(-2400.0, -3300.0, w.x));
        c = mix(c, yards, city_);
        /* the lakefront: lawns, walks and the Illinois Central's tracks */
        float east = ss(-1545.0 - px, -1545.0 + px, w.x) * ss(-3100.0, -3000.0, w.y);
        float grant = east * step(w.y, 2410.0) * step(560.0, w.y);
        vec3 lawn = mix(vec3(0.098, 0.115, 0.050), vec3(0.17, 0.158, 0.075), 0.35 * n + 0.35 * m + 0.3 * vnoise(w * 0.05));
        vec2 g = abs(fract(vec2(w.x + 760.0, w.y - 1476.0) / vec2(196.0, 164.0)) - 0.5) * vec2(196.0, 164.0);
        float walk = 1.0 - ss(3.5 - px, 3.5 + px, min(98.0 - g.x, 82.0 - g.y));
        vec3 park = mix(lawn, vec3(0.36, 0.33, 0.27), walk * min(1.0, 7.0 / px));
        float track = step(-1335.0, w.x) * step(w.x, -1215.0);
        vec3 rail = mix(vec3(0.17, 0.145, 0.125), vec3(0.09, 0.08, 0.075), ss(0.25, 0.4, abs(fract(w.x / 5.2) - 0.5)) * ss(3.0, 0.6, px));
        vec3 shore = mix(mix(lawn, vec3(0.19, 0.17, 0.11), 0.55 * ss(0.35, 0.75, fbm(w * 0.013))), rail, ss(-900.0, -1000.0, w.x) * step(w.y, 560.0) * ss(0.2, 0.3, vnoise(w * vec2(0.012, 0.0011))));
        vec3 yard = mix(rail, vec3(0.20, 0.18, 0.155), ss(0.4, 0.6, vnoise(w * vec2(0.012, 0.003))));
        c = mix(c, mix(mix(shore, yard, step(2410.0, w.y)), mix(park, rail, track), grant), east * ss(3050.0, 3000.0, w.y + 0.6 * w.x + 700.0));
        /* the Outer Drive */
        float drive = abs(w.x + 868.0 + 26.0 * sin(w.y * 0.0021));
        float on = ss(13.0 + px, 13.0 - px, drive) * step(-3100.0, w.y) * step(w.y, 3000.0);
        c = mix(c, mix(vec3(0.23, 0.225, 0.215), vec3(0.12, 0.14, 0.06), ss(2.0 + px, 2.0 - px, drive)), on);
        /* the island */
        if (w.x > -330.0 && w.x < 260.0 && w.y > -1100.0 && w.y < 540.0) c = lawn;
      }
      diffuseColor.rgb = c;`,
    glow: /* glsl */ `
      if (uNight > 0.01 && vAux.w < 0.5) {
        /* street lamps, from far off a glow along the streets */
        vec2 w = vWorld.xy; vec2 c = vec2(100.584, 201.168), f = mod(w - vec2(-1781.0, 2157.0), c); float px = max(length(fwidth(w)), 0.01);
        float dx = min(f.x, c.x - f.x), dy = min(f.y, c.y - f.y);
        float dots = ss(9.0, 3.0, px), wide = 30.0 + px * px * 0.6;
        float beadx = mix(0.3, 2.2 * ss(0.6, 1.0, cos(w.y * 0.156)), dots), beady = mix(0.3, 2.2 * ss(0.6, 1.0, cos(w.x * 0.156)), dots);
        float lampx = exp(-dx * dx / wide) * beadx, lampy = exp(-dy * dy / wide) * beady;
        vec2 far2 = mod(w - vec2(-1781.0, 2157.0), 804.67); far2 = min(far2, 804.67 - far2);
        float major = exp(-far2.x * far2.x / (wide * 2.0)) * beadx + exp(-far2.y * far2.y / (wide * 2.0)) * beady;
        float town = step(w.x, -1545.0 + 900.0 * step(2700.0, w.y)) + step(w.y, -3100.0) + step(5200.0, w.y);
        float fade_ = min(1.0, 9.0 / px) * (0.55 + 0.9 * vnoise(w * 0.0031));
        outgoingLight += vec3(1.0, 0.63, 0.27) * uNight * min(town, 1.0) * ((lampx + lampy) * 0.75 + major * 1.1) * fade_ * ss(21000.0, 14000.0, length(w));
        float drive = abs(w.x + 868.0 + 26.0 * sin(w.y * 0.0021));
        outgoingLight += vec3(1.0, 0.66, 0.32) * uNight * step(abs(w.y), 3000.0) * min(1.0, 6.0 / px) * (exp(-pow(drive - 12.0, 2.0) / (5.0 + px * px * 0.35)) * mix(0.5, 2.4 * ss(0.75, 1.0, cos(w.y * 0.13)), ss(12.0, 4.0, px)) * 0.24 + exp(-pow(drive - 6.0, 2.0) / (3.0 + px * px * 0.35)) * 0.4 * step(0.72, hash1(vec2(floor(w.y / 14.0 + uClock * sign(w.x + 868.0 + 26.0 * sin(w.y * 0.0021)) * 1.4), sign(w.x)))));
      }`,
  });
}

/** Rows of houses on the city's grid, past the edge of its survey. */
function suburbs(plan, rnd) {
  const c = document.createElement("canvas");
  const [N, R] = [1100, 9000];
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true });
  const at = (v, s = 1) => ((v * s + R) / (2 * R)) * N;
  for (const rings of plan.land) {
    g.beginPath();
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) g[i ? "lineTo" : "moveTo"](at(r[i]), at(r[i + 1], -1));
      g.closePath();
    }
    g.fill("evenodd");
  }
  const dry = g.getImageData(0, 0, N, N).data;
  const onLand = (x, y) => dry[(round(at(y, -1)) * N + round(at(x))) * 4 + 3] > 200;
  const out = [];
  for (let i = -62; i < 20; i++)
    for (let j = -44; j < 34; j++) {
      const [x, y] = [-1781 + i * 100.584, 2157 + j * 201.168];
      const far = hypot(x + 50 - LOOP[0], y + 100 - LOOP[1]);
      if (far < LOOP[2] + 40 || far > 6900 || !onLand(x + 50, y + 100) || !onLand(x + 5, y + 5) || !onLand(x + 95, y + 195)) continue;
      const works = rnd() < 0.05;
      for (const e of [0, 1])
        for (let k = works ? 0 : 12; k < 188; ) {
          const l = works ? rnd(40, 80) : rnd(14, 44);
          const d = works ? rnd(30, 38) : rnd(13, 20);
          if (rnd() < 0.93 && k + l < 190) out.push([x + (e ? 87.5 - d / 2 : 13 + d / 2), y + k + l / 2, d, l - 1.4, works ? rnd(6, 13) : rnd(6, 11.5), 0, rnd()]);
          k += l;
        }
    }
  return out;
}

function boxes(list, material) {
  const b = new Builder();
  b.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0, 1);
  // in tiles, so that what is out of view costs nothing
  const tiles = new Map();
  for (const h of list) {
    const key = `${floor(h[0] / 2400)},${floor(h[1] / 2400)}`;
    (tiles.get(key) ?? tiles.set(key, []).get(key)).push(h);
  }
  const g = new T.Group();
  const o = new T.Object3D();
  const unitBox = b.geometry();
  for (const some of tiles.values()) {
    const box = unitBox.clone();
    box.setAttribute("seed", new T.InstancedBufferAttribute(Float32Array.from(some, (h) => h[6]), 1));
    const m = new T.InstancedMesh(box, material, some.length);
    some.forEach(([x, y, w, d, h, turn], i) => {
      o.position.set(x, y, 0);
      o.rotation.set(0, 0, turn);
      o.scale.set(w, d, h);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    g.add(m);
  }
  return g;
}

/** Soldier Field, the Planetarium, Buckingham Fountain and the light on the Palmolive. */
function landmarks(material) {
  const b = new Builder();
  b.color = [0.56, 0.52, 0.45];
  const [sx, sy] = [-868, -70]; // the stadium, open to the north
  const u = (r, w) => {
    const p = [];
    for (let i = 0; i <= 14; i++) p.push([sx + r * cos(PI + (PI * i) / 14), sy - 130 + r * sin(PI + (PI * i) / 14)]);
    return [[sx - r, sy + w], ...p.slice(0), [sx + r, sy + w]];
  };
  const [out, inn] = [u(92, 200), u(52, 200)];
  for (let i = 0; i + 1 < out.length; i++) {
    const [p, q, r, s] = [out[i], out[i + 1], inn[i + 1], inn[i]];
    b.quad([...p, 0], [...q, 0], [...q, 17], [...p, 17]);
    b.quad([...p, 17], [...q, 17], [...r, 1], [...s, 1]);
  }
  for (const e of [-1, 1]) {
    b.box([sx + e * 84, sy + 30, 17], [18, 120, 3]);
    for (let i = 0; i < 16; i++) for (const w of [-7, 7]) b.lathe([[1.1, 0], [0.9, 11]], [sx + e * 84 + w, sy - 27 + i * 7.6, 20], 7);
    b.box([sx + e * 84, sy + 30, 31], [18, 120, 4]);
  }
  b.color = [0.33, 0.27, 0.25];
  b.lathe([[24, 0], [24, 6], [18, 6], [18, 11], [12, 11], [12, 15], [11, 19], [7, 22], [0, 23.5]], [-40, 420, 0], 12);
  b.color = [0.5, 0.46, 0.4];
  b.lathe([[42, 0], [42, 1], [15, 1], [15, 3.5], [9, 3.5], [9, 6], [4, 6], [4, 8], [0, 8]], [-1047, 1475, 0], 24);
  return b.mesh(material);
}

// --- the others on Wright's sheet ----------------------------------------------------------

function ghosts() {
  const parts = [];
  const add_ = (build) => {
    const b = new Builder();
    build(b);
    parts.push(b);
  };
  const sq = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]];
  add_((b) => { // the Washington Monument
    b.prism(sq(8.4), -3, 152, { top: 0.625 });
    b.prism(sq(5.25), 152, 169, { top: 0.01 });
  });
  add_((b) => b.prism(sq(115.2), -3, 139, { top: 0.04 })); // the Great Pyramid
  add_((b) => { // the Eiffel Tower
    const run = [[-3, 62.5, 26], [20, 50, 21], [40, 40, 18], [57, 33, 15], [85, 23, 11.5], [115, 16.5, 9], [140, 12, 8]];
    for (const [ex, ey] of [[1, 1], [-1, 1], [-1, -1], [1, -1]])
      for (let i = 0; i + 1 < run.length; i++) {
        const leg = ([z, r, w]) => {
          const [p, q] = [r, max(r - w, 0)];
          const c = [[p, p], [q, p], [q, q], [p, q]].map(([x, y]) => [x * ex, y * ey, z]);
          return ex * ey > 0 ? c : [...c].reverse();
        };
        const [lo, hi] = [leg(run[i]), leg(run[i + 1])];
        for (let k = 0; k < 4; k++) b.quad(lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]);
      }
    for (const [z0, r0, z1, r1] of [[140, 12, 200, 6.5], [200, 6.5, 276, 3.4]]) b.prism(sq(r0), z0, z1, { top: r1 / r0 });
    for (const [z, r, h] of [[57, 36, 5], [115, 19, 5], [276, 5.5, 6]]) b.box([0, 0, z], [2 * r, 2 * r, h]);
    b.prism(sq(2.2), 282, 330, { top: 0.1 });
  });
  add_((b) => { // the Empire State Building
    for (const [x, y, z0, z1] of [[129, 57, -3, 25], [104, 50, 25, 95], [88, 42, 95, 290], [76, 38, 290, 320], [52, 32, 320, 365], [30, 24, 365, 381]]) b.box([0, 0, z0], [x, y, z1 - z0]);
    b.lathe([[6, 381], [6, 410], [3, 422], [0.7, 426], [0.7, 443]], [0, 0, 0], 10);
  });
  add_((b) => { // the Burj Khalifa: three wings that drop away in turn
    for (let i = 0; i < 24; i++) {
      const wing = i % 3;
      const step = floor(i / 3);
      const [z1, reach, half] = [70 + i * 22, 58 - step * 6.6, 12 - step * 0.8];
      const a = (TAU * wing) / 3 + 0.4;
      const p = [[0, -half], [reach - half, -half], [reach - half * 0.3, -half * 0.6], [reach, 0], [reach - half * 0.3, half * 0.6], [reach - half, half], [0, half]];
      b.prism(p.map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]), -3, z1);
    }
    b.lathe([[13, -3], [13, 585], [8, 600], [6, 640], [3.5, 690], [1.4, 740], [0.5, 828]], [0, 0, 0], 12);
  });
  return parts;
}

function label(lines, ink = "#fff") {
  const c = document.createElement("canvas");
  [c.width, c.height] = [660, 114 * lines.length];
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ink;
  lines.forEach((s, i) => {
    g.font = `500 100px "EB Garamond", Garamond, Georgia, serif`;
    const wide = g.measureText(s).width;
    g.save();
    g.translate(330, 60 + i * 110);
    if (wide > 640) g.scale(640 / wide, 1);
    g.shadowColor = "rgba(10,14,22,.8)";
    g.shadowBlur = 20;
    g.fillText(s, 0, 0);
    g.fillText(s, 0, 0);
    g.restore();
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// --- the flight ----------------------------------------------------------------------------

export const stops = [
  { t: 0, title: "Chicago, October 1956", text: "Frank Lloyd Wright unveiled the Illinois on 16 October 1956. He had in mind a site on the lakefront near the Adler Planetarium. This flight puts it beside the planetarium, on the island where the city then had a small airfield." },
  { t: 11, title: "At the same scale", text: "On his sheet Wright drew the Washington Monument, the Great Pyramid, the Eiffel Tower and the Empire State Building next to it. The Burj Khalifa, the tallest building there is now, is added on the right." },
  { t: 23, title: "Room for 15,000 cars", text: "Five terraces of parking step down from the two long sides. On the other two the roof of the car park is a landing ground for 100 helicopters." },
  { t: START, title: "A mile a minute", text: "The lifts were to run on rails, by atomic power, at a mile a minute. The flight keeps their pace from here to the top. Each car is five storeys tall and serves five floors at once." },
  { t: 49, title: "Why the shafts come out", text: "The lifts go straight up and the walls lean in, so the shafts come out through the glass. There are five banks, for about a hundred floors each. Where a bank ends, its shaft stops and leaves a parapet." },
  { t: 65, title: "Gardens on the way", text: "The first bank stops at {bank} m. Soon after it a garden stands out from the back of the tower, {garden} m up. Wright’s elevation shows planting there and a red pennant on a pole." },
  { t: 76, title: "Through the cloud", text: "On many days the upper third would have been out of sight from the street." },
  { t: 86, title: "The mile", text: "Floor 528. The tower is {across} metres across here, less than a tenth of its width at the foot. Above it is only an aerial. “There would be no sway at the peak of The Illinois,” Wright wrote." },
  { t: 101, title: "The longest sundial", text: "One October day in twenty seconds. In the morning the shadow lies across the Loop. At noon it runs {noon} km up the shore, and in the afternoon it goes out over the lake." },
  { t: 121, title: "Two sunsets", text: "From the top you can see farther round the Earth. The Sun sets there about {later} minutes later than it does in the street, so for that long only the top of the tower is in sunlight." },
  { t: 136, title: "No client", text: "Nobody came forward to build it, and Wright died in April 1959. No building has yet come within 700 metres of a mile." },
];

export async function make({ facts, load, stage }) {
  const plan = await load("chicago.json");
  const f = facts["mile-high"];
  const s = shapeOf(f);
  const { H } = s;
  const scene = new T.Scene();
  const rnd = dice(528);
  const coarse = matchMedia("(pointer: coarse)").matches;
  stage.camera.far = 90000;
  const sky = new Air(scene, { ground: [0.32, 0.34, 0.36], shadow: 900, map: coarse ? 2048 : 3072 });
  air.uScale.value = 900;
  air.uCloud.value = 0.3;

  const clouds = new Clouds({ slices: coarse ? 11 : 15 });
  scene.add(clouds.mesh);

  // the city's shadows, in a map of their own
  const farMap = new T.WebGLRenderTarget(coarse ? 2048 : 3072, coarse ? 2048 : 3072, { depthTexture: new T.DepthTexture(8, 8, T.UnsignedIntType) });
  const eye = new T.OrthographicCamera(-3500, 3500, 3500, -3500, 100, 14000);
  eye.up.set(0, 0, 1);
  eye.layers.set(1);
  const uniforms = {
    ...clouds.uniforms,
    farMap: { value: farMap.depthTexture },
    farMat: { value: new T.Matrix4() },
    farOn: { value: 0 },
    uAlt: { value: 0 },
    busy: { value: 0.3 },
  };
  const blank = new T.MeshBasicMaterial({ colorWrite: false });
  const was = new T.Vector3();
  const cast = (sun) => {
    uniforms.farOn.value = sun.z > 0.012 ? 1 : 0;
    if (!uniforms.farOn.value || was.distanceTo(sun) < (coarse ? 0.009 : 0.004)) return;
    was.copy(sun);
    eye.position.set(-1700, 1400, 0).addScaledVector(sun, 7000);
    eye.lookAt(-1700, 1400, 0);
    eye.updateMatrixWorld();
    uniforms.farMat.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    const r = stage.renderer;
    scene.overrideMaterial = blank;
    r.setRenderTarget(farMap);
    r.clear();
    r.render(scene, eye);
    r.setRenderTarget(null);
    scene.overrideMaterial = null;
  };

  // --- the tower
  const built = tower(f, s, uniforms);
  scene.add(built.group);
  const plain = paint(uniforms);
  const base = terraces(f, s, uniforms, rnd);
  scene.add(base.mesh);
  const gloss = paint(uniforms, { key: "gloss", glow: "{ vec3 rr = reflect(look, worldN); outgoingLight += skyAt(normalize(vec3(rr.xy, abs(rr.z)))) * (0.05 + 0.4 * pow(1.0 - max(dot(-look, worldN), 0.0), 4.0)); }" });
  const CARS = [[0.5, 0.1, 0.07], [0.12, 0.2, 0.3], [0.55, 0.52, 0.42], [0.16, 0.34, 0.33], [0.06, 0.06, 0.065], [0.6, 0.6, 0.58], [0.46, 0.38, 0.2], [0.2, 0.28, 0.18], [0.62, 0.42, 0.34]];
  const pick = (list) => list[floor(rnd(0, list.length))];
  const cars = flock(carShape(), gloss, base.cars.slice(0, coarse ? 900 : 1e9), () => pick(CARS));
  const copters = flock(copterShape(), gloss, base.copters);
  const flying = [0, 1, 2].map(() => {
    const g = new T.Group();
    const blades = new Builder();
    blades.color = [0.08, 0.08, 0.08];
    for (const a of [0, PI / 2]) blades.box([0, 0, 0], [10.8, 0.34, 0.06], a);
    const rotor = blades.mesh(plain);
    rotor.position.z = 3.45;
    g.add(new T.Mesh(copterShape(false), gloss), rotor);
    g.userData.rotor = rotor;
    scene.add(g);
    return g;
  });

  // gardens in the air
  const planted = [];
  const folk = [...base.people];
  for (const { ring, z } of built.beds) {
    const mid = mul(ring.reduce((a, p) => add([...a, 0], [...p, 0]).slice(0, 2), [0, 0]), 1 / ring.length);
    const size = hypot(ring[0][0] - mid[0], ring[0][1] - mid[1]);
    for (let i = 0; i < size * 2.2; i++) {
      const j = floor(rnd(0, ring.length));
      const p = lerp(lerp(ring[j], ring[(j + 1) % ring.length], rnd()), mid, rnd(0.08, 0.34));
      planted.push([...p, z, rnd(0, TAU), rnd(1.6, min(3 + size * 0.14, 6.5))]);
      if (i % 2) folk.push([...lerp(p, mid, rnd(0.1, 0.8)), z]);
    }
  }
  const trees = [...base.trees.map(([x, y, z, k]) => [x, y, z, rnd(0, TAU), k * 1.25]), ...planted];
  // and in the parks along the lake
  for (let i = 0; i < 2600; i++) {
    const [x, y] = [rnd(-1535, -770), rnd(560, 2400)];
    if (x > -1340 && x < -1210) continue;
    const [gx, gy] = [abs((((x + 760) / 196) % 1 + 1) % 1 - 0.5) * 196, abs((((y - 1476) / 164) % 1 + 1) % 1 - 0.5) * 164];
    if (min(98 - gx, 82 - gy) > 26 || abs(x + 868) < 40) continue;
    trees.push([x, y, 0, rnd(0, TAU), rnd(7, 13)]);
  }
  for (let i = 0; i < 420; i++) trees.push([rnd(-230, -30), rnd(-990, -270), 0, rnd(0, TAU), rnd(5, 11)]);
  const leafy = flock(treeShape(), paint(uniforms, { key: "leaf", lightOf: CITY_LIGHT, color: "diffuseColor.rgb *= 0.75 + 0.5 * vnoise(vWorld.xy * 1.7 + vWorld.z);" }), trees, () => pick(FALL).map((c) => c * rnd(0.8, 1.35)));
  const crowd = flock(personShape(), plain, folk.map(([x, y, z]) => [x, y, z, rnd(0, TAU), rnd(0.94, 1.06)]), () => pick([[0.1, 0.1, 0.13], [0.24, 0.2, 0.16], [0.3, 0.08, 0.07], [0.13, 0.17, 0.24], [0.4, 0.36, 0.28]]));
  leafy.frustumCulled = crowd.frustumCulled = false;
  scene.add(cars, copters, leafy, crowd);

  // pennants
  const red = dress(new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }), { key: "pennant", uniforms, light: TOWER_LIGHT, head: `uniform float busy;\n${LIGHT}`, color: "diffuseColor.rgb = vec3(0.62, 0.045, 0.03);", glow: "outgoingLight *= 1.1;" });
  const pennants = built.beds.map(({ z, pole, out, flag }) => {
    const g = new T.PlaneGeometry(1, 1, 3, 26);
    const m = new T.Mesh(g, red);
    m.castShadow = true;
    m.position.set(pole[0], pole[1] + out, z + out * 0.48);
    const rest = g.attributes.position.array.slice();
    m.userData.move = (w) => {
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const k = 0.5 - rest[i + 1]; // from the pole down
        const wide = (0.2 * (1 - k * 0.5) + (k > 0.96 ? -0.05 : 0)) * flag;
        const sway = flag * k * (0.10 + 0.045 * sin(w * 1.7 - k * 6));
        p[i] = rest[i] * wide * (0.75 + 0.25 * cos(k * 9 - w * 2.2)) + sway;
        p[i + 1] = rest[i] * wide * 0.28 * sin(k * 9 - w * 2.2) + flag * k * 0.06 * sin(w * 1.3 + k * 4);
        p[i + 2] = -k * flag * 0.98;
      }
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
      g.boundingSphere = null;
    };
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  // the cars of the lifts, five decks each, on the outside of their shafts
  const cabBox = new Builder();
  cabBox.box([0, 0, 0], [2.6, 3.1, 15.24]);
  const cabLit = shader({
    uniforms: { ...uniforms },
    vertexShader: "attribute vec4 aux; varying vec4 vAux; varying vec3 vWorld, vN; void main(){ vAux = aux; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec4 vAux; varying vec3 vWorld, vN;
      void main(){
        float f = fract(vAux.y / 3.048), w = max(fwidth(vAux.y) / 3.048, 1e-4), wx = max(fwidth(vAux.x), 1e-4);
        float open_ = ss(0.10 - w, 0.10 + w, f) * ss(0.90 + w, 0.90 - w, f) * ss(0.16 - wx, 0.16 + wx, min(vAux.x, vAux.z - vAux.x));
        vec3 dv = normalize(vWorld - cameraPosition);
        /* passengers, a row of them at the glass */
        float who = hash1(vec2(floor(vAux.x / 0.52), floor(vAux.y / 3.048) + 3.0 + vAux.z));
        vec2 q = vec2((fract(vAux.x / 0.52) - 0.5) * 0.52 + 0.08 * (fract(who * 31.0) - 0.5), f * 3.048 - 0.34 - 0.18 * fract(who * 9.0));
        float px = max(wx, w * 3.048);
        float body = step(0.38, who) * max(ss(px, -px, length(vec2(q.x, max(abs(q.y - 0.66) - 0.52, 0.0))) - 0.17), ss(px, -px, length(q - vec2(0.0, 1.52)) - 0.115));
        vec3 dress_ = mix(mix(vec3(0.10, 0.09, 0.10), vec3(0.24, 0.12, 0.08), fract(who * 17.0)), vec3(0.12, 0.17, 0.24), step(0.7, fract(who * 23.0)));
        dress_ = mix(dress_, vec3(0.42, 0.28, 0.20), step(1.40, q.y));
        float day = dot(uHorizon, vec3(0.33));
        vec3 inside_ = vec3(1.0, 0.74, 0.42) * (0.55 + 0.75 * ss(0.4, 0.95, f)) * mix(1.15, 2.3, uNight);
        inside_ = mix(inside_, dress_ * (0.5 + 0.4 * f), body * 0.92);
        float fr = 0.05 + 0.9 * pow(1.0 - max(dot(-dv, vN), 0.0), 5.0);
        vec3 glass = mix(inside_, skyAt(normalize(vec3(reflect(dv, vN).xy, 0.1))), fr);
        vec3 metal = vec3(0.62, 0.40, 0.18) * (day * 0.7 + 0.25 * max(dot(vN, uSun), 0.0));
        gl_FragColor = vec4(hazed(mix(metal, vN.z > 0.5 ? metal : glass, open_), cameraPosition, vWorld), 1.0);
      }`,
  });
  const cabs = built.cabs.map((c, i) => {
    const m = new T.Mesh(cabBox.geometry(), cabLit);
    m.position.set(c.e * (c.x + 0.35), c.y, 0);
    m.userData = { ...c, i };
    scene.add(m);
    return m;
  });

  // --- the city
  const lit = { light: CITY_LIGHT, head: LIGHT, uniforms, extra: "lit = mix(lit, mean * litShare * edge * 2.4 * pow(vnoise(id * vec2(0.45, 0.7) + vAux.z * 517.0), 1.6) * (0.2 + 1.1 * fract(vAux.z * 313.0)), blur);" };
  const facades = walls({ paint: PAINT, facade: [3.4, 3.75, 0.46, 0.55], litShare: 0.34, lamp: [2.0, 1.12, 0.42], roof: [0.17, 0.16, 0.15], ...lit });
  const small = walls({ paint: PAINT, facade: [3.6, 3.4, 0.34, 0.5], litShare: 0.3, lamp: [2.1, 1.05, 0.34], roof: [0.16, 0.13, 0.115], boxes: true, ...lit });
  const town = city(read(plan), facades, { base: 0, tile: 1100 });
  const v = new Int16Array(Uint8Array.from(atob(plan.houses), (c) => c.charCodeAt(0)).buffer);
  const houses = [];
  for (let i = 0; i < v.length; i += 7) houses.push([v[i] / 4, v[i + 1] / 4, v[i + 2] / 4, v[i + 3] / 4, v[i + 4] / 4, v[i + 5] / 1e4, v[i + 6] / 32768]);
  const rows = boxes(houses, small);
  const edge = boxes(suburbs(plan, dice(1871)), small);
  const known = landmarks(paint(uniforms, { key: "known", lightOf: CITY_LIGHT }));
  for (const g of [town, rows, edge, known]) g.traverse((m) => {
    m.castShadow = m.receiveShadow = false;
    m.layers.enable(1);
  });
  const soil = ground(uniforms);
  const shore = land(plan, soil, { top: 0, foot: -4 });
  shore.frustumCulled = false;
  scene.add(town, rows, edge, known, shore);

  const water = new Water({ size: 180000, height: -3, deep: [0.016, 0.034, 0.042], swell: 1, wide: 1, share: coarse ? 0.35 : 0.5, lit: "sunlit(vWorld)", head: LIGHT, uniforms });
  // the lake is three metres down, too little to tell apart from far off: let the land win
  Object.assign(water.material, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 64 });
  scene.add(water.mesh);

  // a steamer coming in, for scale
  {
    const b = new Builder();
    b.color = [0.2, 0.06, 0.045];
    const hull = [[-92, -9], [84, -9], [97, 0], [84, 9], [-92, 9]];
    b.prism(hull, -4, 5.5);
    b.color = [0.6, 0.58, 0.52];
    b.box([80, 0, 5.5], [14, 14, 8]);
    b.box([81, 0, 13.5], [8, 16, 3]);
    b.box([-78, 0, 5.5], [24, 15, 6]);
    b.color = [0.06, 0.055, 0.05];
    b.lathe([[2.3, 0], [2, 13]], [-74, 0, 11.5], 10);
    const m = b.mesh(plain);
    m.position.set(1500, 1500, 0);
    m.rotation.z = PI * 0.86;
    scene.add(m);
  }

  // --- the others
  const F = [0.88, -0.475];
  const S = [0.475, 0.88];
  const named = [[["Washington", "Monument", "169 m"], -620, 169, 250], [["Great Pyramid", "139 m"], -375, 139, 60], [["Eiffel Tower", "330 m"], 262, 330, 50], [["Empire State", "Building", "443 m"], 440, 443, 45], [["Burj Khalifa", "828 m, 2010"], 640, 828, 40]];
  const show = { value: 0 };
  const veil = shader({
    transparent: true,
    depthWrite: true,
    uniforms: { show, ...uniforms },
    vertexShader: "varying vec3 vWorld, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vWorld, vN; uniform float show;
      void main(){
        vec3 n = normalize(vN), d = normalize(vWorld - cameraPosition);
        float hatch = 0.5 + 0.5 * cos(vWorld.z * 6.2832 / 9.0); hatch = mix(hatch, 0.5, ss(1.5, 4.5, fwidth(vWorld.z)));
        float side = 0.62 + 0.38 * abs(dot(n, vec3(0.92, -0.39, 0.0)));
        vec3 c = vec3(0.115, 0.135, 0.175) * side * (0.85 + 0.3 * hatch);
        gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), show * 0.8);
      }`,
  });
  const [others, names] = [new T.Group(), new T.Group()];
  const shapes = ghosts();
  named.forEach(([lines, a, h, rise], i) => {
    const m = new T.Mesh(shapes[i].geometry(), veil);
    m.position.set(F[0] * 420 + S[0] * a, F[1] * 420 + S[1] * a, 0);
    m.rotation.z = i === 1 ? 0.5 : -0.5;
    m.renderOrder = 6;
    others.add(m);
    const t = new T.Sprite(new T.SpriteMaterial({ map: label(lines), transparent: true, opacity: 0, depthTest: false }));
    t.material.color.setScalar(2.6);
    t.center.set(0.5, 0);
    t.scale.set(330, 57 * lines.length, 1);
    t.position.set(m.position.x, m.position.y, h + rise);
    t.renderOrder = 7;
    names.add(t);
    if (rise > 100) {
      const b = new Builder();
      b.tube([[0, 0, h + 14], [0, 0, h + rise - 8]], 0.9, 4);
      const line = new T.Mesh(b.geometry(), veil);
      line.position.copy(m.position);
      names.add(line);
    }
  });
  scene.add(others, names);

  // the light at the tip, and the beacon on the Palmolive Building
  const beacon = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([...built.tip, 0, -19, H + 62, -1426, 4140, 176], 3)),
    shader({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: "varying vec3 vWorld; varying float vPale; void main(){ vWorld = position; vPale = step(3000.0, position.y); vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(24000.0 / -p.z, 5.0, 40.0); }",
      fragmentShader: "varying vec3 vWorld; varying float vPale; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float beat = mix(0.55 + 0.45 * sin(uClock * 2.4 + vWorld.z), 0.5 + 0.5 * sin(uClock * 0.6), vPale); gl_FragColor = vec4(mix(vec3(6.0, 0.7, 0.35), vec3(4.0, 3.9, 3.4), vPale) * pow(max(1.0 - r, 0.0), 2.6) * uNight * beat, 1.0); }",
    }),
  );
  beacon.frustumCulled = false;
  scene.add(beacon);

  water.skip = (e) => {
    const near = scene.children.filter((o) => o !== sky.dome && !o.isLight && o !== water.mesh && o !== sky.sun.target);
    if (e.z > 420) return near;
    return near.filter((o) => ![built.group, base.mesh, others].includes(o));
  };

  // --- time and movement
  const up = (t) => MINUTE * (t - START); // where the lifts are
  const climb = [
    // t, eye (east, north), where it looks (east, north, above or below), angle of view
    [42, [178, -20], [0, 60, 40], 62],
    [48, [176, 34], [-60, 60, 20], 62],
    [54, [128, 62], [-60, -30, -40], 62],
    [60, [92, 14], [-20, -60, -52], 62],
    [66, [112, -18], [-10, 10, 24], 60],
    [71, [92, 78], [-8, 0, 28], 58],
    [75, [18, 118], [-6, -6, -4], 58],
    [80, [-70, 84], [0, -20, 14], 60],
    [86, [-78, -6], [4, -18, 24], 58],
    [90, [-60, -52], [3, -17, 18], 57],
    [93, [-36, -88], [1, -16, 14], 56],
  ].map(([t, e, l, v]) => [t, [...e, up(t)], [l[0], l[1], up(t) + l[2]], v]);
  const path = [
    [0, [4300, -2350, 26], [-150, 130, 620], 40],
    [6, [3300, -1800, 40], [-120, 110, 640], 44],
    [12, [2560, -1390, 74], [60, 50, 600], 50],
    [18, [2180, -1130, 128], [80, 40, 560], 52],
    [23.5, [1420, -760, 210], [40, -20, 330], 52],
    [28, [560, -370, 150], [30, -60, 30], 54],
    [32, [318, -216, 74], [30, -34, 34], 58],
    [36.5, [226, -92, 58], [16, 10, 62], 62],
    ...climb,
    [96, [24, -118, 1614], [0, -16, 1606], 56],
    [99.5, [120, -240, 1740], [-90, 60, 1520], 58],
    [104, [420, -780, 2260], [-720, 760, 260], 60],
    [112, [460, -1180, 2600], [-500, 900, 0], 60],
    [119, [260, -1500, 2300], [120, 700, 200], 58],
    [126, [-1250, -2300, 1330], [-80, 60, 900], 50],
    [134, [-1500, -2900, 700], [-120, 160, 800], 46],
    [146, [-900, -3700, 430], [-230, 200, 700], 46],
  ];
  const curve = new Curve(path.map((k) => k[0]), path.map((k) => [...k[1], ...k[2], k[3]]));
  const DECLINATION = -8.9; // of the Sun, on 16 October
  // by the flight's time: the climb is quick, the morning slow, the afternoon quicker
  const HOURS = [[0, 6.98], [START, 7.36], [101, 7.5], [102.5, 7.62], [109, 9.6], [110.5, 10.3], [119, 15.9], [121, 16.9], [123, 17.18], [129, 17.43], [136.5, 17.6], [146, 18.0]];
  const clock = (t) => {
    let i = 1;
    while (i < HOURS.length - 1 && t > HOURS[i][0]) i++;
    const [[t0, a], [t1, b]] = [HOURS[i - 1], HOURS[i]];
    return a + ((b - a) * min(max(t - t0, 0), t1 - t0)) / (t1 - t0);
  };

  // what the captions say, worked out
  const deg = 180 / PI;
  const noon = sunAt(f.latitude, DECLINATION, 12);
  const dip = 0.0293 * sqrt(H);
  const set = (alt) => {
    for (let h = 15; h < 19; h += 0.0005) if (asin(sunAt(f.latitude, DECLINATION, h).z) * deg < alt) return h;
    return 18;
  };

  return {
    scene,
    water,
    length: 146,
    path: curve,
    credit: `City: ${plan.credit}`,
    near: (t) => (t < 25 ? 6 : t < 100 ? 3 : 20),
    fill: {
      bank: f.shape.lifts.floors[0],
      garden: f.shape.garden.top.toLocaleString("en"),
      across: round(2 * f.shape.kite.corner[0] * s.k(H)),
      noon: ((H * hypot(noon.x, noon.y)) / noon.z / 1000).toFixed(1),
      later: round((set(-dip) - set(0)) * 60),
    },
    orbit: { target: [0, 0, 760], radius: [330, 6000], start: [3300, -1.75, 0.02], low: 6, fov: 46, dip: 0.24 },
    update(t, w, camera, free) {
      const hour = clock(t);
      const sun = sunAt(f.latitude, DECLINATION, hour);
      const alt = asin(sun.z) * deg;
      air.uClock.value = w;
      air.uTurn.value = ((hour - 12) / 24) * TAU;
      uniforms.uAlt.value = alt;
      const z = camera ? camera.position.z : 100;
      // the shadow map follows what is near
      if (free || t < 24 || t > 104) {
        sky.focus.set(0, 0, 780);
        sky.reach = 960;
      } else if (t < START + 4) {
        sky.focus.set(10, -20, 60);
        sky.reach = 330;
      } else {
        sky.focus.set(0, -8, round(z / 50) * 50);
        sky.reach = 190;
      }
      const shadows = sky.set(sun, { density: 1 / ramp([[0, 14000], [24, 15000], [90, 23000], [120, 23000], [146, 16000]], t), moonlight: 1.2, tint: ramp([[124, 1.45], [130, 2.6], [138, 2.6], [143, 1.45]], t), fill: ramp([[98, 0.9], [104, 0.78], [120, 0.78], [125, 0.95]], t), lift: ramp([[121, 0], [129, 1.25]], t) });
      const night = air.uNight.value;
      const beam = sky.sun.color;
      const up_ = alt > -2 ? 1 : 0;
      water.material.uniforms.sunlight.value.set(beam.r * up_, beam.g * up_, beam.b * up_);
      clouds.lit.value.set(beam.r * up_, beam.g * up_, beam.b * up_).multiplyScalar(1.25);
      cast(sun);

      // broken cloud in the morning, thickest round the tower as the flight goes through
      const sheet = clouds.uniforms.uSheet.value;
      const cover = ramp([[0, 0.60], [60, 0.60], [97, 0.61], [103, 0.80], [120, 0.80], [128, 0.66], [146, 0.64]], t);
      sheet.set(cover, (hour - 7) * 0.012 + w * 0.00003, ramp([[36, -0.3], [62, 0.17], [96, 0.17], [102, -0.3]], t), ramp([[36, 1700], [62, 420], [96, 420], [102, 1700]], t));
      if (camera) clouds.sort(camera.position);
      air.uMist.value.set(clouds.low - 6, clouds.high - 8, free ? 0 : ramp([[60, 0], [68, 1 / 62], [92, 1 / 62], [97, 0]], t), 260);

      const busy = 0.18 + 0.42 * night;
      uniforms.busy.value = busy;
      facades.userData.on = busy;

      // lifts: together through the climb, each to the end of its own shaft
      for (const m of cabs) {
        const { top, i } = m.userData;
        const span = top - 15.24 - 37.5;
        let at = up(t) + 3;
        if (free || t < START - 1 || t > TOP + 6) {
          const k = ((w * MINUTE + i * 577) / span) % 2;
          at = 37.5 + span * (k > 1 ? 2 - k : k);
        }
        m.position.z = min(max(at, 37.5), top - 15.24);
      }
      flying.forEach((g, i) => {
        const a = w * (0.10 + 0.02 * i) + i * 2.3 + 0.8;
        const [r, h] = [[230, 128], [330, 176], [150, 1080]][i];
        g.position.set(r * cos(a), 40 + r * 0.8 * sin(a), h + 7 * sin(w * 0.4 + i));
        g.rotation.set(0.1, 0.1, a + PI / 2);
        g.userData.rotor.rotation.z = w * 34;
      });
      pennants.forEach((m) => m.userData.move(w));
      const near = z < 700;
      cars.visible = copters.visible = near;
      show.value = free ? 0 : smooth(9.5, 12.5, t) * (1 - smooth(22.5, 25, t));
      others.visible = names.visible = show.value > 0.002;
      names.children.forEach((o) => o.isSprite && (o.material.opacity = show.value));

      return {
        shadows: shadows || t < START + 5,
        exposure: ramp([[0, 1.2], [24, 1.14], [60, 1.1], [99, 1.08], [104, 1.3], [119, 1.3], [126, 1.25], [134, 1.42], [146, 1.95]], t),
        bloom: 0.32 + 0.4 * night,
      };
    },
  };
}
