// What most of the flights share: the catalog's own models dressed for close
// quarters, ground to stand them on, trees, people and traffic, and a camera
// that can cut from one place to another.

import * as T from "../vendor/three.module.min.js";
import { air, dress, shader, sunAt } from "./air.js";
import { Builder, TAU, cross, dice, dot, sub, unit } from "./build.js";
import { Curve, ramp, smooth } from "./stage.js";

const num = (x) => (Number.isInteger(x) ? `${x}.0` : `${x}`);
const vec = (c) => `vec3(${c.map(num).join(",")})`;

/** Smooth noise over the plane, from -1 to 1, with finer noise laid over it. */
export function noise(seed = 1) {
  const at = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const one = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((k) => k * k * (3 - 2 * k));
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (x, y, rows = 3) => {
    let [sum, k, all] = [0, 1, 0];
    for (let i = 0; i < rows; i++) {
      sum += k * one(x * 2 ** i + i * 17.3, y * 2 ** i - i * 9.1);
      all += k;
      k *= 0.5;
    }
    return (sum / all) * 2 - 1;
  };
}

// --- the catalog's models -------------------------------------------------------------

/** The triangles of a model in docs/assets/models, in metres. */
export function solid(json) {
  const { step: k, v, t } = json;
  const at = (i) => [v[3 * i] * k, v[3 * i + 1] * k, v[3 * i + 2] * k];
  const out = [];
  for (let i = 0; i < t.length; i += 4) {
    const ids = [t[i], t[i + 1], t[i + 2]];
    const [a, b, c] = ids.map(at);
    const n = cross(sub(b, a), sub(c, a));
    const l = Math.hypot(...n);
    if (l < 1e-9) continue;
    out.push({ ids, p: [a, b, c], n: n.map((x) => x / l), area: l / 2, mid: [0, 1, 2].map((d) => (a[d] + b[d] + c[d]) / 3), part: t[i + 3] >> 3, tone: t[i + 3] & 3 });
  }
  return out;
}

/** Sort triangles into Builders by the name `sort` gives each; null leaves one out.
 *  `sort` may also return [name, colour, aux]. Bends of less than `crease` degrees
 *  are shaded as curves. */
export function skin(tris, sort, { crease = 32, out = {}, move = null } = {}) {
  const least = Math.cos((crease * Math.PI) / 180);
  const kept = [];
  const round = new Map();
  for (const f of tris) {
    const to = sort(f);
    if (!to) continue;
    const [name, color = [1, 1, 1], aux = [0, 0, 0, 0]] = Array.isArray(to) ? to : [to];
    kept.push([f, name, color, aux]);
    for (const i of f.ids) (round.get(i) ?? round.set(i, []).get(i)).push(f);
  }
  for (const [f, name, color, aux] of kept) {
    const b = (out[name] ??= new Builder());
    b.color = color;
    const ids = f.p.map((p, j) => {
      const n = [0, 0, 0];
      for (const g of round.get(f.ids[j])) if (dot(g.n, f.n) > least) for (let d = 0; d < 3; d++) n[d] += g.n[d] * g.area;
      return b.vertex(move ? move(p) : p, unit(n), aux);
    });
    b.i.push(...ids);
  }
  return out;
}

/** The model's drawn lines, as bars. `wide` gives a width for each weight. */
export function wires(json, b, wide, keep = () => true) {
  const { step: k, v } = json;
  for (const [weight, part, ...ids] of json.l) {
    const pts = ids.map((i) => [v[3 * i] * k, v[3 * i + 1] * k, v[3 * i + 2] * k]);
    const w = typeof wide === "function" ? wide(weight, part, pts) : wide;
    if (w && pts.length > 1 && keep(weight, part, pts)) for (let i = 1; i < pts.length; i++) b.beam(pts[i - 1], pts[i], w, w, [0, 0, 1], false);
  }
  return b;
}

// --- surfaces --------------------------------------------------------------------------

/** Given as `aux`, it keeps windows off a face. */
export const BARE = [0, 0, -1, 0];
/** Given as `aux`, it makes a face glow at night. */
export const LAMP = [0, 0, -2, 0];
/** The same colour, lighter or darker. */
export const shade = (c, k) => c.map((x) => x * k);

const STUFF = /* glsl */ `
varying vec3 vLocal, vFlat; varying vec4 vAux; uniform float uShare;
float pane, lit;
float edge(float d, float w){ return clamp(d / max(w, 1e-4) + 0.5, 0.0, 1.0); }
float line(float x, float gap, float half_, float w){ float f = abs(fract(x / gap + 0.5) - 0.5) * gap; float fine = clamp((half_ - f) / max(w, 1e-4) + 0.5, 0.0, 1.0); return mix(fine, 2.0 * half_ / gap, ss(gap * 0.25, gap * 0.7, w)); }`;

/** A building material. Everything finer than the model is drawn here:
 *  course: [length, height, depth of joint], window: [bay, storey, width, height, lift] in metres,
 *  lit: the share of windows alight at night, gloss: how much sky it mirrors,
 *  around: true if walls are turned about the origin of the piece. */
export function stuff({ key = "", course, window: w, lit = 0.35, lamp = [2.4, 1.45, 0.65], gloss = 0, rough = 0.25, grain = 0.35, grime = 0, foot = 0, glass = [0.03, 0.038, 0.045], around = false, color = "", glow = "", light = "", head = "", normal = "", uniforms = {}, side = T.FrontSide, snow = "0.0", ...rest } = {}) {
  const share = { value: lit };
  const m = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side, ...rest });
  dress(m, {
    key: `stuff${key}${[course, w, gloss, rough, grain, grime, foot, glass, around, lamp, snow]}${color.length}/${head.length}`,
    light,
    normal,
    uniforms: { ...uniforms, uShare: share },
    vertexHead: "attribute vec4 aux; varying vec3 vLocal, vFlat; varying vec4 vAux;",
    vertex: "vLocal = vw.xyz; vFlat = objectNormal; vAux = aux;",
    head: STUFF + head,
    color: /* glsl */ `
      pane = 0.0; lit = 0.0;
      vec3 N = normalize(vFlat); vec3 c = diffuseColor.rgb;
      bool lies = abs(N.z) > 0.72;
      vec2 q = lies ? vLocal.xy : vec2(${around ? "atan(vLocal.y, vLocal.x) * length(vLocal.xy)" : "dot(vec2(-N.y, N.x) / max(length(N.xy), 1e-3), vLocal.xy)"}, vLocal.z);
      float px = max(length(fwidth(vWorld)) * 0.75, 1e-4), far_ = length(vWorld - cameraPosition);
      float blot = fbm(q * ${num(grain)} * 0.21 + N.xy * 9.0), fine = vnoise(q * ${num(grain)} * 9.0);
      c *= 1.0 + ${num(rough)} * (blot * 1.7 - 0.85) + ${num(rough * 0.5)} * (fine - 0.5) * ss(0.5, 0.05, px * ${num(grain)} * 4.0);
      ${course ? /* glsl */ `
      { vec2 g = q / vec2(${num(course[0])}, ${num(course[1])}); float row = floor(g.y); g.x += 0.5 * mod(row, 2.0) + 0.13 * hash1(vec2(row, 3.0));
        float tone = hash1(vec2(floor(g.x), row));
        float j = max(line(q.y, ${num(course[1])}, 0.02, px), line(g.x * ${num(course[0])}, ${num(course[0])}, 0.016, px));
        c *= (1.0 - ${num(course[2] ?? 0.45)} * j) * (0.92 + 0.16 * mix(tone, 0.5, ss(0.3, 1.2, px / ${num(course[1])}))); }` : ""}
      ${w ? /* glsl */ `
      if (abs(N.z) < 0.4) {
        vec2 g = vec2(q.x / ${num(w[0])}, (q.y - ${num(foot)}) / ${num(w[1])}); vec2 id = floor(g), f = fract(g) - 0.5; f.y -= ${num((w[4] ?? 0) / w[1])};
        vec2 p2 = vec2(px) / vec2(${num(w[0])}, ${num(w[1])});
        float seen = edge(${num(w[2] / w[0] / 2)} - abs(f.x), p2.x) * edge(${num(w[3] / w[1] / 2)} - abs(f.y), p2.y), mean = ${num((w[2] * w[3]) / w[0] / w[1])};
        float blur = ss(0.3, 0.85, max(p2.x, p2.y)), on = step(0.0, g.y) * step(-0.5, vAux.z);
        pane = mix(seen, mean, blur) * on;
        float r = hash1(id + floor(N.xy * 17.0));
        lit = mix(seen * step(1.0 - uShare, r) * (0.45 + fract(r * 57.0)), mean * uShare * 0.8, blur) * on;
        float trim = edge(${num((w[2] / 2 + 0.14) / w[0])} - abs(f.x), p2.x) * edge(${num((w[3] / 2 + 0.14) / w[1])} - abs(f.y), p2.y) * (1.0 - seen) * on;
        c *= 1.0 + 0.16 * trim * (1.0 - blur);
        c = mix(c, ${vec(glass)}, pane);
      }` : ""}
      ${grime ? `c *= mix(${num(1 - grime)}, 1.0, ss(0.0, 7.0, vLocal.z + 3.0 * (blot - 0.5))) * (1.0 - ${num(grime * 0.45)} * ss(0.52, 0.75, vnoise(vec2(q.x * 0.9, q.y * 0.045))) * (lies ? 0.0 : 1.0));` : ""}
      { float cover = (${snow}) * ss(0.42, 0.62, N.z + 0.35 * (blot - 0.5)); c = mix(c, vec3(0.78, 0.81, 0.86), cover); }
      ${color}
      diffuseColor.rgb = c;`,
    glow: /* glsl */ `
      { float shine = max(pane, ${num(gloss)});
        if (shine > 0.01) {
          vec3 rr = reflect(look, worldN); rr.z = abs(rr.z);
          float fr = 0.06 + 0.94 * pow(1.0 - max(dot(-look, worldN), 0.0), 5.0);
          vec3 sk = skyAt(rr) * 0.85 + directLight.color * 0.0;
          outgoingLight = mix(outgoingLight, sk, clamp(shine * (fr + ${num(gloss * 0.18)}), 0.0, 1.0));
        } }
      outgoingLight += ${vec(lamp)} * (lit + 0.55 * step(vAux.z, -1.5)) * uNight;
      ${glow}`.replace(" + directLight.color * 0.0", ""),
  });
  m.userData.lit = share;
  return m;
}

