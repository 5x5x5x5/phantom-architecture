// A city from its plan: walls with windows, roofs that slope in, and quays.
//
// The plans are made by scripts/cities.py, which describes their format.

import * as T from "../vendor/three.module.min.js";
import { dress } from "./air.js";
import { Builder } from "./build.js";

export function read(plan) {
  const bytes = Uint8Array.from(atob(plan.solids), (c) => c.charCodeAt(0));
  const v = new Int16Array(bytes.buffer);
  const q = 1 / plan.quarter;
  const out = [];
  for (let i = 0; i < v.length; ) {
    const [height, lean, seed, n] = [v[i] * q, v[i + 1] * q, v[i + 2] / 32768, v[i + 3]];
    i += 4;
    const rings = [];
    for (let k = 0; k < n; k++) {
      const m = v[i++];
      let [x, y] = [0, 0];
      const ring = [];
      for (let j = 0; j < m; j++, i += 2) {
        x += v[i];
        y += v[i + 1];
        ring.push([x * q, y * q]);
      }
      if (m > 2) rings.push(ring);
    }
    if (rings.length) out.push({ height, lean, seed, rings });
  }
  return out;
}

const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);

/** Each corner moved in by d, square to both its walls. */
function inset(ring, d) {
  const n = ring.length;
  const normal = (a, b) => {
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(x, y) || 1;
    return [-y / l, x / l];
  };
  return ring.map((p, i) => {
    const a = normal(ring[(i + n - 1) % n], p);
    const b = normal(p, ring[(i + 1) % n]);
    const k = Math.max(1 + a[0] * b[0] + a[1] * b[1], 0.35);
    return [p[0] + ((a[0] + b[0]) / k) * d, p[1] + ((a[1] + b[1]) / k) * d];
  });
}

/** Add one building: aux on walls is (along, up, seed, height); on roofs, height 0. */
export function raise(b, { rings, height, lean, seed }, base, pitch = 0.7) {
  const top = base + height;
  const eaves = rings.map((r, k) => {
    let u = 0;
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const s = seed + k * 0.013;
      const h = k ? -height : height; // courtyards are plainer, and darker
      b.quad([...p, base], [...q, base], [...q, top], [...p, top], [[u, 0, s, h], [u + w, 0, s, h], [u + w, height, s, h], [u, height, s, h]]);
      u += w;
    });
    return lean ? inset(r, lean) : r;
  });
  const up = top + lean * pitch;
  if (lean) {
    rings.forEach((r, k) =>
      r.forEach((p, i) => {
        const j = (i + 1) % r.length;
        const aux = [0, 0, seed, 0];
        b.quad([...p, top], [...r[j], top], [...eaves[k][j], up], [...eaves[k][i], up], [aux, aux, aux, aux]);
      }),
    );
  }
  b.flat(eaves[0], eaves.slice(1), (q) => [...q, up], [0, 0, 1], () => [0, 0, seed, 0]);
  return up;
}

/** The buildings in square tiles, so that those out of view cost nothing. */
export function city(solids, material, { base = 3, tile = 600, pitch = 0.7, extra } = {}) {
  const tiles = new Map();
  for (const s of solids) {
    const [x, y] = s.rings[0][0];
    const key = `${Math.floor(x / tile)},${Math.floor(y / tile)}`;
    if (!tiles.has(key)) tiles.set(key, new Builder());
    const b = tiles.get(key);
    const top = raise(b, s, base, pitch);
    extra?.(b, s, top);
  }
  const g = new T.Group();
  for (const b of tiles.values()) g.add(b.mesh(material));
  return g;
}

/** Land as a slab with quay walls down to the water. */
export function land(plan, material, { top = 3, foot = -2 } = {}) {
  const b = new Builder();
  for (const rings of plan.land) {
    const [outer, ...holes] = rings.map(pairs);
    b.flat(outer, holes, (q) => [...q, top], [0, 0, 1], () => [0, 0, 0, 0]);
    for (const ring of [outer, ...holes]) {
      let area = 0;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        area += p[0] * q[1] - q[0] * p[1];
      });
      const r = area > 0 === (ring === outer) ? ring : [...ring].reverse();
      let u = 0;
      r.forEach((p, i) => {
        const q = r[(i + 1) % r.length];
        const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
        b.quad([...p, foot], [...q, foot], [...q, top + 1], [...p, top + 1], [[u, foot, 0, 1], [u + w, foot, 0, 1], [u + w, top + 1, 0, 1], [u, top + 1, 0, 1]]);
        b.quad([...q, top], [...p, top], [...p, top + 1], [...q, top + 1], [[u, top, 0, 1], [u + w, top, 0, 1], [u + w, top + 1, 0, 1], [u, top + 1, 0, 1]]);
        u += w;
      });
    }
  }
  return b.mesh(material, { cast: false });
}