/** How a wall is clad: plain, strips of window, glass from floor to floor, or metal panels. */
export const CLAD = { PLAIN: 0, STRIP: 1, FULL: 2, PANEL: 4 };
const ROOMS = {
  head: /* glsl */ `
    vec3 inner; float glassy, below;`,
  color: /* glsl */ `
    inner = vec3(0.0); glassy = 0.0; below = step(vAux.z, 0.0) * step(N.z, -0.5);
    if (vAux.z > 0.0) {
      float u = vAux.x, hs = vAux.z, k = floor(vAux.w + 0.5), f = fract(vAux.y), id = floor(vAux.y), py = px / hs;
      float lo = 0.1, hi = 1.01;
      if (k > 0.5 && k < 1.5) { lo = 0.30; hi = 0.80; float run = floor(u / 13.0 + 7.0 * hash1(vec2(id, 5.0))); if (hash1(vec2(run, id + N.x * 3.0)) < 0.22) lo = 2.0; }
      if (k > 0.5 && k < 2.5) glassy = edge(f - lo, py) * edge(hi - f, py);
      float bar = line(u, 1.6, 0.05, px), blur = ss(0.25, 1.4, px);
      c *= 1.0 - 0.22 * (1.0 - glassy) * max(line(u, k > 3.5 ? 2.4 : 6.4, 0.03, px), k > 3.5 ? line(u * 0.62 + vAux.y * hs, 3.4, 0.03, px) : line(vAux.y * hs, hs, 0.03, px)) * (1.0 - blur);
      if (glassy > 0.004) {
        vec3 d = normalize(vWorld - cameraPosition), T_ = normalize(vec3(-N.y, N.x, 0.0)), B_ = cross(N, T_);
        vec3 r = vec3(dot(d, T_), dot(d, B_), max(-dot(d, N), 0.03));
        float W = 9.6, room = floor(u / W); vec2 p = vec2(fract(u / W) * W, f * hs);
        float tz = 7.0 / r.z, tx = (r.x > 0.0 ? W - p.x : p.x) / max(abs(r.x), 1e-3), ty = (r.y > 0.0 ? hs - p.y : p.y) / max(abs(r.y), 1e-3), t = min(tz, min(tx, ty));
        vec3 h = vec3(p + r.xy * t, r.z * t); float key = hash1(vec2(room + 3.0, id + k * 7.0 + floor(N.x * 5.0)));
        vec3 a = key < 0.2 ? vec3(0.52, 0.17, 0.08) : key < 0.36 ? vec3(0.16, 0.27, 0.36) : key < 0.5 ? vec3(0.55, 0.42, 0.18) : vec3(0.60, 0.57, 0.52);
        float tube_ = 0.0;
        if (t == ty) { a = r.y > 0.0 ? vec3(0.62) : vec3(0.33, 0.24, 0.16); if (r.y > 0.0) tube_ = ss(0.09, 0.05, abs(fract(h.z / 2.3) - 0.5)) * step(0.6, fract(h.x / 2.4 + 0.3)); }
        else if (t == tz) { a *= fract(h.x / 2.4 + key) < 0.38 && h.y < 2.2 ? 0.45 : 1.0; a *= 0.92 + 0.16 * step(0.5, fract(h.x / 1.2)); }
        else a *= 0.8;
        a *= h.y < 1.0 && t != ty ? 0.75 : 1.0; // tables and what is on them
        float on = step(1.0 - uShare, hash1(vec2(room * 3.1, id + k + 2.0)));
        vec3 seen = a * (uHorizon * 0.62 * exp(-h.z / 5.0) + vec3(1.0, 0.76, 0.48) * on * (0.10 + 1.15 * uNight)) + vec3(2.2, 1.9, 1.5) * tube_ * on * (0.35 + 0.65 * uNight);
        vec3 mean = vec3(0.46, 0.42, 0.37) * (uHorizon * 0.34 + vec3(1.0, 0.76, 0.48) * on * (0.10 + 0.95 * uNight));
        inner = mix(seen, mean, ss(0.5, 1.6, px)); glassy *= 1.0 - bar * (1.0 - blur * 0.4);
        c = mix(c, vec3(0.025, 0.03, 0.034), glassy); pane = glassy;
      }
    }`,
  glow: /* glsl */ `
    outgoingLight += inner * glassy * 0.9;
    if (below > 0.5) { outgoingLight += diffuseColor.rgb * uHorizon * 0.16; vec2 g = (fract(vLocal.xy / 3.4) - 0.5) * 3.4; float pr = max(length(fwidth(vWorld)), 1e-3); outgoingLight += vec3(1.0, 0.74, 0.44) * (diffuseColor.rgb * 0.30 + 2.6 * mix(ss(0.24, 0.12, length(g)), 0.012, ss(0.5, 2.0, pr))) * uNight * uShare * 1.4; }`,
};
/** Walls with rooms behind the glass, which are worked out and not modelled. They need
 *  aux: metres along, storeys up, the height of a storey, and what the wall is clad with. */
export const rooms = (key, o = {}) => stuff({ key, rough: 0.07, grain: 0.12, lit: 0.62, ...ROOMS, ...o, head: ROOMS.head + "\n" + (o.head ?? ""), color: ROOMS.color + (o.color ?? ""), glow: ROOMS.glow + (o.glow ?? "") });

/** A material that only shines: lamps, screens, signs. */
export const beacon = (color, { night = 1, day = 0, ...rest } = {}) =>
  shader({
    vertexShader: "varying vec3 vWorld; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\n vec4 w = modelMatrix * p; vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vWorld; void main(){ vec3 c = ${vec(color)} * mix(${num(day)}, ${num(night)}, uNight); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0); }`,
    ...rest,
  });

// --- the ground --------------------------------------------------------------------------

/** Ways to colour the ground at a point: each is a GLSL function of place, blur and distance. */
export const LAND = {
  meadow: /* glsl */ `vec3 meadow(vec2 w, float px, float d){ float n = fbm(w * 0.011), m = fbm(w * 0.13), g = vnoise(w * 2.3); vec3 c = mix(vec3(0.115, 0.150, 0.045), vec3(0.235, 0.225, 0.085), n * 0.8 + m * 0.35 - 0.1); return c * (0.86 + 0.28 * mix(g, 0.5, ss(0.1, 0.6, px))); }`,
  sand: /* glsl */ `vec3 sand(vec2 w, float px, float d){ float n = fbm(w * 0.0016), m = fbm(w * 0.02 + 5.0); vec3 c = mix(vec3(0.46, 0.35, 0.225), vec3(0.62, 0.49, 0.33), n * 0.7 + m * 0.5); float r = sin(w.x * 0.9 + w.y * 0.35 + 6.0 * vnoise(w * 0.05)); return c * (0.96 + 0.05 * r * ss(0.9, 0.1, px)); }`,
  flags: /* glsl */ `vec3 flags(vec2 w, float px, float size){ vec2 g = w / size; float t = hash1(floor(g)); vec2 f = abs(fract(g) - 0.5) * size; float j = clamp((max(f.x, f.y) - size * 0.5 + 0.02) / max(px, 1e-3) + 0.5, 0.0, 1.0) * ss(size * 0.8, size * 0.25, px); return vec3(0.36, 0.335, 0.29) * (0.86 + 0.2 * mix(t, 0.5, ss(size * 0.3, size, px)) + 0.16 * (fbm(w * 0.08) - 0.5)) * (1.0 - 0.45 * j); }`,
  earth: /* glsl */ `vec3 earth(vec2 w, float px, float d){ float n = fbm(w * 0.05), m = fbm(w * 0.6 + 9.0); return mix(vec3(0.27, 0.205, 0.135), vec3(0.42, 0.335, 0.225), n * 0.7 + m * 0.4 - 0.05); }`,
  fields: /* glsl */ `vec3 fields(vec2 w, float px, float d){
    float wide = fbm(w * 0.00052 + 3.0), size = wide > 0.47 ? 1.0 : 1.9;
    vec2 q = w + 90.0 * vec2(vnoise(w * 0.0023), vnoise(w * 0.0023 + 9.0)); vec2 cell = vec2(150.0, 260.0) * size; vec2 g = q / cell; g.y += 0.37 * floor(g.x); vec2 id = floor(g), f = fract(g); float k = hash1(id + 2.0), k2 = hash1(id + 5.0);
    vec3 c = k < 0.42 ? mix(vec3(0.12, 0.155, 0.05), vec3(0.17, 0.19, 0.07), k2) : k < 0.72 ? mix(vec3(0.29, 0.255, 0.115), vec3(0.22, 0.215, 0.09), k2) : k < 0.88 ? mix(vec3(0.205, 0.165, 0.105), vec3(0.17, 0.15, 0.09), k2) : vec3(0.33, 0.29, 0.14);
    c = mix(c, vec3(0.185, 0.185, 0.082), 0.35 + 0.35 * ss(1500.0, 7000.0, d)) * (0.8 + 0.5 * wide);
    float rows = 0.5 + 0.5 * sin((k > 0.5 ? q.x : q.y) * 1.7); c *= 0.9 + 0.2 * mix(rows, 0.5, ss(0.4, 1.6, px)) * step(0.42, k) + 0.22 * (fbm(w * 0.03) - 0.2);
    vec2 e = min(f, 1.0 - f) * cell; float hedge = 1.0 - ss(1.6, 3.4 + px, min(e.x, e.y) + 1.6 * vnoise(w * 0.4)); c = mix(c, vec3(0.065, 0.085, 0.03), hedge * 0.9 * ss(16.0, 4.0, px));
    float wood = ss(0.56, 0.585, fbm(w * 0.0016 + 11.0) + 0.02 * vnoise(w * 0.03)); return mix(c, vec3(0.052, 0.074, 0.028) * (0.7 + 0.7 * vnoise(w * 0.11)), wood * ss(300.0, 900.0, d)); }`,
};