const HEAD = /* glsl */ `
varying vec4 vAux; varying vec3 vFlat;
uniform vec3 paint[8]; uniform vec4 facade; /* bay, storey, window width, window height */
uniform float snow, litShare; uniform vec3 lamp;
float pane, lit;
float band(float x, float half_, float w){ return clamp((half_ - abs(x)) / max(w, 1e-4) + 0.5, 0.0, 1.0); }`;

/** Plaster, glass and roofs. `paint` holds eight wall colours. */
export function walls({ paint, facade, snow = 0, litShare = 0.05, lamp = [2.4, 1.35, 0.55], roof = [0.12, 0.11, 0.1], extra = "", boxes = false, light = "", head = "", cap = "", uniforms = {} }) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  return dress(m, {
    key: "walls" + extra.length + boxes + cap.length,
    light,
    uniforms: {
      ...uniforms,
      paint: { value: paint.map((c) => new T.Vector3(...c)) },
      facade: { value: new T.Vector4(...facade) },
      snow: typeof snow === "number" ? { value: snow } : snow,
      litShare: { value: litShare },
      lamp: { value: new T.Vector3(...lamp) },
    },
    ...(boxes
      ? {
          // one unit box, drawn many times: its walls are measured from its size
          vertexHead: "attribute float seed; varying vec4 vAux; varying vec3 vFlat;",
          vertex: `vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), instanceMatrix[2].z);
            vAux = normal.z > 0.5 ? vec4(0.0, 0.0, seed, 0.0) : vec4(dot(vec2(-normal.y, normal.x), position.xy * sc.xy) + 200.0, position.z * sc.z, seed, sc.z); vFlat = normal;`,
        }
      : { vertexHead: "attribute vec4 aux; varying vec4 vAux; varying vec3 vFlat;", vertex: "vAux = aux; vFlat = normal;" }),
    head: HEAD + head,
    color: /* glsl */ `
      pane = 0.0; lit = 0.0;
      float H = abs(vAux.w);
      vec3 c;
      if (H > 0.5) {
        c = paint[int(floor(fract(vAux.z * 7.31) * 7.999))] * (0.86 + 0.28 * fract(vAux.z * 41.7));
        vec2 q = vec2(vAux.x, vAux.y) / facade.xy; q.y -= 0.12;
        vec2 w = fwidth(q); vec2 f = fract(q) - 0.5; vec2 id = floor(q);
        float edge = step(0.0, q.y) * step(vAux.y, H - 0.9);
        float seen = band(f.x, facade.z * 0.5, w.x) * band(f.y, facade.w * 0.5, w.y);
        float mean = facade.z * facade.w;
        float blur = ss(0.35, 0.9, max(w.x, w.y));
        pane = mix(seen, mean, blur) * edge;
        float r = hash1(id + floor(vAux.z * 977.0));
        float on = step(1.0 - litShare, r);
        lit = mix(seen * on * (0.5 + fract(r * 57.0)), mean * litShare, blur) * edge;
        /* surrounds, a string course, the cornice, and grime at the foot */
        float trim = band(f.x, facade.z * 0.5 + 0.09, w.x) * band(f.y, facade.w * 0.5 + 0.07, w.y) * (1.0 - seen);
        c *= 1.0 + 0.22 * trim * (1.0 - blur) + 0.3 * ss(H - 1.0, H - 0.6, vAux.y);
        c *= mix(0.62, 1.0, ss(0.0, 9.0, vAux.y)) * (vAux.w < 0.0 ? 0.72 : 1.0);
        c = mix(c, vec3(0.035, 0.042, 0.05), pane);
        ${extra}
      } else {
        float n = vnoise(vWorld.xy * 0.23) * 0.6 + vnoise(vWorld.xy * 1.1) * 0.4;
        vec3 metal = vec3(${roof.map((c) => c.toFixed(3)).join(",")}) * (0.7 + 0.6 * fract(vAux.z * 13.0));
        float cover = snow * ss(0.30, 0.44, n + 0.22 * vFlat.z - 0.08 + 0.1 * fract(vAux.z * 29.0));
        c = mix(metal, vec3(0.74, 0.77, 0.82), cover);
        ${cap}
      }
      diffuseColor.rgb = c;`,
    glow: /* glsl */ `
      if (pane > 0.01) {
        vec3 rr = reflect(look, worldN); rr.z = abs(rr.z);
        float fr = 0.06 + 0.94 * pow(1.0 - max(dot(-look, worldN), 0.0), 5.0);
        outgoingLight = mix(outgoingLight, skyAt(rr) * 0.8, pane * fr * 0.8);
      }
      outgoingLight += lamp * lit * uNight;`,
  });
}