/** A level sheet out to the horizon. `color` is GLSL that sets `c` from `w`, `px` and `d`. */
export function ground({ color, land = ["meadow"], head = "", uniforms = {}, z = 0, size = 16000, hole = null, key = "", ...rest } = {}) {
  const g = new T.CircleGeometry(size, 96);
  const m = dress(new T.MeshLambertMaterial({ color: 0xffffff, ...rest }), {
    key: `ground${key}${land}${color?.length}${head.length}`,
    uniforms,
    head: land.map((k) => LAND[k]).join("\n") + STUFF.replace("varying vec3 vLocal, vFlat; varying vec4 vAux; uniform float uShare;", "") + head,
    color: /* glsl */ `vec2 w = vWorld.xy; float px = max(length(fwidth(w)) * 0.7, 1e-4), d = length(vWorld - cameraPosition); vec3 c;
      ${hole ? `if (${hole}) discard;` : ""}
      ${color ?? `c = ${land[0]}(w, px, d);`}
      diffuseColor.rgb = c;`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.position.z = z;
  mesh.receiveShadow = true;
  return mesh;
}

/** Low hills round the horizon, so that the plain has an end. */
export function hills({ from = 6000, to = 11000, high = 260, seed = 3, color = [0.15, 0.165, 0.085], z = -4, gap = null } = {}) {
  const b = new Builder();
  const rnd = dice(seed);
  const waves = Array.from({ length: 7 }, (_, i) => [2 + i * 3, rnd(0, TAU), 1 / (1 + i * 0.55)]);
  const n = 180;
  const rows = [0, 0.18, 0.42, 0.62, 0.82, 1].map((k, j) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (TAU * (i % n)) / n;
      const r = from + (to - from) * k;
      let h = 0;
      for (const [f, p, s] of waves) h += s * Math.sin(f * a + p + k * 1.7 * f * 0.3);
      h = high * Math.max(0.18, 0.5 + 0.3 * h) * Math.sin(Math.PI * Math.min(k * 0.72, 1)) * (gap ? gap(a) : 1);
      return [r * Math.cos(a), r * Math.sin(a), z + (j ? h : 0)];
    }),
  );
  b.color = color;
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < n; i++) b.quad(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]);
  // shade the slopes as curves
  const g = b.geometry();
  const at = new Map();
  const [p, nn] = [g.attributes.position, g.attributes.normal];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(0)},${p.getY(i).toFixed(0)}`;
    const s = at.get(k) ?? at.set(k, [0, 0, 0]).get(k);
    const up = nn.getZ(i) < 0 ? -1 : 1;
    [s[0], s[1], s[2]] = [s[0] + up * nn.getX(i), s[1] + up * nn.getY(i), s[2] + up * nn.getZ(i)];
  }
  for (let i = 0; i < p.count; i++) nn.setXYZ(i, ...unit(at.get(`${p.getX(i).toFixed(0)},${p.getY(i).toFixed(0)}`)));
  const m = new T.Mesh(g, stuff({ rough: 0.5, grain: 0.02, side: T.DoubleSide }));
  m.receiveShadow = false;
  return m;
}

// --- small things, many times over ------------------------------------------------------

/** Standing things: places are [x, y, z, turn, size, height]. */
export function flock(geometry, material, places, tint) {
  const m = new T.InstancedMesh(geometry, material, places.length);
  const o = new T.Object3D();
  const c = new T.Color();
  places.forEach(([x, y, z = 0, turn = 0, k = 1, h = k], i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, 0, turn);
    o.scale.set(k, k, h);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (tint) m.setColorAt(i, c.setRGB(...tint(i)));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

const MOVE_HEAD = /* glsl */ `attribute vec4 place, go; attribute vec3 pace, tint; varying vec3 vTint; uniform float uClock, uShow;
  vec4 stand; float gait;
  void step_(){ float f = fract(go.w + uClock * pace.x); if (pace.y > 0.5) { f = abs(2.0 * f - 1.0); } float a = place.w + (pace.y > 0.5 && fract(go.w + uClock * pace.x) < 0.5 ? 3.14159265 : 0.0);
    float in_ = pace.y > 0.5 || pace.x == 0.0 ? 1.0 : smoothstep(0.0, 0.03, f) * smoothstep(1.0, 0.97, f);
    stand = vec4(place.xyz + go.xyz * f, a); gait = in_ * pace.z * uShow; }
  vec3 turn_(vec3 p){ float c = cos(stand.w), s = sin(stand.w); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }`;

/** Moving things, all of them in one draw. Each is { from, to, speed, phase, size,
 *  tint, turn, back }: it goes from one place to the other and starts again, or
 *  comes back the same way. `shade` is the height of a level floor for their shadows. */
const SLICE = { value: new T.Vector4(0, 0, 0, 1) };
export function traffic(geometry, list, { shade = null, bob = 0, gloss = 0, glow = "", lit = null } = {}) {
  const n = list.length;
  const g = new T.InstancedBufferGeometry();
  g.index = geometry.index;
  for (const k of ["position", "normal", "color"]) g.setAttribute(k, geometry.attributes[k]);
  const [place, go, pace, tint] = [4, 4, 3, 3].map((k) => new Float32Array(n * k));
  list.forEach(({ from, to = from, speed = 0, phase = 0, size = 1, tint: c = [1, 1, 1], turn, back = false }, i) => {
    const d = to.map((x, j) => x - from[j]);
    const L = Math.hypot(...d);
    place.set([...from, turn ?? Math.atan2(d[1], d[0])], i * 4);
    go.set([...d, phase], i * 4);
    pace.set([L ? speed / L / (back ? 2 : 1) : 0, back ? 1 : 0, size], i * 3);
    tint.set(c, i * 3);
  });
  g.setAttribute("place", new T.InstancedBufferAttribute(place, 4));
  g.setAttribute("go", new T.InstancedBufferAttribute(go, 4));
  g.setAttribute("pace", new T.InstancedBufferAttribute(pace, 3));
  g.setAttribute("tint", new T.InstancedBufferAttribute(tint, 3));
  g.instanceCount = n;
  const uShow = { value: 1 };
  const m = dress(new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }), {
    key: `traffic${bob}${gloss}${glow.length}${lit}`,
    uniforms: { uShow },
    vertexHead: MOVE_HEAD.replace("uniform float uClock, uShow;", "uniform float uClock, uShow;"),
    begin: `transformed = stand.xyz + turn_(position) * gait; ${bob ? `transformed.z += abs(sin(uClock * 5.0 + go.w * 91.0)) * ${num(bob)} * step(0.0001, pace.x);` : ""} vTint = tint;`,
    beginNormal: "step_(); objectNormal = turn_(objectNormal);",
    head: "varying vec3 vTint;",
    color: "if (min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) > 0.97) diffuseColor.rgb = vTint;",
    glow: `${gloss ? `{ vec3 rr = reflect(look, worldN); rr.z = abs(rr.z); outgoingLight = mix(outgoingLight, skyAt(rr) * 0.9, ${num(gloss)} * (0.1 + 0.9 * pow(1.0 - max(dot(-look, worldN), 0.0), 5.0))); }` : ""}${lit ? `outgoingLight += ${vec(lit)} * uNight * step(0.9, vColor.r) * step(vColor.b, 0.5);` : ""}${glow}`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const group = new T.Group();
  group.add(mesh);
  if (shade !== null) {
    // each thing pressed flat along the sunlight; nothing is darkened twice
    const s = new T.Mesh(g, shader({
      uniforms: { uShow, uSlice: SLICE },
      transparent: true, depthWrite: true, depthFunc: T.LessDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: `${MOVE_HEAD} uniform vec3 uSun; uniform vec4 uSlice; varying vec3 vWorld; varying float vKeep; void main(){ step_(); vec3 p = stand.xyz + turn_(position) * gait; float z = max(uSun.z, 0.07); p.xy -= uSun.xy / z * (p.z - stand.z); p.z = stand.z + 0.02; vWorld = p; vTint = tint; vKeep = dot(vec4(p, 1.0), uSlice); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vWorld; varying float vKeep; void main(){ if (vKeep < 0.0) discard; float far_ = length(vWorld - cameraPosition); gl_FragColor = vec4(uZenith * 0.12, 0.55 * ss(-0.01, 0.05, uSun.z) * ss(2200.0, 500.0, far_)); }`,
    }));
    s.frustumCulled = false;
    s.renderOrder = 1;
    group.add(s);
  }
  group.userData = { show: uShow, list };
  return group;
}

/** Someone. `era` is robe, hat (long coats and hats) or plain. White is their own colour. */
export function person(era = "plain") {
  const b = new Builder();
  const cloth = [1, 1, 1];
  const [skin, hair, dark] = [[0.55, 0.38, 0.28], [0.09, 0.065, 0.045], [0.075, 0.075, 0.085]];
  b.color = cloth;
  const long = era === "robe";
  b.lathe([[long ? 0.31 : 0.2, long ? 0.02 : era === "hat" ? 0.5 : 0.82], ...(long ? [[0.25, 0.55]] : []), [0.17, 1.02], [0.21, 1.33], [0.16, 1.43], [0.06, 1.48]], [0, 0, 0], 8);
  for (const e of [-1, 1]) {
    b.color = cloth;
    b.tube([[0, e * 0.2, 1.38], [0.02, e * 0.27, 1.1], [0.1, e * 0.24, 0.86]], (k) => 0.07 - 0.02 * k, 5);
    b.color = skin;
    b.lathe([[0, -0.06], [0.045, 0], [0, 0.06]], [0.11, e * 0.24, 0.82], 4);
    if (long) continue;
    b.color = dark;
    b.lathe([[0.07, 0], [0.1, 0.86]], [0, e * 0.1, 0], 5);
  }
  b.color = skin;
  b.lathe([[0.055, -0.2], [0.06, -0.1], [0.095, -0.04], [0.1, 0.03], [0.07, 0.1], [0, 0.13]], [0.02, 0, 1.6], 7);
  b.color = era === "hat" ? dark : hair;
  if (era === "hat") b.lathe([[0.2, 0], [0.12, 0.02], [0.11, 0.14], [0, 0.15]], [0, 0, 1.68], 8);
  else b.lathe([[0.1, -0.08], [0.12, 0.01], [0.09, 0.1], [0, 0.14]], [-0.02, 0, 1.63], 7);
  return b.geometry();
}

export const DRESS = {
  old: [[0.30, 0.12, 0.08], [0.16, 0.17, 0.22], [0.38, 0.30, 0.18], [0.20, 0.22, 0.12], [0.45, 0.42, 0.36], [0.12, 0.10, 0.09], [0.36, 0.18, 0.08]],
  dark: [[0.09, 0.09, 0.10], [0.14, 0.12, 0.10], [0.20, 0.18, 0.15], [0.12, 0.13, 0.17], [0.30, 0.27, 0.22], [0.22, 0.10, 0.08]],
  bright: [[0.55, 0.12, 0.09], [0.12, 0.20, 0.42], [0.62, 0.52, 0.18], [0.60, 0.58, 0.54], [0.15, 0.30, 0.20], [0.10, 0.10, 0.12], [0.55, 0.30, 0.36], [0.70, 0.38, 0.12]],
};

/** People strolling to and fro within a shape: `spot(rnd)` gives a place or null. */
export function strollers(n, spot, { seed = 1, era = "plain", tones = DRESS.dark, stride = 14, still = 0.35, z = 0, shade = z } = {}) {
  const rnd = dice(seed);
  const list = [];
  for (let i = 0; list.length < n && i < n * 20; i++) {
    const p = spot(rnd);
    if (!p) continue;
    const a = rnd(0, TAU);
    const l = rnd(0.4, 1) * stride;
    const [x, y, h = z] = p;
    const stay = rnd() < still;
    list.push({ from: [x, y, h], to: stay ? [x, y, h] : [x + l * Math.cos(a), y + l * Math.sin(a), h], turn: stay ? a : undefined, speed: stay ? 0 : rnd(0.9, 1.5), phase: rnd(), back: true, size: rnd(0.93, 1.06), tint: tones[Math.floor(rnd() * tones.length)] });
  }
  return traffic(person(era), list, { shade, bob: 0.05 });
}

/** A tree one metre high, in one of a few habits. White is leaves. */
export function tree(kind = "round", seed = 4, fine = false) {
  const b = new Builder();
  const rnd = dice(seed);
  b.color = [0.17, 0.125, 0.09];
  b.tube([[0, 0, 0], [0.01, 0, 0.5]], kind === "round" || kind === "far" ? 0.032 : 0.02, kind === "far" ? 3 : 5);
  b.color = [1, 1, 1];
  const lump = (x, y, z, r, h = r) => b.lathe((fine ? [[0, -1], [0.6, -0.76], [0.95, -0.3], [0.93, 0.28], [0.6, 0.76], [0, 1]] : [[0, -1], [0.9, -0.42], [0.86, 0.36], [0, 1]]).map(([a, u]) => [a * r * rnd(0.9, 1.1), u * h]), [x, y, z], fine ? 9 : 6);
  if (kind === "round" && fine) {
    // sprays of leaves about a few boughs, cut out in the shader; aux is [u, v, , how deep in the crown]
    b.color = [0.17, 0.125, 0.09];
    for (const [x, y, z] of [[0.16, 0.08, 0.6], [-0.15, 0.1, 0.62], [0.02, -0.17, 0.6], [0, 0.02, 0.8]]) b.tube([[0, 0, 0.36], [x, y, z]], (k) => 0.018 - 0.012 * k, 4);
    b.color = [1, 1, 1];
    const boughs = [[0, 0, 0.66, 0.29], [0.2, 0.1, 0.55, 0.2], [-0.19, 0.11, 0.57, 0.2], [0.03, -0.21, 0.55, 0.2], [-0.05, 0.12, 0.79, 0.18], [0.12, -0.1, 0.75, 0.18]];
    for (let i = 0; i < 120; i++) {
      const [x, y, z, r] = boughs[i % 6];
      const way = unit([rnd(-1, 1), rnd(-1, 1), rnd(-0.85, 1)]);
      const k = 1 - 0.45 * rnd() ** 2;
      const c = [x + way[0] * r * k, y + way[1] * r * k, z + way[2] * r * k];
      const f = unit(way.map((v) => v + rnd(-0.7, 0.7)));
      const side = unit(cross(f, Math.abs(f[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
      const up = cross(f, side);
      const s = rnd(0.075, 0.12);
      const n = unit([c[0] * 1.3 + way[0] * 0.3, c[1] * 1.3 + way[1] * 0.3, (c[2] - 0.5) + way[2] * 0.3]);
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const at = q.map(([u, v]) => c.map((o, j) => o + s * (side[j] * u + up[j] * v)));
      const aux = q.map(([u, v]) => [u, v, 3, k]);
      b.quad(...at, aux, [n, n, n, n]);
      b.quad(...[...at].reverse(), [...aux].reverse(), [n, n, n, n]);
    }
  }
  else if (kind === "round") for (const [x, y, z, r] of [[0.03, 0.02, 0.69, 0.33], [0.15, -0.1, 0.51, 0.27], [-0.17, 0.07, 0.54, 0.26]]) lump(x, y, z, r);
  else if (kind === "far") b.lathe([[0, 0.24], [0.36, 0.46], [0.33, 0.74], [0, 1]], [0, 0, 0], 5); // to be seen from the air
  else if (kind === "poplar") for (const [z, r, h] of [[0.3, 0.08, 0.2], [0.52, 0.1, 0.3], [0.74, 0.075, 0.26]]) lump(rnd(-0.01, 0.01), 0, z, r, h);
  else if (kind === "cypress") b.lathe([[0.02, 0.04], [0.09, 0.12], [0.105, 0.32], [0.065, 0.7], [0, 1]], [0, 0, 0], 8);
  else for (const [z, r, h] of [[0.36, 0.2, 0.3], [0.56, 0.155, 0.27], [0.78, 0.1, 0.22]]) b.lathe([[r, -h * 0.35], [r * 0.55, 0], [0, h]], [0, 0, z], 8); // a fir
  return b.geometry();
}

const LEAF = [[0.085, 0.125, 0.035], [0.115, 0.150, 0.045], [0.14, 0.165, 0.055], [0.075, 0.105, 0.04]];

/** Sprays are cut to leaves; plain crowns get clumps of light and dark close to. */
const LEAVES = /* glsl */ `
  if (vAux.z > 2.5) { vec2 u = vAux.xy, p = u * 3.4 + floor(vLocal.xy * 0.7) * 0.0; float seed_ = dot(floor(N * 40.0), vec3(3.1, 7.7, 1.3));
    float leaf = vnoise(p * 1.9 + seed_), gone = length(u) * 0.95 + 0.75 * leaf + 0.25 * vnoise(p * 5.0 + seed_);
    if (gone > mix(1.06, 1.25, ss(0.02, 0.3, px))) discard;
    c *= (0.5 + 0.62 * ss(0.55, 1.0, vAux.w)) * (0.72 + 0.6 * leaf) * (0.62 + 0.5 * ss(-0.7, 0.9, N.z)); }
  else { c *= 0.62 + 0.5 * ss(-0.7, 0.9, N.z); if (c.g > c.r) { float near_ = ss(0.4, 0.05, px); vec3 p = vLocal; c *= mix(1.0, 0.5 + 0.85 * ss(0.25, 0.75, (vnoise(p.xy * 2.6) + vnoise(p.yz * 2.6 + 7.0) + vnoise(p.zx * 2.6 + 3.0)) / 3.0), near_); } }`;

/** Trees at [x, y, height, z], coloured from a few greens or the given ones. */
export function trees(list, { kind = "round", tones = LEAF, seed = 9, snow = "0.0", uniforms = {}, head = "", fine = false } = {}) {
  const rnd = dice(seed);
  const leaf = stuff({ key: `leaf${kind}`, rough: 0.55, grain: 3.2, snow, uniforms, head, color: LEAVES });
  const m = flock(tree(kind, seed, fine), leaf, list.map(([x, y, h, z = 0]) => [x, y, z, rnd(0, TAU), h * rnd(0.85, 1.12), h]), () => tones[Math.floor(rnd() * tones.length)].map((c) => c * rnd(0.85, 1.15)));
  return m;
}

/** A motor car, five metres long, facing east. */
export function car({ roof = null, long = 4.6 } = {}) {
  const b = new Builder();
  b.color = [1, 1, 1];
  b.box([0, 0, 0.32], [long, 1.75, 0.55]);
  b.color = [0.05, 0.06, 0.07];
  b.box([-0.2, 0, 0.87], [long * 0.52, 1.5, 0.48]);
  b.color = roof ?? [1, 1, 1];
  b.box([-0.25, 0, 1.35], [long * 0.42, 1.44, 0.08]);
  b.color = [0.02, 0.02, 0.02];
  for (const x of [-0.3, 0.31]) b.box([x * long, 0, 0], [0.62, 1.8, 0.6]);
  b.color = [0.95, 0.85, 0.4]; // headlamps: the only pale yellow, so that they alone light up
  b.box([long / 2 + 0.01, 0, 0.55], [0.06, 1.3, 0.16]);
  return b.geometry();
}

/** A little boat with a sail or without, `long` metres, facing east. */
export function boat({ long = 12, sail = true, hull = [0.16, 0.10, 0.065], cloth = [0.70, 0.62, 0.48] } = {}) {
  const b = new Builder();
  const L = long / 2;
  const W = long * 0.14;
  b.color = hull;
  const ring = [[-L, -W * 0.6], [-L * 0.4, -W], [L * 0.4, -W * 0.95], [L, 0], [L * 0.4, W * 0.95], [-L * 0.4, W], [-L, W * 0.6]];
  b.prism(ring.map(([x, y]) => [x * 0.86, y * 0.7]), -0.2, long * 0.09, { top: 1.16, lid: true });
  if (sail) {
    const h = long * 0.95;
    b.tube([[0, 0, 0], [0, 0, h]], long * 0.008, 5);
    b.tube([[L * 0.8, 0, long * 0.08], [L * 1.45, 0, long * 0.2]], long * 0.006, 4);
    b.color = cloth;
    // full-bellied, and seen from both sides
    const belly = (u, v, side) => [(-0.78 + 0.9 * u) * L + 0.1 * L * v * (1 - u), long * 0.13 * Math.sin(Math.PI * u) * (1 - 0.55 * v) + side, long * (0.17 + 0.72 * v)];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (const side of [-0.03, 0.03]) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => belly(u / 4, v / 3, side));
      b.quad(...(side < 0 ? q : q.reverse()));
    }
    const jib = [[L * 1.4, 0, long * 0.2], [L * 0.16, -0.06 * long, long * 0.16], [L * 0.06, 0, long * 0.8]];
    b.tri(...jib);
    b.tri(...[...jib].reverse());
  }
  return b.geometry();
}

/** A horse, facing east, on ground at z; white is its coat. */
export function horse(b, [x, y, z] = [0, 0, 0], coat = [1, 1, 1]) {
  b.color = coat;
  const egg = (c, r) => {
    const [n, m] = [5, 8];
    const p = (i, j) => { const [a, t] = [-Math.PI / 2 + (Math.PI * i) / n, (TAU * j) / m]; return [Math.cos(a) * Math.cos(t), Math.cos(a) * Math.sin(t), Math.sin(a)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)];
      b.quad(...q.map((v) => [x + c[0] + v[0] * r[0], y + c[1] + v[1] * r[1], z + c[2] + v[2] * r[2]]), null, q.map((v) => unit([v[0] / r[0], v[1] / r[1], v[2] / r[2]])));
    }
  };
  egg([0, 0, 1.15], [0.78, 0.3, 0.34]);
  egg([-0.5, 0, 1.18], [0.4, 0.31, 0.38]);
  egg([1.28, 0, 1.78], [0.34, 0.11, 0.15]);
  b.tube([[x + 0.55, y, z + 1.25], [x + 0.85, y, z + 1.6], [x + 1.12, y, z + 1.88]], (k) => 0.22 - 0.1 * k, 7);
  for (const [u, v, k] of [[0.55, 0.16, 0.12], [0.5, -0.16, -0.1], [-0.6, 0.17, -0.14], [-0.66, -0.17, 0.1]]) b.tube([[x + u, y + v, z + 1.0], [x + u + k * 0.4, y + v, z + 0.52], [x + u + k, y + v, z]], (h) => 0.1 - 0.045 * h, 5);
  b.color = [0.06, 0.05, 0.045];
  b.tube([[x - 0.85, y, z + 1.3], [x - 1.05, y, z + 0.95], [x - 1.02, y, z + 0.55]], 0.06, 4);
  b.tube([[x + 0.62, y, z + 1.52], [x + 0.98, y, z + 1.94]], 0.06, 4);
}

/** A two-wheeled cart and its horse, facing east. White is the load. */
export function cart({ load = true } = {}) {
  const b = new Builder();
  horse(b, [1.9, 0, 0], [0.2, 0.125, 0.08]);
  b.color = [0.25, 0.165, 0.1];
  b.box([-1.0, 0, 0.8], [2.5, 1.35, 0.14]);
  for (const e of [-1, 1]) {
    b.box([-1.0, e * 0.66, 0.94], [2.5, 0.07, 0.42]);
    b.beam([0.2, e * 0.45, 0.88], [2.5, e * 0.4, 1.1], 0.08, 0.08);
    const rim = Array.from({ length: 12 }, (_, i) => [-1.1 + 0.66 * Math.cos((TAU * i) / 12), e * 0.82, 0.68 + 0.66 * Math.sin((TAU * i) / 12)]);
    b.tube(rim, 0.055, 4, true);
    for (let i = 0; i < 3; i++) b.beam(rim[i * 2], rim[i * 2 + 6], 0.06, 0.06);
  }
  if (load) {
    b.color = [1, 1, 1];
    b.lathe([[0.62, 0], [0.7, 0.3], [0.5, 0.7], [0, 0.85]], [-1.3, 0, 0.95], 8);
    b.lathe([[0.5, 0], [0.55, 0.25], [0.35, 0.5], [0, 0.6]], [-0.4, 0.05, 0.95], 7);
  }
  return b.geometry();
}

/** Cut a scene open: nothing is drawn on the far side of the plane. Set plane.constant to move the cut. */
export function slice(stage, scene, plane, keep = () => false) {
  stage.renderer.localClippingEnabled = true;
  scene.onBeforeRender = () => SLICE.value.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  scene.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshLambertMaterial || keep(o)) return;
    o.material.clippingPlanes = [plane];
    o.material.clipShadows = true;
  });
}

/** Words on a sprite, `tall` metres high for each line. */
export function label(lines, { ink = "#fff", tall = 10 } = {}) {
  const c = document.createElement("canvas");
  [c.width, c.height] = [660, 114 * lines.length];
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ink;
  lines.forEach((s, i) => {
    g.font = `500 ${i ? 78 : 96}px "EB Garamond", Garamond, Georgia, serif`;
    const wide = g.measureText(s).width;
    g.save();
    g.translate(330, 60 + i * 104);
    if (wide > 640) g.scale(640 / wide, 1);
    g.shadowColor = "rgba(10,14,22,.85)";
    g.shadowBlur = 20;
    g.fillText(s, 0, 0);
    g.fillText(s, 0, 0);
    g.restore();
  });
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  s.scale.set((tall * 660) / 114, tall * lines.length, 1);
  return s;
}

// --- things that go up, and come down --------------------------------------------------------

const GROW = /* glsl */ `
  { float k = clamp((uNow - born.x) / max(born.y, 1e-4), 0.0, 1.0); k = 1.0 - pow(1.0 - k, 2.0);
    if (k <= 0.0) transformed = vec3(0.0, 0.0, -9000.0);
    else if (born.w == 0.0) transformed.z = born.z + (transformed.z - born.z) * k;
    else transformed.z += born.w * (1.0 - k); }`;

const grows = (m, now) => {
  const [was, key] = [m.onBeforeCompile, m.customProgramCacheKey?.() ?? ""];
  m.onBeforeCompile = (s, r) => {
    was?.call(m, s, r);
    s.uniforms.uNow = now;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 born; uniform float uNow;").replace("#include <begin_vertex>", `#include <begin_vertex>\n${GROW}`);
  };
  m.customProgramCacheKey = () => `${key}grows`;
  return m;
};

/** The same for a `flock`: each member rises at its own [start, span, foot, fall]. */
export function sprout(mesh, now, born) {
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.setAttribute("born", new T.InstancedBufferAttribute(new Float32Array(born.flatMap(([a, b = 1, c = 0, d = 0]) => [a, b, c, d])), 4));
  mesh.material = grows(mesh.material, now);
  mesh.customDepthMaterial = grows(new T.MeshDepthMaterial(), now);
  mesh.frustumCulled = false;
  return mesh;
}

/** A building site. Each piece appears at its own time: it grows from the height
 *  `foot`, or comes down from `fall` metres above its place. One draw for the lot. */
export class Works {
  constructor() {
    this.b = new Builder();
    this.born = [];
    this.now = { value: 1e9 };
  }
  add(start, span, draw, { foot = 0, fall = 0 } = {}) {
    const n = this.b.p.length / 3;
    draw(this.b);
    for (let i = this.b.p.length / 3 - n; i > 0; i--) this.born.push(start, span, foot, fall);
    return this;
  }
  mesh(material, { cast = true } = {}) {
    const g = this.b.geometry();
    g.setAttribute("born", new T.Float32BufferAttribute(this.born, 4));
    const m = new T.Mesh(g, grows(material, this.now));
    m.customDepthMaterial = grows(new T.MeshDepthMaterial(), this.now);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
}

/** Houses with pitched roofs: [x, y, z, turn, long, wide, eaves, wall, roof]. The gables are at the ends. */
export function houses(b, list, { pitch = 0.9, chimney = [0.24, 0.12, 0.09] } = {}) {
  for (const [x, y, z, turn, long, wide, high, wall, roof] of list) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u, w, h) => [x + u * c - w * s, y + u * s + w * c, z + h];
    const [l, w] = [long / 2, wide / 2];
    const r = high + w * pitch;
    b.color = wall;
    b.quad(at(-l, -w, 0), at(l, -w, 0), at(l, -w, high), at(-l, -w, high));
    b.quad(at(l, w, 0), at(-l, w, 0), at(-l, w, high), at(l, w, high));
    for (const e of [-1, 1]) {
      const p = [at(e * l, e * -w, 0), at(e * l, e * w, 0), at(e * l, e * w, high), at(e * l, e * -w, high)];
      b.quad(...p);
      b.tri(p[3], p[2], at(e * l, 0, r));
    }
    b.color = roof;
    const [o, d] = [l + 0.3, w + 0.35];
    const low = high - 0.35 * pitch;
    const dark = Array(4).fill(BARE);
    b.quad(at(-o, -d, low), at(o, -d, low), at(o, 0, r + 0.12), at(-o, 0, r + 0.12), dark);
    b.quad(at(o, d, low), at(-o, d, low), at(-o, 0, r + 0.12), at(o, 0, r + 0.12), dark);
    if (chimney) {
      b.color = chimney;
      b.box(at(l * 0.55, w * 0.18, r - w * 0.4), [0.9, 0.7, w * 0.4 + 1.3], turn);
    }
  }
  return b;
}

/** A bay of wall with an arch through it. `at(u, v, in)` places a point: u along and v up,
 *  in metres. Behind the arch is a second wall, `deep` metres in, with a `pair` of smaller
 *  arches, or nothing but the colour `behind`. */
export function arcade(b, at, wide, tall, { half = wide * 0.32, foot = 0, crown = tall * 0.8, deep = 2, pair = true, tone, back = 4, behind = null, open = false, dark = [0.035, 0.028, 0.022], mark, edge = [0, 0.33, 0.67, 1] }) {
  const arc = (x, h, f, c, n) => {
    const spring = Math.max(c - h, f + 0.4);
    return [[x - h, f], [x + h, f], ...Array.from({ length: n + 1 }, (_, i) => [x + h * Math.cos((Math.PI * i) / n), spring + (c - spring) * Math.sin((Math.PI * i) / n)])];
  };
  const out = (o) => unit(sub(at(wide / 2, tall / 2, o), at(wide / 2, tall / 2, o + 1)));
  const n = out(0);
  const mid = wide / 2;
  const big = arc(mid, half, foot, crown, 8);
  b.color = tone;
  b.flat([...edge.map((k) => [k * wide, 0]), ...[...edge].reverse().map((k) => [k * wide, tall])], [big], ([u, v]) => at(u, v, 0), n);
  const reveal = (ring, from, to) => ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    b.quad(at(...p, from), at(...q, from), at(...q, to), at(...p, to));
  });
  reveal(big, 0, deep);
  if (open) return;
  if (behind) {
    b.color = behind;
    b.flat(big, [], ([u, v]) => at(u, v, deep), n, mark ? () => mark : undefined);
    return;
  }
  const small = pair ? [-1, 1].map((s) => arc(mid + s * half * 0.48, half * 0.34, foot + 0.5, foot + (crown - foot) * 0.68, 5)) : [];
  b.color = shade(tone, 0.92);
  b.flat(big, small, ([u, v]) => at(u, v, deep), n);
  for (const r of small) reveal(r, deep, deep + 1);
  if (pair) {
    b.color = dark;
    b.flat(big, [], ([u, v]) => at(u, v, deep + back * 0.4), n);
  }
}

/** An opening in a wall: round-headed, or square if `flat`. */
const opening = (x, h, f, c, flat, n = 8) => {
  if (flat) return [[x - h, f], [x + h, f], [x + h, c], [x - h, c]];
  const spring = Math.max(c - h, f + 0.05);
  return [[x - h, f], [x + h, f], ...Array.from({ length: n + 1 }, (_, i) => [x + h * Math.cos((Math.PI * i) / n), spring + (c - spring) * Math.sin((Math.PI * i) / n)])];
};

/** A wall from p to q, seen from its right, with openings [along, half width, sill, crown, flat]. */
export function wall(b, p, q, z0, z1, holes = [], { tone, deep = 0.45, behind = [0.05, 0.042, 0.035], open = false, mark = LAMP, lamps = 0.4, inside = false } = {}) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const e = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  const n = inside ? [-e[1], e[0]] : [e[1], -e[0]];
  const at = (u, v, d = 0) => [p[0] + e[0] * u - n[0] * d, p[1] + e[1] * u - n[1] * d, v];
  const rings = holes.map(([u, h, f, c, flat]) => opening(u, h, z0 + f, z0 + c, flat));
  b.color = tone;
  b.flat([[0, z0], [L, z0], [L, z1], [0, z1]], rings, ([u, v]) => at(u, v), [n[0], n[1], 0]);
  rings.forEach((ring, k) => {
    b.color = tone;
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length];
      const four = [at(...a), at(...c), at(...c, deep), at(...a, deep)];
      b.quad(...(inside ? four.reverse() : four));
    });
    if (open) return;
    b.color = behind;
    b.flat(ring, [], ([u, v]) => at(u, v, deep), [n[0], n[1], 0], () => ((k * 0.618 + p[0] * 0.13 + p[1] * 0.37) % 1 + 1) % 1 < lamps ? mark : BARE);
  });
}

/** Four walls about [x, y], with openings given for each side from its middle: front (south), right, back, left. */
export function mass(b, [x, y], [dx, dy], z0, z1, turn = 0, { front = [], right = [], back = [], left = [], lid = true, ...o } = {}) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (u, v) => [x + (u * dx * c - v * dy * s) / 2, y + (u * dx * s + v * dy * c) / 2];
  const ring = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
  [front, right, back, left].forEach((holes, i) => wall(b, ring[i], ring[(i + 1) % 4], z0, z1, holes.map(([u, ...r]) => [u + (i % 2 ? dy : dx) / 2, ...r]), o));
  if (lid) {
    b.color = o.tone;
    b.quad(...ring.map((p) => [...p, z1]), Array(4).fill(BARE));
  }
}

/** A column, its foot at the given place. */
export function column(b, at, h, r, { order = "corinthian", sides = 14 } = {}) {
  const cap = order === "corinthian" ? r * 2.3 : r;
  const shaft = [[r, r * 0.6], [r, h * 0.33], [r * 0.85, h - cap]];
  if (order === "doric") return b.lathe([[r, 0], ...shaft.slice(1), [r * 0.88, h - cap * 0.8], [r * 1.3, h - cap * 0.42], [r * 1.3, h]], at, sides);
  b.lathe([[r * 1.35, 0], [r * 1.4, r * 0.2], [r * 1.15, r * 0.42], [r * 1.2, r * 0.55], ...shaft, [r * 0.98, h - cap * 0.94], [r * 0.92, h - cap * 0.6], [r * 1.12, h - cap * 0.56], [r * 1.0, h - cap * 0.3], [r * 1.45, h - cap * 0.1], [r * 1.45, h]], at, sides);
}

/** Geometry turned about the vertical, baked, so that the stone keeps its courses. */
export const turned = (b, angle) => b.geometry().rotateZ(angle);

/** A pitched roof on an oblong, its ridge along the longer side (or `along` 0/1). `inset` hips
 *  the ends; 0 leaves gables, filled in `wall`. */
export function pitched(b, [x, y, z], [dx, dy], rise, turn = 0, { inset = null, over = 0.6, tone, gable = null, along = dx >= dy ? 0 : 1, thick = 0.25, trim = 0 } = {}) {
  if (along) return pitched(b, [x, y, z], [dy, dx], rise, turn + Math.PI / 2, { inset, over, tone, gable, along: 0, thick, trim });
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (u, v, h) => [x + u * c - v * s, y + u * s + v * c, z + h];
  const [a, d] = [dx / 2 + over, dy / 2 + over];
  const k = inset === 0 ? 0 : Math.min(a - 0.01, inset === null ? d : inset + over);
  const flag = Array(4).fill(BARE);
  b.color = tone;
  b.quad(at(-a, -d, 0), at(a, -d, 0), at(a - k, 0, rise), at(-a + k, 0, rise), flag);
  b.quad(at(a, d, 0), at(-a, d, 0), at(-a + k, 0, rise), at(a - k, 0, rise), flag);
  if (trim) {
    b.color = gable;
    for (const e of [-1, 1]) {
      for (const o of [-1, 1]) b.beam(at(e * (a - 0.35), o * d, 0), at(e * (a - 0.35), 0, rise), 0.9, trim, [0, 0, 1]);
      b.beam(at(e * (a - 0.35), -d, 0), at(e * (a - 0.35), d, 0), 0.9, trim, [0, 0, 1]);
    }
  }
  if (k) {
    b.tri(at(a, -d, 0), at(a, d, 0), at(a - k, 0, rise), flag);
    b.tri(at(-a, d, 0), at(-a, -d, 0), at(-a + k, 0, rise), flag);
  } else {
    b.color = gable ?? tone;
    const g = [dx / 2, dy / 2, rise * (1 - over / d)];
    b.tri(at(g[0], -g[1], 0), at(g[0], g[1], 0), at(g[0], 0, g[2]), flag);
    b.tri(at(-g[0], g[1], 0), at(-g[0], -g[1], 0), at(-g[0], 0, g[2]), flag);
  }
  // the edge of the eaves, and the soffit
  b.color = tone.map((t) => t * 0.8);
  const o = [[-a, -d], [a, -d], [a, d], [-a, d]];
  if (thick) o.forEach((p, i) => {
    const q = o[(i + 1) % 4];
    if (!k && i % 2) return;
    b.quad(at(...p, -thick), at(...q, -thick), at(...q, 0), at(...p, 0), flag);
  });
  b.quad(at(-a, d, -thick), at(a, d, -thick), at(a, -d, -thick), at(-a, -d, -thick), flag);
}

/** An oblong building of arcaded storeys under a low hipped roof. */
export function hall(b, [x, y, z], [dx, dy], storeys, turn = 0, { bay = 6, tone, roof = [0.30, 0.13, 0.075], rise = 0.16, court = null, behind = [0.05, 0.042, 0.035], mark, half, cornice = 0.7, crown } = {}) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const put = (u, w, h) => [x + u * c - w * s, y + u * s + w * c, z + h];
  const total = storeys.reduce((a, h) => a + h, 0);
  const sides = (a, d, inward) => [[-a, -d, 1, 0, 2 * a], [a, -d, 0, 1, 2 * d], [a, d, -1, 0, 2 * a], [-a, d, 0, -1, 2 * d]].forEach(([u0, w0, ex, ey, L]) => {
    const n = Math.max(1, Math.round(L / bay));
    let at0 = 0;
    for (const h of storeys) {
      for (let i = 0; i < n; i++) {
        const from = at0;
        const at = inward
          ? (u, v, deep) => put(u0 + ex * (L - (i * L) / n - u) + ey * deep, w0 + ey * (L - (i * L) / n - u) - ex * deep, from + v)
          : (u, v, deep) => put(u0 + ex * ((i * L) / n + u) - ey * deep, w0 + ey * ((i * L) / n + u) + ex * deep, from + v);
        arcade(b, at, L / n, h, { tone, half: half ?? (L / n) * 0.33, foot: from ? 0.9 : 0, crown: h * (crown ?? 0.82), deep: 1.1, behind, mark, edge: [0, 1] });
      }
      at0 += h;
      b.color = shade(tone, 1.06);
      const o = inward ? -cornice / 2 : cornice / 2;
      b.beam(put(u0 - ex * o + ey * o, w0 - ey * o - ex * o, at0 - 0.3), put(u0 + ex * (L + o) + ey * o, w0 + ey * (L + o) - ex * o, at0 - 0.3), 0.9, cornice);
    }
  });
  const [a, d] = [dx / 2, dy / 2];
  sides(a, d, false);
  b.color = roof;
  const slope = (o, i, zi) => { // one ring of roof from an outer oblong to an inner one
    const [p, q] = [o, i].map(([l, w], k) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => put(u, v, k ? zi : total)));
    for (let k = 0; k < 4; k++) b.quad(p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k], Array(4).fill(BARE));
  };
  const eave = [a + 0.9, d + 0.9];
  if (court) {
    const [ca, cd] = [court[0] / 2, court[1] / 2];
    sides(ca, cd, true);
    const mid = [(a + ca) / 2, (d + cd) / 2];
    const up = total + Math.min(a - ca, d - cd) * rise;
    slope(eave, mid, up);
    const [p, q] = [mid, [ca - 0.6, cd - 0.6]].map(([l, w], k) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => put(u, v, k ? total : up)));
    for (let k = 0; k < 4; k++) b.quad(p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k], Array(4).fill(BARE));
  } else {
    const l = Math.min(a, d) * 0.98;
    slope(eave, [a - l + 0.02, d - l + 0.02], total + l * rise * 2);
  }
  return total;
}

/** Soft white stuff: cloud, smoke, steam. Each is [x, y, z, size, strength]; with `rise`
 *  they climb that many metres, spreading, and start again. */
export function puffs(list, { color = "uCloudLit * 0.9 + uHorizon * 0.35", rise = 0, speed = 0.06, drift = [1, 0.3], flat = 1, uniforms = {}, strength = 1 } = {}) {
  const q = new T.PlaneGeometry(1, 1);
  const g = new T.InstancedBufferGeometry();
  g.index = q.index;
  g.setAttribute("position", q.attributes.position);
  g.setAttribute("puff", new T.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 4))), 4));
  g.setAttribute("dense", new T.InstancedBufferAttribute(new Float32Array(list.map((p) => p[4] ?? 1)), 1));
  g.instanceCount = list.length;
  const uShow = { value: strength };
  const uAt = { value: new T.Vector3() }; // where the whole lot has been moved to
  const m = new T.Mesh(g, shader({
    uniforms: { ...uniforms, uShow, uAt },
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: /* glsl */ `attribute vec4 puff; attribute float dense; varying vec2 vUv; varying vec3 vWorld; varying float vSeed, vFade; uniform float uClock; uniform vec3 uAt;
      void main(){ vUv = position.xy * 2.0; vSeed = fract(puff.x * 0.137 + puff.y * 0.071 + puff.z * 0.19); vec3 p = puff.xyz + uAt; float size = puff.w; vFade = dense;
        ${rise ? `float k = fract(vSeed * 7.0 + uClock * ${num(speed)}); p.z += k * ${num(rise)}; p.xy += vec2(${drift.map(num)}) * k * k * ${num(rise)}; size *= 0.25 + 1.3 * k; vFade *= smoothstep(0.0, 0.08, k) * pow(1.0 - k, 1.4);` : ""}
        vec3 to = normalize(cameraPosition - p), side = normalize(cross(vec3(0.0, 0.0, 1.0), to)), up = cross(to, side);
        vWorld = p + (side * position.x + up * position.y * ${num(flat)}) * size; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld; varying float vSeed, vFade; uniform float uShow;
      void main(){ float r = length(vUv); float n = fbm(vUv * 1.7 + vSeed * 40.0 + vec2(uClock * 0.02, -uClock * 0.012));
        float a = ss(1.0, 0.15, r + (0.55 - n) * 0.9) * vFade * uShow * ss(2.0, 14.0, length(vWorld - cameraPosition));
        if (a < 0.004) discard;
        vec3 c = (${color}) * (0.78 + 0.5 * n + 0.18 * vUv.y);
        gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), clamp(a, 0.0, 1.0)); }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.userData.show = uShow;
  m.userData.at = uAt.value;
  return m;
}

// --- the camera and the hour -------------------------------------------------------------

// --- modelling in clay -------------------------------------------------------------------------

/** Distances to simple shapes, for `clay`: a tapering limb, an egg, and a soft union. */
export const limb = (a, b, ra, rb = ra, [kx, ky, kz] = [1, 1, 1]) => {
  const d = [(b[0] - a[0]) / kx, (b[1] - a[1]) / ky, (b[2] - a[2]) / kz];
  const l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const least = Math.min(kx, ky, kz);
  return (x, y, z) => {
    const [p, q, r] = [(x - a[0]) / kx, (y - a[1]) / ky, (z - a[2]) / kz];
    const t = Math.min(Math.max((p * d[0] + q * d[1] + r * d[2]) / l, 0), 1);
    return (Math.hypot(p - d[0] * t, q - d[1] * t, r - d[2] * t) - ra - (rb - ra) * t) * least;
  };
};
export const egg = ([cx, cy, cz], [a, b, c]) => (x, y, z) => {
  const [p, q, r] = [(x - cx) / a, (y - cy) / b, (z - cz) / c];
  const k = Math.hypot(p, q, r);
  return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.max(Math.hypot(p / a, q / b, r / c), 1e-6);
};
export const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** The skin where `field(x, y, z)` is nought, added to a Builder. `tone(x, y, z)` may colour it. */
export function clay(b, field, lo, hi, step, { tone = null, aux = BARE } = {}) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / step) + 1);
  const at = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const v = new Float32Array(n[0] * n[1] * n[2]).fill(1e3);
  const S = 4; // blocks far from the skin are passed over
  for (let k = 0; k < n[2]; k += S) for (let j = 0; j < n[1]; j += S) for (let i = 0; i < n[0]; i += S) {
    const c = field(lo[0] + (i + S / 2) * step, lo[1] + (j + S / 2) * step, lo[2] + (k + S / 2) * step);
    const far = Math.abs(c) > step * S * 1.9;
    for (let r = k; r < Math.min(k + S, n[2]); r++) for (let q = j; q < Math.min(j + S, n[1]); q++) for (let p = i; p < Math.min(i + S, n[0]); p++) v[at(p, q, r)] = far ? c : field(lo[0] + p * step, lo[1] + q * step, lo[2] + r * step);
  }
  const id = new Int32Array(v.length).fill(-1);
  const e = step * 0.5;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let [x, y, z, m] = [0, 0, 0, 0];
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => v[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    for (const [p, q] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) {
      if (c[p] < 0 === c[q] < 0) continue;
      const t = c[p] / (c[p] - c[q]);
      const mix = (s) => ((p >> s) & 1) + (((q >> s) & 1) - ((p >> s) & 1)) * t;
      x += mix(0); y += mix(1); z += mix(2); m++;
    }
    if (!m) continue;
    const p = [lo[0] + (i + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step];
    const g = [field(p[0] + e, p[1], p[2]) - field(p[0] - e, p[1], p[2]), field(p[0], p[1] + e, p[2]) - field(p[0], p[1] - e, p[2]), field(p[0], p[1], p[2] + e) - field(p[0], p[1], p[2] - e)];
    const l = Math.hypot(...g) || 1;
    if (tone) b.color = tone(...p);
    id[at(i, j, k)] = b.vertex(p, g.map((s) => s / l), aux);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const here = v[at(i, j, k)] < 0;
    for (const [next, a, c, d, f] of [[at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)], [at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)], [at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)]]) {
      if (here === v[next] < 0) continue;
      const q = [id[a], id[c], id[d], id[f]];
      if (q.some((w) => w < 0)) continue;
      if (here) b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); else b.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  return b;
}

/** One or more shots. Each is a list of keys [t, eye x y z, target x y z, field of view];
 *  the picture dips to black where one gives way to the next. */
export class Reel {
  constructor(shots) {
    this.shots = shots.map((keys) => ({ from: keys[0][0], to: keys.at(-1)[0], curve: new Curve(keys.map((k) => k[0]), keys.map((k) => [...k.slice(1, 7), k[7] ?? 50])) }));
    this.end = this.shots.at(-1).to;
  }
  at(t) {
    let i = this.shots.length - 1;
    while (i && t < this.shots[i].from) i--;
    return this.shots[i].curve.at(t);
  }
  fade(t) {
    let k = 0;
    for (const s of this.shots.slice(1)) k = Math.max(k, 1 - smooth(0, 0.55, Math.abs(t - s.from)));
    return k;
  }
}

/** Put a flight together. `hours`, `haze` (metres of clear view), `exposure`, `bloom` are keys
 *  over time or plain numbers; `each` runs every frame and may add to what is returned. */
export function flight({ f, scene, sky, shots, hours = [[0, 15]], declination = 10, haze = 4000, exposure = 1.2, bloom = null, light = {}, each, water, orbit, ...rest }) {
  const path = new Reel(shots);
  const at = (v, t) => (Array.isArray(v) ? ramp(v, t) : v);
  return {
    scene, path, water, orbit,
    length: path.end,
    ...rest,
    update(t, w, camera, free) {
      const hour = at(hours, t);
      const sun = sunAt(f.latitude, at(declination, t), hour);
      air.uClock.value = w;
      air.uTurn.value = ((hour - 12) / 24) * TAU;
      const more = each?.({ t, w, camera, free, sun, hour }) ?? {};
      const moved = sky.set(sun, { density: 1 / at(haze, t), tint: at(light.tint ?? 1.35, t), fill: at(light.fill ?? 1, t), moonlight: at(light.moon ?? 1, t) });
      const s = sky.sun.color;
      const up = sun.z > -0.03 ? 1 : 0;
      water?.material.uniforms.sunlight.value.set(s.r * up, s.g * up, s.b * up);
      const night = air.uNight.value;
      return { exposure: at(exposure, t), bloom: bloom === null ? 0.32 + 0.4 * night : at(bloom, t), fade: free ? 0 : path.fade(t), ...more, shadows: moved || !!more.shadows };
    },
  };
}

/** A copy of a mesh list under one switch. */
export const group = (...items) => {
  const g = new T.Group();
  g.add(...items.filter(Boolean));
  return g;
};

export { T, air, ramp, shader, smooth, sunAt };
