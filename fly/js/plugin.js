// Plug-in City: Cook's frame of tubes at 45 degrees, filled by cranes and changed by the calendar.
//
// The frame, the funnel towers, the masts of drums and the stepped housing are the catalog's
// model. Everything plugged into them carries the life that Cook's table of 1964 gives it.

import { Air, air } from "./air.js";
import { Builder, TAU, cross, dice, unit } from "./build.js";
import { BARE, DRESS, LAMP, T, beacon, car, flight, flock, ground, group, hills, houses, person, ramp, shade, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { plainer } from "./herd.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Mostly scaffolding", text: "Between 1962 and 1964 Peter Cook drew a city that was mostly frame. Steel tubes nine feet thick run at 45 degrees in both directions and meet every 144 feet, which is {joint} m." },
  { t: 12, title: "What the tubes carry", text: "The tubes are hollow. Of every four, one holds a fast lift, one a slow lift, one is for escape, and one takes goods and services. We have cut these open." },
  { t: 24, title: "Homes by the thousand", text: "Homes are capsules hooked to the outside of funnel-shaped towers. The first difficulty is money: the frame has to be paid for before a single capsule can be sold." },
  { t: 36, title: "Plugged in", text: "The cranes are permanent, because the city is never finished. When a part wears out or goes out of fashion, a crane lifts it off and puts a new one in." },
  { t: 48, title: "Up the slope", text: "Other homes are stacked up the slope of the frame. Shops, offices, car parks and a plaza hang inside it." },
  { t: 60, title: "Expiry dates", text: "Cook’s most original drawing may be a table. It gives the sales space in a shop six months, a kitchen three years, a bedroom five to eight, the place of a house fifteen, and the frame forty. Here a year takes a second." },
  { t: 77, title: "Nearest the crane", text: "The city is arranged to suit. What changes soonest is nearest the crane, so we have put the shops along the top. Cook has them lower down." },
  { t: 88, title: "It was tried", text: "Kisho Kurokawa’s Nakagin tower in Tokyo, finished in 1972, had 140 rooms bolted to two cores, each to be exchanged after 25 years. None ever was, and it came down in 2022." },
  { t: 99, title: "The other crane", text: "The drawings show the new capsule arriving. A city that replaces every kitchen in three years needs another crane, somewhere at the back, with a queue of lorries under it." },
  { t: 110, title: "Towards Paris", text: "No site was fixed. One version crosses the Channel towards Paris." },
];

const CREAM = [0.62, 0.60, 0.53];
const STEEL = [0.46, 0.47, 0.46];
const RIG = [0.66, 0.43, 0.05];
const COAST = 2500;
const SEA = -44;

/** A lattice strut of square section. */
function truss(b, p, q, wide, deep, n, thick) {
  const d = q.map((v, i) => v - p[i]);
  const e = unit(d);
  const u = unit(cross(e, Math.abs(e[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const v = cross(e, u);
  const at = (k, s, r) => p.map((c, i) => c + d[i] * k + u[i] * s * wide * 0.5 + v[i] * r * deep * 0.5);
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [s, r] of C) b.beam(at(0, s, r), at(1, s, r), thick * 1.5, thick * 1.5, undefined, false);
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const [a, c] = i % 2 ? [C[j], C[(j + 1) % 4]] : [C[(j + 1) % 4], C[j]]; b.beam(at(i / n, ...a), at((i + 1) / n, ...c), thick, thick, undefined, false); }
}

// --- things that are plugged in --------------------------------------------------------------------------------
// Each carries a seed, a phase, the life of its shell and the life of its place, all in years.

const uYear = { value: 0 };
const uNow = { value: 1e9 };
const uBusy = { value: 0.1 }; // the share of moves that are let through
const PLUG_HEAD = /* glsl */ `
attribute vec4 life; attribute vec2 born; uniform float uYear, uNow, uBusy;
float die(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 fashion(float n){ float h = die(n), k = 0.86 + 0.2 * die(n + 3.7);
  return k * (h < 0.30 ? vec3(0.66, 0.64, 0.57) : h < 0.42 ? vec3(0.50, 0.53, 0.54) : h < 0.56 ? vec3(0.70, 0.25, 0.05) : h < 0.69 ? vec3(0.72, 0.50, 0.07) : h < 0.79 ? vec3(0.17, 0.35, 0.20) : h < 0.90 ? vec3(0.27, 0.44, 0.55) : vec3(0.55, 0.09, 0.06)); }`;
const moves = ([x, y, z], reach) => /* glsl */ `
  { vec3 way = vec3(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}); float sw = min(0.4, life.w * 0.16), go = step(die(life.x * 53.0), uBusy), g1 = (uYear + life.y) / life.w, f1 = fract(g1) * life.w;
    float off = max(1.0 - smoothstep(0.0, sw, f1), smoothstep(life.w - sw, life.w, f1)) * go;
    float g3 = (uYear + life.x * 3.0) / 3.0, f3 = fract(g3) * 3.0;
    if (aux.w > 0.5 && aux.w < 1.5) transformed += way * 2.6 * max(1.0 - smoothstep(0.0, 0.3, f3), smoothstep(2.7, 3.0, f3)) * go;
    transformed += way * ${reach.toFixed(1)} * off;
    float k = clamp((uNow - born.x) / max(born.y, 1e-3), 0.0, 1.0), l = 1.0 - k * k * (3.0 - 2.0 * k);
    if (k <= 0.0) transformed = vec3(0.0, 0.0, -9000.0); else { transformed.z += 90.0 * l * l; transformed += way * 24.0 * l; }
    HUE }`;
const HUE = /* glsl */ `float g2 = (uYear + life.y * 1.7) / life.z, who = life.x * 97.0; vec3 now_ = mix(fashion(who + floor(g2) - 1.0), fashion(who + floor(g2)), smoothstep(0.0, 0.12, fract(g2)));
    if (aux.w > 0.5 && aux.w < 1.5) now_ = fashion(who * 1.3 + floor(g3) * 5.1);
    vSeed = life.x; if (min(color.r, min(color.g, color.b)) > 0.97) vColor.rgb *= now_;`;

/** Members are { at, turn, life: [seed, phase, shell, place], born: [start, span] }; they come out along `way`. */
function plugs(geometry, paint, list, { way = [0, -1, 0], reach = 9 } = {}) {
  const m = flock(geometry.clone(), paint, list.map(({ at, turn = 0 }) => [...at, turn]));
  m.geometry.setAttribute("life", new T.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q.life)), 4));
  m.geometry.setAttribute("born", new T.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q.born ?? [-10, 1])), 2));
  const fit = (mat, hue) => {
    const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey?.() ?? ""];
    mat.onBeforeCompile = (s, r) => {
      was?.call(mat, s, r);
      Object.assign(s.uniforms, { uYear, uNow, uBusy });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${hue ? "varying float vSeed;" : "attribute vec4 aux;"}\n${PLUG_HEAD}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${moves(way, reach).replace("HUE", hue ? HUE : "")}`);
    };
    mat.customProgramCacheKey = () => `${key}plug${way}${reach}${hue}`;
    return mat;
  };
  fit(paint, true);
  m.customDepthMaterial = fit(new T.MeshDepthMaterial(), false);
  m.frustumCulled = false;
  m.userData.stirs = 130; // they come down from 90 m up, or in from 24 m out
  return m;
}
/** What a plugged-in thing is made of: glass where aux.z is 5, a third of it lit after dark. */
const shell = (key, o = {}) => stuff({
  key, rough: 0.06, gloss: 0.05, head: "varying float vSeed;",
  color: "if (vAux.z > 4.5 && vAux.z < 5.5) pane = 0.75;",
  glow: "if (vAux.z > 4.5 && vAux.z < 5.5) outgoingLight += vec3(2.3, 1.45, 0.7) * step(0.36, fract(vSeed * 37.0)) * (0.4 + fract(vSeed * 91.0)) * uNight; if (vAux.z > 5.5 && vAux.z < 6.5) outgoingLight += diffuseColor.rgb * (0.55 * uCloudLit + 1.1 * uNight);",
  ...o,
});
/** Say what the last few vertices are: glass, a lamp, a kitchen. */
const mark = (b, from, z, w = 0) => { for (let i = from; i < b.a.length; i += 4) { b.a[i + 2] = z; b.a[i + 3] = w; } };

const CW = 5.2, CD = 7.4, CH = 4.1; // a capsule, looking out along -y
const outline = (w, h, c) => [[-w / 2 + c, 0], [w / 2 - c, 0], [w / 2, c], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c], [-w / 2, c]];

function capsule(back = false) {
  const b = new Builder();
  const [ring, face] = [outline(CW, CH, 0.75), outline(CW - 0.7, CH - 0.7, 0.6).map(([x, z]) => [x, z + 0.35])];
  const [y0, y1, y2] = [CD / 2, -CD / 2 + 0.4, -CD / 2];
  b.color = [1, 1, 1];
  for (let i = 0; i < 8; i++) {
    const [p, q, r, s] = [ring[i], ring[(i + 1) % 8], face[i], face[(i + 1) % 8]];
    b.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
    b.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [s[0], y2, s[1]], [r[0], y2, r[1]]);
  }
  b.flat(face, [], ([x, z]) => [x, y2, z], [0, -1, 0]);
  if (back) b.flat(ring, [], ([x, z]) => [x, y0, z], [0, 1, 0]);
  mark(b, 0, -1);
  let n = b.a.length;
  b.color = [0.035, 0.042, 0.05];
  b.flat(outline(2.7, 1.75, 0.4).map(([x, z]) => [x - 0.62, z + 1.35]), [], ([x, z]) => [x, y2 - 0.04, z], [0, -1, 0]);
  mark(b, n, 5);
  n = b.a.length;
  b.color = [1, 1, 1]; // the kitchen, which goes first
  b.box([1.42, y2 - 0.25, 0.75], [1.25, 0.9, 2.5]);
  mark(b, n, -1, 1);
  return b.geometry();
}

/** The same across the street: a box, its window and its kitchen. */
function plainCapsule() {
  const b = new Builder();
  const y = -CD / 2;
  b.color = [1, 1, 1];
  b.box([0, 0, 0.1], [CW - 0.3, CD, CH - 0.2]);
  mark(b, 0, -1);
  let n = b.a.length;
  b.color = [0.035, 0.042, 0.05];
  b.quad([-1.97, y - 0.04, 1.35], [0.73, y - 0.04, 1.35], [0.73, y - 0.04, 3.1], [-1.97, y - 0.04, 3.1]);
  mark(b, n, 5);
  n = b.a.length;
  b.color = [1, 1, 1];
  const [x0, x1, y1] = [0.8, 2.04, y - 0.7];
  b.quad([x0, y1, 0.75], [x1, y1, 0.75], [x1, y1, 3.25], [x0, y1, 3.25]);
  b.quad([x0, y, 0.75], [x0, y1, 0.75], [x0, y1, 3.25], [x0, y, 3.25]);
  b.quad([x1, y1, 0.75], [x1, y, 0.75], [x1, y, 3.25], [x1, y1, 3.25]);
  mark(b, n, -1, 1);
  return b.geometry();
}

/** The same with somebody at home. */
function home(kind = 0) {
  const b = new Builder();
  const ring = outline(CW, CH, 0.75);
  const [y0, y2] = [CD / 2, -CD / 2];
  const P = (y, k = 0) => ring.map(([x, z]) => [x * (1 - k), y, CH / 2 + (z - CH / 2) * (1 - k)]);
  const [a, c, d] = [P(y0), P(y2 + 0.4), P(y2, 0.07)];
  b.color = [1, 1, 1];
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; b.quad(a[i], a[j], c[j], c[i]); b.quad(c[i], c[j], d[j], d[i]); }
  const hole = outline(3.4, 2.25, 0.5).map(([x, z]) => [x - 0.62, z + 1.05]);
  b.flat(d.map(([x, , z]) => [x, z]), [[...hole].reverse()], ([x, z]) => [x, y2, z], [0, -1, 0]);
  b.color = [0.10, 0.10, 0.10];
  hole.forEach((p, i) => { const q = hole[(i + 1) % 8]; b.quad([p[0], y2 - 0.05, p[1]], [p[0], y2 + 0.3, p[1]], [q[0], y2 + 0.3, q[1]], [q[0], y2 - 0.05, q[1]]); const o = (v, k) => [-0.62 + (v[0] + 0.62) * k, 2.175 + (v[1] - 2.175) * k]; const [p2, q2] = [o(p, 1.06), o(q, 1.06)]; b.quad([p[0], y2 - 0.05, p[1]], [q[0], y2 - 0.05, q[1]], [q2[0], y2 - 0.05, q2[1]], [p2[0], y2 - 0.05, p2[1]]); });
  mark(b, 0, -1);
  let n = b.a.length;
  const [w, h, z0, z1] = [CW / 2 - 0.15, CD / 2 - 0.2, 0.35, CH - 0.2]; // the room
  const say = (tone, ...q) => { b.color = tone; b.quad(...q); };
  say([0.42, 0.20, 0.10], [-w, -h, z0], [w, -h, z0], [w, h, z0], [-w, h, z0]);
  say([0.66, 0.65, 0.60], [-w, -h, z1], [-w, h, z1], [w, h, z1], [w, -h, z1]);
  say([[0.62, 0.36, 0.10], [0.16, 0.34, 0.38], [0.56, 0.52, 0.40]][kind], [-w, h, z0], [w, h, z0], [w, h, z1], [-w, h, z1]);
  say([0.60, 0.59, 0.53], [-w, -h, z0], [-w, h, z0], [-w, h, z1], [-w, -h, z1]);
  say([0.60, 0.59, 0.53], [w, h, z0], [w, -h, z0], [w, -h, z1], [w, h, z1]);
  const box = (tone, at, size) => { b.color = tone; b.box(at, size); };
  box([0.70, 0.69, 0.64], [w - 0.45, 0.6, z0], [0.8, 4.6, 0.9]); box([0.13, 0.13, 0.14], [w - 0.45, 0.6, z0 + 0.9], [0.84, 4.6, 0.06]); box([0.15, 0.35, 0.42], [w - 0.3, 0.6, z0 + 1.6], [0.5, 4.6, 0.8]); // kitchen
  box([[0.62, 0.08, 0.05], [0.66, 0.42, 0.06], [0.12, 0.30, 0.18]][kind], [-w + 0.75, 1.5, z0], [1.4, 2.6, 0.45]); box([0.70, 0.68, 0.62], [-w + 0.75, 1.5, z0 + 0.45], [1.3, 2.5, 0.18]); // bed
  box([0.68, 0.45, 0.06], [-0.6, -1.7, z0 + 0.62], [1.4, 1, 0.08]); box([0.3, 0.3, 0.3], [-0.6, -1.7, z0], [0.14, 0.14, 0.62]);
  for (const e of [-1, 1]) { box([0.66, 0.64, 0.58], [-0.6 + e * 1.15, -1.7, z0 + 0.35], [0.5, 0.55, 0.1]); box([0.66, 0.64, 0.58], [-0.6 + e * 1.38, -1.7, z0 + 0.4], [0.08, 0.55, 0.5]); }
  box([0.09, 0.09, 0.10], [-1.2, h - 0.35, z0 + 0.8], [1.2, 0.5, 0.9]); box([0.42, 0.62, 0.70], [-1.2, h - 0.62, z0 + 0.9], [1, 0.05, 0.7]);
  box([0.2, 0.42, 0.16], [-w + 0.4, -h + 0.5, z0 + 0.4], [0.5, 0.5, 0.8]); box([0.5, 0.25, 0.15], [-w + 0.4, -h + 0.5, z0], [0.4, 0.4, 0.4]);
  const folk = person();
  for (const [x, y, t, tone] of [[[0.55, 0.5, -1.9, [0.60, 0.10, 0.06]], [-1.75, -1.75, 0.2, [0.12, 0.26, 0.42]]], [[0.2, 1.7, 1.2, [0.62, 0.60, 0.55]]], [[0.6, -1.75, 3.1, [0.10, 0.12, 0.10]], [-0.3, 0.6, -1.4, [0.66, 0.42, 0.08]], [0.7, 1.9, 0.1, [0.30, 0.12, 0.30]]]][kind]) {
    const k = b.p.length / 3;
    const g = ["position", "normal", "color"].map((q) => folk.attributes[q].array);
    const [co, si] = [Math.cos(t), Math.sin(t)];
    for (let i = 0; i < g[0].length; i += 3) {
      b.p.push(x + g[0][i] * co - g[0][i + 1] * si, y + g[0][i] * si + g[0][i + 1] * co, z0 + g[0][i + 2] * 0.98);
      b.n.push(g[1][i] * co - g[1][i + 1] * si, g[1][i] * si + g[1][i + 1] * co, g[1][i + 2]);
      b.c.push(...(g[2][i] > 0.97 && g[2][i + 2] > 0.97 ? tone : [g[2][i], g[2][i + 1], g[2][i + 2]]));
      b.a.push(...BARE);
    }
    for (const i of folk.index.array) b.i.push(i + k);
  }
  mark(b, n, 6);
  n = b.a.length;
  b.color = [0.9, 0.8, 0.6]; b.box([-0.6, -1.4, z1 - 0.12], [0.8, 0.8, 0.1]); mark(b, n, 6);
  n = b.a.length;
  b.color = [1, 1, 1]; b.box([1.75, y2 - 0.2, 0.75], [0.8, 0.8, 2.5]); mark(b, n, -1, 1);
  return b.geometry();
}

/** A tower crane that turns about its own middle: the jib runs along +x from `out`. */
function crane(b, { out = 0, high = 16, jib = 70, tail = jib * 0.35, thick = 0.24 }) {
  b.color = RIG;
  truss(b, [out, 0, 0], [out, 0, high + jib * 0.16], 3.4, 3.4, Math.round(high / 3) + 3, thick);
  truss(b, [out, 0, high + 1.4], [out + jib, 0, high + 1.4], 2.4, 2.6, Math.round(jib / 3), thick * 0.8);
  truss(b, [out - tail, 0, high + 1.4], [out, 0, high + 1.4], 2.4, 2, Math.round(tail / 3), thick * 0.8);
  const top = [out, 0, high + jib * 0.16];
  for (const k of [0.45, 0.92]) b.beam(top, [out + jib * k, 0, high + 2.7], 0.22, 0.22);
  b.beam(top, [out - tail, 0, high + 2.7], 0.25, 0.25);
  b.color = [0.33, 0.33, 0.32]; b.box([out - tail + 3, 0, high - 3], [5, 3.4, 4.6]);
  b.color = CREAM; b.box([out + 3.2, 2.6, high - 2.6], [3, 2.4, 2.8]);
  b.color = [0.05, 0.06, 0.07]; b.box([out + 3.4, 2.6, high - 1.8], [2.9, 2.5, 1.5]);
  b.color = RIG;
}

export async function make({ facts, stage }) {
  const f = facts["plug-in-city"];
  const { joint: G, tube: BORE, height: H } = f.size;
  stage.camera.far = 40000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.21, 0.22, 0.15], shadow: 520, map: 3072 });
  const rnd = dice(1964);
  const life = (place = 15, k = 5 + 3 * rnd()) => [rnd(), rnd() * place, k, place];
  const here = new T.Group(); // everything but Tokyo
  scene.add(here);
  const [A, B] = [[5 * G, 3.4 * G], [-1.6 * G, 3.9 * G]]; // the two funnels
  const DECK = 152;

  // --- the frame -------------------------------------------------------------------------------------------------------

  // what already stands between the two planes, so that no tube goes through it
  const STAIRS = [[-3, 1, 9], [2.4, 1, 8], [0.6, -1, 5]].flatMap(([x, s, n]) => Array.from({ length: n }, (_, q) => ({ x: x * G + s * q * 15, z: 14 + q * 15, s, q, n })));
  const OFFICES = [[-232, 62], [-190, 86], [-232, 112], [-148, 112], [-100, 92], [225, 20], [225, 46], [225, 74], [130, 84], [130, 110]];
  const PLAZA = [1.3 * G, -G / 2, 100];
  const full = (x, z) => z > 128 || STAIRS.some((s) => Math.abs(x - s.x) < 17 && z > s.z - 22 && z < s.z + 32) || OFFICES.some((o) => Math.abs(x - o[0]) < 21 && z > o[1] - 24 && z < o[1] + 36) || (Math.abs(x - PLAZA[0]) < 46 && z > 76) || (x > -245 && x < -155 && z < 64) || Math.abs(Math.abs(x) - 6.5 * G) < 30;
  const pipes = []; // [from, to, radius, when it starts up]
  for (const y of [-G, 0]) {
    for (let i = -8; i <= 8; i++) for (const d of [-1, 1]) {
      const z = Math.min(4, d < 0 ? i + 8 : 8 - i);
      if (z) pipes.push([[i * G, y, 0], [(i + d * z) * G, y, z * G], BORE / 2, 0.4 + 0.28 * Math.abs(i) + (y ? 0 : 1), y]);
    }
    for (const k of [1, 3]) pipes.push([[-8 * G, y, k * G], [8 * G, y, k * G], 0.55, 4 + k, y]);
  }
  for (let i = -8; i <= 8; i++) for (let k = 0; k <= 3; k++) if ((i + k) % 2 === 0) for (const d of [1, -1]) if (k + d >= 0 && !full(i * G, (k + d / 2) * G)) pipes.push([[i * G, -G, k * G], [i * G, 0, (k + d) * G], BORE / 2, 5 + k * 0.8, 1]);
  // the four that are cut open pass by the camera at the second stop: two rising to the right, two to the left
  const CUT = [[-1, 1], [0, 1], [3, -1], [4, -1]];
  const cutAway = ([p, q, , , y]) => y === -G && CUT.some(([i, d]) => p[2] === 0 && Math.abs(p[0] - i * G) < 0.1 && Math.sign(q[0] - p[0]) === d);
  const whole = pipes.filter((p) => !cutAway(p));
  const unitPipe = new Builder();
  unitPipe.color = [1, 1, 1];
  unitPipe.tube([[0, 0, 0], [0, 0, 1]], 1, 14);
  const pipeGeometry = unitPipe.geometry();
  for (let i = 0; i < pipeGeometry.attributes.aux.count; i++) pipeGeometry.attributes.aux.setXYZW(i, (i % 15) / 14, 0, 0, 0);
  const frame = new T.InstancedMesh(pipeGeometry, stuff({
    key: "pipe", rough: 0.1, gloss: 0.10,
    color: `{ float s = abs(N.z) > 0.72 && abs(N.y) < 0.02 && false ? vLocal.x : vLocal.z * 1.41421; float ring = line(s, ${(G / Math.SQRT2 / 8).toFixed(3)}, 0.13, px); c *= 1.0 - 0.35 * ring;
      float slot = edge(0.055 - abs(fract(vAux.x * 2.0) - 0.5) * 0.5, px / ${(TAU * BORE / 2).toFixed(2)}) * (1.0 - ring); if (abs(vLocal.x) > -1.0 && vAux.x >= 0.0) { pane = slot * 0.8; c = mix(c, vec3(0.05, 0.055, 0.06), slot); lit = slot * 0.8; } }`,
  }), whole.length);
  const tone = new T.Color();
  whole.forEach(([, , r], i) => frame.setColorAt(i, tone.setRGB(...(r < 1 ? shade(STEEL, 0.75) : shade(CREAM, 0.94 + 0.1 * rnd())))));
  frame.castShadow = frame.receiveShadow = true;
  frame.frustumCulled = false;
  const o = new T.Object3D();
  const [ZED, dir] = [new T.Vector3(0, 0, 1), new T.Vector3()];
  let stood = -1;
  const raiseFrame = (t) => { // each tube slides up from its foot
    const s = Math.min(t, 12);
    if (s === stood) return;
    stood = s;
    whole.forEach(([p, q, r, at], i) => {
      dir.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const l = dir.length();
      const k = smooth(at, at + 4.6, s);
      o.position.set(...p);
      o.quaternion.setFromUnitVectors(ZED, dir.multiplyScalar(1 / l));
      o.scale.set(k ? r : 1e-4, k ? r : 1e-4, Math.max(l * k, 1e-3));
      o.updateMatrix();
      frame.setMatrixAt(i, o.matrix);
    });
    frame.instanceMatrix.needsUpdate = true;
  };
  o.quaternion.identity();
  const ball = (from, to) => { const b = new Builder(); b.color = [1, 1, 1]; b.lathe(Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * i) / 8 - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; }), [0, 0, 0], 16, { from, to }); return b; };
  const joints = [];
  for (const y of [-G, 0]) for (let k = 0.5; k <= 4; k += 0.5) for (let i = -8 + (k % 1); i <= 8; i++) if (Math.abs(i) + 0 <= 8 && !(y === -G && k === 2 && (i === 1 || i === 2))) joints.push([i * G, y, k * G, 0, (i + k) % 2 === 0 ? 3.6 : 2.2]);
  const knots = flock(ball(0, TAU).geometry(), stuff({ key: "knot", rough: 0.1, gloss: 0.08, color: "{ float band = edge(0.14 - abs(N.z), 0.02 + px * 0.2); c = mix(c, vec3(0.05), band); lit = band; }" }), joints, () => [0.62, 0.30, 0.07]);
  // the open ones
  const open = new Builder();
  const R = BORE / 2;
  for (const [i, d] of CUT) {
    const e = [d / Math.SQRT2, 0, 1 / Math.SQRT2];
    const v = cross(e, [0, -1, 0]);
    const at = (s, a, r) => [i * G + e[0] * s + v[0] * r * Math.sin(a), -G - r * Math.cos(a), e[2] * s + v[2] * r * Math.sin(a)];
    const N = 18;
    const L = 4 * G * Math.SQRT2;
    const [a0, a1] = [1.15, TAU - 1.15];
    for (let j = 0; j < N; j++) {
      const [p, q] = [a0 + ((a1 - a0) * j) / N, a0 + ((a1 - a0) * (j + 1)) / N];
      for (let k = 0; k < 8; k++) {
        const [s0, s1] = [(L * k) / 8, (L * (k + 1)) / 8];
        open.color = CREAM; open.quad(at(s0, q, R), at(s0, p, R), at(s1, p, R), at(s1, q, R));
        open.color = [0.40, 0.40, 0.37]; open.quad(at(s0, p, R - 0.14), at(s0, q, R - 0.14), at(s1, q, R - 0.14), at(s1, p, R - 0.14));
      }
    }
    open.color = [0.62, 0.30, 0.07];
    for (const a of [a0, a1]) { const g = [at(0, a, R), at(0, a, R - 0.14), at(L, a, R - 0.14), at(L, a, R)]; open.quad(...g); open.quad(...g.reverse()); }
    open.color = shade(CREAM, 0.7);
    const step = G / Math.SQRT2 / 8;
    for (let s = step; s < L; s += step) if (s > L * 0.24 && s < L * 0.78) open.tube(Array.from({ length: 24 }, (_, j) => at(s, (TAU * j) / 24, R + 0.02)), 0.075, 5, true);
    // lamps along the back
    for (let s = step * 0.5; s < L; s += step) { const m = open.a.length; open.color = [0.8, 0.75, 0.6]; const [p, q] = [at(s - 0.5, Math.PI + 0.5, R - 0.2), at(s + 0.5, Math.PI + 0.5, R - 0.2)]; open.beam(p, q, 0.14, 0.14); mark(open, m, 6); }
  }
  for (const i of [1, 2]) { const h = ball(-Math.PI / 2 + 1.05, 1.5 * Math.PI - 1.05); const g = h.geometry(); const p = g.attributes.position; const m = open.p.length / 3; for (let j = 0; j < p.count; j++) { open.p.push(i * G + p.getX(j) * 2.2, -G + p.getY(j) * 2.2, 2 * G + p.getZ(j) * 2.2); open.n.push(g.attributes.normal.getX(j), g.attributes.normal.getY(j), g.attributes.normal.getZ(j)); open.c.push(0.62, 0.30, 0.07); open.a.push(...BARE); } for (const j of g.index.array) open.i.push(j + m); }
  const [LO, HI] = [G * 0.9, G * 3.1]; // what is inside is only built where it is seen
  const along = (i, d, z, y = -G) => [i * G + d * z, y, z];
  open.color = [0.62, 0.33, 0.08]; // treads and a chute, for getting out
  for (let z = LO; z < HI; z += 0.21) { const p = along(3, -1, z, -G - 0.1); open.color = Math.round(z / 0.21) % 2 ? [0.50, 0.27, 0.07] : [0.60, 0.34, 0.10]; open.box([p[0], p[1], p[2] - 0.75], [0.42, 1.5, 0.08]); }
  open.color = [0.7, 0.7, 0.66];
  for (const s of [-0.7, 0.7]) open.beam(along(3, -1, LO, -G - 0.1 + s).map((v, k) => v + (k === 2 ? 0.25 : 0)), along(3, -1, HI, -G - 0.1 + s).map((v, k) => v + (k === 2 ? 0.25 : 0)), 0.06, 0.06);
  open.color = [0.2, 0.2, 0.2]; // rails and a belt
  for (const [i, d] of [[-1, 1], [0, 1]]) for (const s of [-0.5, 0.5]) open.beam(along(i, d, LO, -G + s).map((v, k) => v + (k === 2 ? -1.5 : 0)), along(i, d, HI, -G + s).map((v, k) => v + (k === 2 ? -1.5 : 0)), 0.12, 0.12);
  open.color = [0.11, 0.11, 0.12]; open.beam(along(4, -1, LO).map((v, k) => v + (k === 2 ? -1.1 : 0)), along(4, -1, HI).map((v, k) => v + (k === 2 ? -1.1 : 0)), 1.3, 0.1, [0, 1, 0]);
  const cutMesh = open.mesh(stuff({ key: "cut", rough: 0.08, side: T.DoubleSide, glow: "if (vAux.z > 5.5) outgoingLight += vec3(1.1, 0.95, 0.65); else outgoingLight += diffuseColor.rgb * uCloudLit * 0.10;" }));
  const cabin = (paint, n) => { // floors stay level in a sloping tube
    const b = new Builder();
    for (let j = 0; j < n; j++) {
      const [x, z] = [j * 2.05, j * 2.05 - 1];
      b.color = paint; b.box([x, 0.55, z], [1.46, 0.12, 2]); b.box([x, -0.05, z - 0.1], [1.5, 1.3, 0.12]); b.box([x, -0.05, z + 1.92], [1.5, 1.3, 0.1]);
      for (const s of [-1, 1]) b.box([x + s * 0.7, 0.1, z], [0.08, 0.95, 2]);
      b.color = [0.9, 0.85, 0.7]; b.box([x, 0, z + 1.86], [0.6, 0.4, 0.05]);
    }
    return b.geometry();
  };
  const run = (i, d, z0, z1, extra) => ({ from: along(i, d, z0), to: along(i, d, z1), turn: 0, ...extra });
  const fast = traffic(cabin([0.70, 0.46, 0.04], 3), Array.from({ length: 4 }, (_, j) => run(-1, 1, LO, HI, { speed: 11, phase: j / 4 })), { shade: null, glow: "outgoingLight += diffuseColor.rgb * uCloudLit * 0.15;" });
  const slow = traffic(cabin([0.30, 0.45, 0.52], 1), Array.from({ length: 22 }, (_, j) => run(0, 1, LO, HI, { speed: 1.1, phase: j / 22 })), { shade: null, glow: "outgoingLight += diffuseColor.rgb * uCloudLit * 0.15;" });
  const cloth = () => [...DRESS.bright, ...DRESS.dark][Math.floor(rnd() * (DRESS.bright.length + DRESS.dark.length))];
  const lift = (p, x, z) => [p[0] + x, p[1], p[2] + z];
  const inside = [];
  for (let j = 0; j < 22; j++) if (rnd() < 0.8) inside.push(run(0, 1, LO, HI, { speed: 1.1, phase: j / 22, turn: rnd(-2.4, -0.8), tint: cloth(), size: 0.97 }));
  for (let j = 0; j < 12; j++) { const n = Math.floor(j / 4); const r = run(-1, 1, LO, HI, { speed: 11, phase: (j % 4) / 4, turn: rnd(-2.4, -0.8), tint: cloth(), size: 0.97 }); inside.push({ ...r, from: lift(r.from, n * 2.05, n * 2.05), to: lift(r.to, n * 2.05, n * 2.05) }); }
  for (const p of inside) [p.from, p.to] = [lift(p.from, 0, -0.98), lift(p.to, 0, -0.98)];
  for (let j = 0; j < 26; j++) { const up = j % 2; const [p, q] = [along(3, -1, LO, -G - 0.1 + (up ? 0.35 : -0.4)), along(3, -1, HI, -G - 0.1 + (up ? 0.35 : -0.4))].map((v) => lift(v, 0, -0.66)); inside.push({ from: up ? p : q, to: up ? q : p, speed: 0.75, phase: (j + rnd() * 0.6) / 26, tint: cloth(), size: 0.97 }); }
  const users = traffic(person(), inside, { shade: null });
  const crate = new Builder();
  crate.color = [1, 1, 1]; crate.box([0, 0, -0.55], [0.95, 0.95, 0.85]);
  crate.color = [0.2, 0.16, 0.1]; crate.box([0, 0, -0.68], [1.15, 1.1, 0.12]); crate.box([0, -0.48, -0.2], [0.98, 0.03, 0.1]);
  const goods = traffic(crate.geometry(), Array.from({ length: 42 }, (_, j) => run(4, -1, LO, HI, { speed: 2.4, phase: j / 42, tint: [[0.42, 0.28, 0.14], [0.60, 0.58, 0.52], [0.10, 0.28, 0.34], [0.55, 0.12, 0.06], [0.62, 0.44, 0.08]][Math.floor(rnd() * 5)] })), { shade: null });
  const cutaway = group(cutMesh, fast, slow, users, goods);
  here.add(frame, knots, cutaway);

  // --- the towers ----------------------------------------------------------------------------------------------------------

  const [Z0, R0, R1] = [0.36 * H, 24, 97];
  const wide = (z) => R0 + ((R1 - R0) * (z - Z0)) / (H - Z0);
  const ROWS = 52;
  const RISE = (H - Z0) / ROWS;
  const bones = new Builder();
  const homes = [], fine = [];
  const HERO = { tower: A, a: -0.95 };
  [A, B].forEach(([x, y], n) => {
    bones.color = shade(CREAM, 0.86); bones.lathe([[15, 0], [15, Z0]], [x, y, 0], 32);
    bones.color = shade(CREAM, 0.6); bones.lathe([[9, Z0], [9, H]], [x, y, 0], 20);
    bones.color = shade(STEEL, 0.8);
    for (let i = 0; i <= ROWS; i += 2) { const z = Z0 + RISE * i; const r = wide(z) - 6.6; bones.lathe([[r - 0.8, -0.35], [r, -0.35], [r, 0.15], [r - 0.8, 0.15], [r - 0.8, -0.35]], [x, y, z], 64); }
    for (let i = 0; i < 36; i++) { const a = (TAU * i) / 36; const p = (z, k = 0) => [x + (wide(z) - 6.9 - k) * Math.cos(a), y + (wide(z) - 6.9 - k) * Math.sin(a), z]; bones.beam(p(Z0), p(H), 0.7, 1.4); if (i % 3 === 0) for (let j = 6; j <= ROWS; j += 8) { const z = Z0 + RISE * j; bones.beam([x + 9 * Math.cos(a), y + 9 * Math.sin(a), z], p(z), 0.5, 1); } }
    bones.color = [0.42, 0.42, 0.40]; bones.lathe([[0, H], [R1 - 6, H], [R1 - 6, H + 1.1], [R1 - 7, H + 1.1], [R1 - 7, H + 0.3], [0, H + 0.3]], [x, y, 0], 72);
    bones.color = [0.12, 0.12, 0.12]; for (const r of [38.2, 41.8]) bones.lathe([[r - 0.2, H + 0.3], [r + 0.2, H + 0.3], [r + 0.2, H + 0.6], [r - 0.2, H + 0.6]], [x, y, 0], 72);
    for (let i = 0; i < ROWS; i++) {
      const z = Z0 + RISE * i;
      const r = wide(z + RISE / 2) + 1.5 - CD / 2;
      const many = Math.floor((TAU * (r - CD / 2 + 3.2)) / CW);
      for (let q = 0; q < many; q++) {
        const a = (TAU * (q + 0.5 * (i % 2))) / many + n;
        const off = Math.abs(Math.atan2(Math.sin(a - HERO.a), Math.cos(a - HERO.a)));
        const c = { at: [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.2], turn: a + Math.PI / 2, life: life(), born: [25 + n * 0.4 + (7.6 * (i + q / many)) / ROWS + rnd(0, 0.9), 1.3] };
        if (n === 0 && i === ROWS - 1 && off < Math.PI / many) { Object.assign(HERO, { a, r, z: z + 0.2 }); continue; }
        if (rnd() < 0.012 && i < ROWS - 2) continue; // between one tenant and the next
        if (n === 0 && i >= ROWS - 3 && off < 0.42) { c.life[1] = rnd(2, 12); fine.push(c); } else homes.push(c);
      }
    }
  });
  const MASTS = [[-9.8, -0.6, 0.94, 5], [-8.8, 0.9, 0.7, 4], [-10.6, 0.8, 0.58, 3]];
  for (const [mx, my, top, k] of MASTS) { // stopover rooms, in drums
    const [x, y, tall] = [mx * G, my * G, top * H];
    bones.color = shade(CREAM, 0.8); bones.lathe([[4, 0], [4, tall], [0, tall]], [x, y, 0], 18);
    const step = (tall - 30) / k;
    for (let q = 0; q < k; q++) {
      const z = 22 + step * q;
      const n = Math.floor((step - 13) / 4.4);
      bones.color = [0.62, 0.30, 0.07];
      for (const [e, h] of [[-1.4, 1.2], [n * 4.4, 1.2]]) bones.lathe([[4, 0], [12.4, 0], [12.4, h], [4, h]], [x, y, z + e], 26);
      for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) { const a = (TAU * (j + 0.5 * (i % 2))) / 12; homes.push({ at: [x + (12.4 - CD / 2) * Math.cos(a), y + (12.4 - CD / 2) * Math.sin(a), z + 4.4 * i + 0.1], turn: a + Math.PI / 2, life: life(8), born: [24.4 + (6 * (q + i / n)) / k + rnd(0, 0.6), 1.2] }); }
    }
  }

  // --- the slope: homes in steps, each with the roof below for a garden ---------------------------------------------------------------

  const planted = [], outside = [];
  const rail = (x0, y0, x1, y1, z) => { bones.color = [0.60, 0.60, 0.56]; for (const h of [0.55, 1.1]) bones.beam([x0, y0, z + h], [x1, y1, z + h], 0.07, 0.07); const l = Math.hypot(x1 - x0, y1 - y0); for (let i = 0; i <= l / 3; i++) { const k = i / Math.floor(l / 3); bones.beam([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z], [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z + 1.1], 0.06, 0.06); } };
  for (const { x, z, s, q, n } of STAIRS) {
    const y = -G / 2;
    const deep = G * 0.82;
    bones.color = [0.10, 0.10, 0.10]; bones.box([x, y, z + 0.4], [26 - CD * 2 + 1, deep - CD * 2 + 1, 10]);
    bones.color = [0.40, 0.40, 0.38]; bones.box([x, y, z - 0.4], [26.6, deep + 0.6, 0.5]);
    const top = z + 9.4;
    bones.color = [0.40, 0.40, 0.38]; bones.box([x, y, top], [26.6, deep + 0.6, 0.5]);
    const last = q === n - 1;
    const [gx, gw] = last ? [x, 26] : [x - s * 5.7, 14.6]; // the part not under the next step
    bones.color = [0.17, 0.20, 0.08]; bones.box([gx - s * 1.5, y, top + 0.5], [gw * 0.55, deep - 9, 0.15]);
    bones.color = [0.50, 0.38, 0.24]; bones.box([gx, y - deep / 2 + 2.2, top + 0.5], [gw, 4, 0.08]);
    rail(gx - gw / 2, y - deep / 2, gx + gw / 2, y - deep / 2, top + 0.5); rail(gx - gw / 2, y + deep / 2, gx + gw / 2, y + deep / 2, top + 0.5); rail(x - s * 13, y - deep / 2, x - s * 13, y + deep / 2, top + 0.5);
    for (let i = 0; i < 4; i++) planted.push([gx + rnd(-gw * 0.35, gw * 0.35), y + rnd(-10, 12), rnd(3, 6), top + 0.6]);
    for (let i = 0; i < 6; i++) outside.push([gx + rnd(-gw * 0.42, gw * 0.42), y - deep / 2 + rnd(0.8, 8), top + 0.6]);
    for (const h of [0.1, 4.7]) {
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) homes.push({ at: [x + (i - 1.5) * 6.2, y + e * (deep / 2 - CD / 2), z + h], turn: e > 0 ? Math.PI : 0, life: life(), born: [30.5 + q * 0.3 + rnd(), 1.2] });
      for (let i = 0; i < 3; i++) for (const e of [-1, 1]) homes.push({ at: [x + e * (13 - CD / 2), y + (i - 1) * 6.4, z + h], turn: e > 0 ? Math.PI / 2 : -Math.PI / 2, life: life(), born: [30.5 + q * 0.3 + rnd(), 1.2] });
    }
  }
  const [small, closed] = [plainer(capsule(), [plainCapsule(), 0.028]), capsule(true)];
  const pods = plugs(small, shell("pod"), homes);
  const near = group(...[0, 1, 2].map((k) => plugs(home(k), shell("home", { side: T.DoubleSide }), fine.filter((_, i) => i % 3 === k))));
  here.add(pods, near);

  // --- what hangs in the frame: places to work, a plaza, cars, and shops along the top ----------------------------------------------------------

  const work = new Builder();
  work.color = [1, 1, 1];
  for (const z of [0, 4.1, 8.2, 12.3]) work.box([0, 0, z], [33, 34, 0.7]);
  for (const s of [-1, 1]) { work.box([s * 16.2, 0, 0.7], [0.6, 34, 11.6]); work.beam([s * 12, -17.1, 0.6], [s * 4, -17.1, 12.4], 0.5, 0.5); }
  mark(work, 0, -1);
  { const n = work.a.length; work.color = [0.05, 0.06, 0.07]; for (const z of [0.7, 4.8, 8.9]) for (let i = 0; i < 8; i++) for (const e of [-1, 1]) work.box([-13.6 + i * 3.9, e * 16.4, z], [3.7, 0.3, 3.4]); mark(work, n, 5); }
  const offices = plugs(work.geometry(), shell("work", { head: "varying float vSeed; float wh(vec2 p){ return hash1(floor(p)); }", glow: "if (vAux.z > 4.5 && vAux.z < 5.5) outgoingLight += vec3(1.7, 1.55, 1.2) * step(0.3, wh(vec2(vLocal.x / 3.9, vLocal.z / 4.1))) * uNight;" }), OFFICES.map(([x, z], i) => ({ at: [x, -G / 2, z], life: [rnd(), (i * 4) / OFFICES.length, 4, 4], born: [31 + i * 0.2, 1.6] })), { reach: 38 });
  const hang = new Builder(); // hangers, decks and the way along the top
  hang.color = shade(STEEL, 0.7);
  for (const [x, z] of OFFICES) for (const s of [-1, 1]) for (const e of [-1, 1]) hang.beam([x + s * 15, -G / 2 + e * 17.6, z], [x + s * 15, -G / 2 + e * 21, z + 34], 0.3, 0.3);
  for (const e of [-1, 1]) { hang.color = [0.45, 0.45, 0.43]; truss(hang, [-256, -G / 2 + e * 17, DECK - 2], [256, -G / 2 + e * 17, DECK - 2], 1, 3, 96, 0.22); }
  hang.color = [0.48, 0.42, 0.33]; hang.box([0, -G / 2, DECK - 0.5], [514, 36.6, 0.5]);
  hang.color = [0.36, 0.36, 0.35]; for (let i = 0; i <= 32; i++) hang.box([-256 + i * 16, -G / 2, DECK - 1.6], [0.5, 36, 1.1]);
  for (const e of [-1, 1]) { hang.color = [0.6, 0.6, 0.56]; for (const h of [0.6, 1.15]) hang.beam([-257, -G / 2 + e * 18.2, DECK + h], [257, -G / 2 + e * 18.2, DECK + h], 0.08, 0.08); }
  for (const y of [-G, 0]) { hang.color = shade(STEEL, 0.8); hang.box([0, y, 4 * G + 0.8], [8 * G, 1.4, 1.2]); hang.color = [0.13, 0.13, 0.13]; hang.box([0, y, 4 * G + 2], [8 * G, 0.4, 0.3]); }
  const booth = new Builder();
  booth.color = [1, 1, 1];
  booth.box([0, 0.4, 0], [6.6, 6.2, 0.3]); booth.box([0, 3.3, 0.3], [6.6, 0.3, 3.4]); for (const s of [-1, 1]) booth.box([s * 3.15, 0.4, 0.3], [0.3, 6, 3.4]);
  booth.box([0, 0.4, 3.7], [7, 6.6, 0.35]);
  booth.quad([-3.4, -4.4, 2.75], [3.4, -4.4, 2.75], [3.4, -2.8, 3.6], [-3.4, -2.8, 3.6]); booth.quad([-3.4, -2.8, 3.55], [3.4, -2.8, 3.55], [3.4, -4.4, 2.7], [-3.4, -4.4, 2.7]);
  mark(booth, 0, -1);
  { let n = booth.a.length; booth.color = [0.62, 0.58, 0.48]; booth.quad([-3, 3.12, 0.32], [3, 3.12, 0.32], [3, 3.12, 3.68], [-3, 3.12, 3.68]); booth.quad([-2.98, -2.5, 0.32], [-2.98, 3.1, 0.32], [-2.98, 3.1, 3.68], [-2.98, -2.5, 3.68]); booth.quad([2.98, 3.1, 0.32], [2.98, -2.5, 0.32], [2.98, -2.5, 3.68], [2.98, 3.1, 3.68]); booth.quad([-3, 3.1, 3.68], [3, 3.1, 3.68], [3, -2.6, 3.68], [-3, -2.6, 3.68]); for (const e of [-1, 1]) for (const [k, z] of [[0, 1.2], [1, 2.25]]) { booth.color = [0.30, 0.20, 0.12]; booth.box([e * 2.8, 0.3, z - 0.08], [0.45, 4.8, 0.08]); for (let i = 0; i < 4; i++) { booth.color = [[0.62, 0.12, 0.06], [0.10, 0.32, 0.42], [0.64, 0.42, 0.06], [0.14, 0.30, 0.16], [0.60, 0.30, 0.08]][(i * 2 + k + (e > 0 ? 1 : 0)) % 5]; booth.box([e * 2.78, -1.6 + i * 1.25, z], [0.36, 0.5 + 0.12 * ((i * 3 + k) % 4), 0.35 + 0.14 * ((i + k * 2) % 3)]); } } booth.color = [0.55, 0.50, 0.40]; booth.box([0, 1.6, 0.3], [5.6, 0.6, 1]); booth.color = [0.6, 0.15, 0.08]; booth.box([-1.6, 3, 1.5], [2, 0.5, 1.4]); booth.color = [0.12, 0.32, 0.40]; booth.box([1.4, 3, 1.4], [2.2, 0.5, 1.7]); booth.color = [0.9, 0.8, 0.55]; booth.box([0, 0, 3.55], [4, 0.5, 0.1]); mark(booth, n, 6); }
  const stalls = [];
  for (let i = 0; i < 68; i++) for (const [y, t] of [[-36.4, 0], [-29.4, Math.PI], [-14.6, 0], [-7.6, Math.PI]]) { if (rnd() < 0.86) stalls.push({ at: [-251 + i * 7.5, y, DECK], turn: t, life: [rnd(), rnd() * 0.5, 0.5, 0.5], born: [33 + rnd() * 2, 0.8] }); }
  const shops = plugs(booth.geometry(), shell("shop", { side: T.DoubleSide, glow: "if (vAux.z > 5.5 && vAux.z < 6.5) outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * (0.3 * uCloudLit + 0.42 * uNight);" }), stalls, { way: [0, 0, 1], reach: 14 });
  // boards with a word on each
  const WORDS = ["SALE", "NEW!", "HIRE", "OPEN", "LAST WEEK", "SOON", "BAR", "SWAP"];
  const board = document.createElement("canvas");
  [board.width, board.height] = [1024, 512];
  const pen = board.getContext("2d");
  pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = "800 104px Helvetica, Arial, sans-serif";
  WORDS.forEach((s, i) => { const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 128]; pen.fillStyle = "#000"; pen.fillRect(x, y, 512, 128); pen.fillStyle = "#fff"; const l = pen.measureText(s).width; pen.save(); pen.translate(x + 256, y + 68); if (l > 470) pen.scale(470 / l, 1); pen.fillText(s, 0, 0); pen.restore(); });
  const atlas = new T.CanvasTexture(board);
  atlas.anisotropy = 4;
  const sg = { p: [], u: [], c: [], i: [] };
  const sign = ([x, y, z], w, h, along_, word, hue) => { // both faces
    for (const e of [1, -1]) { const n = sg.p.length / 3; const [ux, uy] = [along_[0] * e, along_[1] * e]; for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { sg.p.push(x + ux * a * w - uy * 0.06 * -1, y + uy * a * w - ux * 0.06, z + b * h); sg.u.push(((word % 2) + a + 0.5) / 2, 1 - (Math.floor(word / 2) + 1 - b) / 4); sg.c.push(...hue); } sg.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  };
  const NEON = [[1, 0.25, 0.08], [1, 0.72, 0.1], [0.2, 0.85, 0.6], [0.3, 0.6, 1], [1, 0.3, 0.55], [0.95, 0.9, 0.75]];
  for (let i = 0; i < 40; i++) sign([-245 + i * 12.6, i % 2 ? -25.3 : -18.7, DECK + 3.9], 3.8, 0.95, [0, 1], Math.floor(rnd() * 8), NEON[Math.floor(rnd() * 6)]);
  for (let i = 0; i < 22; i++) sign([-240 + i * 23, i % 3 ? -40.2 : -3.8, DECK + 4.2], 9, 2.25, [1, 0], Math.floor(rnd() * 8), NEON[Math.floor(rnd() * 6)]);
  const signGeometry = new T.BufferGeometry();
  signGeometry.setAttribute("position", new T.Float32BufferAttribute(sg.p, 3)); signGeometry.setAttribute("uv", new T.Float32BufferAttribute(sg.u, 2)); signGeometry.setAttribute("color", new T.Float32BufferAttribute(sg.c, 3)); signGeometry.setIndex(sg.i);
  const signs = new T.Mesh(signGeometry, shader({
    uniforms: { map: { value: atlas } }, side: T.FrontSide,
    vertexShader: "attribute vec3 color; varying vec2 vUv; varying vec3 vWorld, vC; void main(){ vUv = uv; vC = color; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vUv; varying vec3 vWorld, vC; void main(){ float k = texture2D(map, vUv).r; vec3 c = mix(vC * 0.025 + 0.004, vC * vC, k) * mix(0.6 * uCloudLit + 0.1, vec3(2.6), uNight); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0); }",
  }));
  const dish = new Builder(); // the plaza, oval so that it goes between the planes
  const oval = ([r, z]) => Array.from({ length: 49 }, (_, i) => [PLAZA[0] + 0.94 * r * Math.cos((TAU * i) / 48), PLAZA[1] + 0.42 * r * Math.sin((TAU * i) / 48), PLAZA[2] + z]);
  const bowl = [[0, 0], [14, 1.6], [26, 6], [36, 12], [44, 18], [46, 21.4], [44.6, 21.4], [43, 18.4], [34, 14.6], [30, 13.6], [0, 13.6]].map(oval);
  for (let j = 0; j + 1 < bowl.length; j++) { dish.color = j < 5 ? (j % 2 ? CREAM : [0.62, 0.30, 0.07]) : j < 8 ? [0.44, 0.40, 0.33] : [0.52, 0.45, 0.34]; for (let i = 0; i < 48; i++) dish.quad(bowl[j][i], bowl[j][i + 1], bowl[j + 1][i + 1], bowl[j + 1][i], Array(4).fill(BARE)); }
  dish.color = shade(STEEL, 0.8); for (let i = 0; i < 12; i++) { const p = bowl[5][i * 4]; dish.beam(p, [p[0], p[1] > -G / 2 ? -3 : 3 - G, 176], 0.28, 0.28); }
  dish.color = [0.62, 0.10, 0.06]; dish.lathe([[5, 0], [5, 0.7], [0, 0.7]], [PLAZA[0] + 14, PLAZA[1], PLAZA[2] + 13.6], 28);
  for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; dish.color = [[0.7, 0.5, 0.07], [0.27, 0.44, 0.55]][i % 2]; dish.lathe([[2.2, 2.5], [0, 3.6]], [PLAZA[0] - 12 + 11 * Math.cos(a), PLAZA[1] + 7 * Math.sin(a), PLAZA[2] + 13.6], 8); dish.lathe([[0.06, 0], [0.06, 2.6]], [PLAZA[0] - 12 + 11 * Math.cos(a), PLAZA[1] + 7 * Math.sin(a), PLAZA[2] + 13.6], 5); }
  const crowd = strollers(170, (r) => { const [a, k] = [r(0, TAU), Math.sqrt(r())]; return [PLAZA[0] + 27 * k * Math.cos(a), PLAZA[1] + 11.6 * k * Math.sin(a), PLAZA[2] + 13.6]; }, { seed: 5, tones: [...DRESS.bright, ...DRESS.dark], stride: 3, still: 0.6, shade: null });
  const buyers = strollers(420, (r) => [r(-250, 250), -G / 2 + (r() < 0.6 ? r(-2.6, 2.6) : (r() < 0.5 ? -1 : 1) * r(3, 4.3)), DECK], { seed: 6, tones: [...DRESS.bright, ...DRESS.dark], stride: 12, still: 0.3, shade: null });
  const residents = strollers(outside.length, (() => { let i = 0; return () => outside[i++] ?? null; })(), { seed: 7, tones: [...DRESS.bright, ...DRESS.dark], stride: 3, still: 0.5, shade: null });
  const silo = new Builder();
  const parked = [];
  for (let k = 0; k < 8; k++) { silo.color = [0.48, 0.48, 0.46]; silo.box([-200, -G / 2, 0.3 + k * 4.8], [84, 35, 0.5]); if (k < 8) for (let i = 0; i < 26; i++) for (const y of [-34, -26.5, -17.5, -10]) if (rnd() < 0.72) parked.push([-238 + i * 3.05, y, 0.8 + k * 4.8, Math.PI / 2, 1]); }
  for (let i = 0; i <= 7; i++) for (const e of [-1, 1]) silo.box([-242 + i * 12, -G / 2 + e * 17, 0], [0.7, 0.7, 34]);
  const CARS = [[0.45, 0.07, 0.05], [0.10, 0.16, 0.30], [0.60, 0.58, 0.52], [0.09, 0.22, 0.15], [0.06, 0.06, 0.065], [0.55, 0.40, 0.08]];
  const park = traffic(car({ long: 4.2 }), parked.map(([x, y, z, turn]) => ({ from: [x, y, z], turn, tint: CARS[Math.floor(rnd() * 6)] })), { shade: null });

  // --- the routes ----------------------------------------------------------------------------------------------------------------------------

  const route = new Builder();
  const lanes = [], trains = [];
  const long = (x, z, dx, dz) => { for (let y = -2420; y < 2500; y += 160) route.box([x, y, z], [dx, 160, dz]); }; // in lengths: one face 5 km long upsets the shader
  for (const s of [-6.5, 6.5]) {
    const x = s * G;
    for (const dx of [-0.5, 0.5]) for (const y of [-1.25, -0.25]) { route.color = shade(CREAM, 0.88); route.box([x + dx * G, y * G, 0], [6, 6, 250]); route.color = [0.07, 0.08, 0.09]; for (let k = 0; k < 40; k++) { route.box([x + dx * G, y * G, 8 + k * 6], [6.1, 2.2, 1.6]); mark(route, route.a.length - 96, 5); } }
    route.color = [0.62, 0.30, 0.07];
    for (const z of [60, 120, 180, 244]) { for (const y of [-1.25, -0.25]) route.box([x, y * G, z], [G, 3, 5]); for (const dx of [-0.5, 0.5]) route.box([x + dx * G, -0.75 * G, z], [3, G, 5]); }
    route.color = [0.42, 0.42, 0.40]; long(x, 65, 30, 1.2);
    route.color = [0.13, 0.13, 0.135]; for (const e of [-1, 1]) long(x + e * 7.5, 66.2, 13, 0.12);
    route.color = [0.55, 0.55, 0.52]; for (const e of [-15, 0, 15]) long(x + e, 66.2, 0.4, 1);
    route.color = [0.50, 0.50, 0.47]; for (const e of [-8, 8]) long(x + e, 124.6, 2, 1.8);
    for (let y = -2400; y <= 2400; y += 80) if (Math.abs(y) > 90) { route.color = [0.47, 0.47, 0.45]; for (const e of [-1, 1]) route.beam([x + e * 14, y, 0], [x + e * 8, y, 124], 2.4, 3.4, [0, 1, 0]); route.box([x, y, 62], [31, 3, 3]); route.box([x, y, 121], [20, 3, 3.4]); }
    for (const e of [-11.5, -8.2, -4.4, 4.4, 8.2, 11.5]) for (let i = 0; i < 44; i++) { const [p, q] = [[x + e, -2500, 66.35], [x + e, 2500, 66.35]]; lanes.push({ from: e > 0 ? p : q, to: e > 0 ? q : p, speed: 26 + Math.abs(e) * -0.6, phase: (i + rnd() * 0.7) / 44, tint: CARS[Math.floor(rnd() * 6)] }); }
    for (const e of [-8, 8]) for (let i = 0; i < 5; i++) { const [p, q] = [[x + e, -2500, 126.4], [x + e, 2500, 126.4]]; trains.push({ from: e > 0 ? p : q, to: e > 0 ? q : p, speed: 42, phase: (i + rnd() * 0.4) / 5 }); }
  }
  const train = new Builder();
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 16; train.color = CREAM; train.box([x, 0, 0.3], [15.4, 3, 3.1]); train.color = [0.06, 0.07, 0.08]; train.box([x, 0, 1.7], [14.4, 3.06, 1.1]); train.color = [0.62, 0.30, 0.07]; train.box([x, 0, 0.7], [15.42, 3.04, 0.5]); train.color = [1, 0.8, 0.45]; train.box([x, 0, 1.9], [13, 3.08, 0.5]); }
  const roads = group(route.mesh(stuff({ key: "route", rough: 0.12, color: "if (vAux.z > 4.5 && vAux.z < 5.5) { pane = 0.6; lit = 0.5; }" })), traffic(car({ long: 4.6 }), lanes, { shade: 66.35, lit: [1.6, 1.2, 0.6] }), traffic(train.geometry(), trains, { shade: null, lit: [1.9, 1.3, 0.6] }));

  // --- the cranes ---------------------------------------------------------------------------------------------------------------------------------------

  const cranePaint = stuff({ key: "rig", rough: 0.05, gloss: 0.06 });
  const rig = (base, o_, move) => { const b = new Builder(); crane(b, o_); const m = b.mesh(cranePaint); m.position.set(...base); here.add(m); return { m, base, ...o_, ...move }; };
  const roof = { out: 40, high: 16, jib: 76, tail: 26 };
  const rigs = [
    rig([...A, H + 0.5], roof, { from: [0.6, 58, H + 1], to: [-0.6, 94, H - 4], span: 31, at: 0.1 }),
    rig([...B, H + 0.5], roof, { from: [-2.6, 58, H + 1], to: [-1.2, 94, H - 4], span: 34, at: 0.55 }),
    rig([-9.8 * G, -0.6 * G, 0.94 * H], { out: 0, high: 8, jib: 74 }, { from: [-0.9, 40, 180], to: [0.8, 58, 0.7 * H + 6], span: 37, at: 0.3 }),
    rig([-6 * G, -0.75 * G, 249], { out: 0, high: 14, jib: 62 }, { from: [-0.8, 40, 180], to: [0.75, 50, 196], span: 29, at: 0.0 }),
    rig([7 * G, -0.75 * G, 249], { out: 0, high: 14, jib: 62 }, { from: [Math.PI + 0.9, 40, 180], to: [Math.PI - 0.6, 52, 196], span: 33, at: 0.7 }),
  ];
  const BACK = [40, 330]; // the other crane
  const legs = new Builder();
  legs.color = RIG; truss(legs, [...BACK, 0], [...BACK, 60], 4.4, 4.4, 18, 0.3); legs.color = [0.4, 0.4, 0.38]; legs.box([...BACK, 0], [9, 9, 1.4]);
  rigs.push(rig([...BACK, 60], { out: 0, high: 5, jib: 72 }, { from: [2.75, 62, 26], to: [-0.95, 54, 5.0], span: 9.5, at: 0.06 }));
  // two that travel along the top of the frame
  const portal = new Builder();
  portal.color = RIG;
  for (const s of [-1, 1]) { truss(portal, [s * 3, -G - 5, 4 * G + 16], [s * 3, 5, 4 * G + 16], 1.2, 2.6, 18, 0.2); for (const y of [-G, 0]) { portal.beam([s * 3, y, 4 * G + 14.8], [s * 6, y, 4 * G + 3.4], 0.8, 0.8); portal.color = [0.15, 0.15, 0.15]; portal.box([s * 6, y, 4 * G + 2.2], [4.4, 1.3, 1.3]); portal.color = RIG; } }
  for (const y of [-G - 5, 5]) portal.beam([-3, y, 4 * G + 16], [3, y, 4 * G + 16], 0.7, 2.4);
  const travellers = [0, 1].map((i) => { const m = portal.mesh(cranePaint); here.add(m); return { m, i }; });
  const LOADS = rigs.length + 2;
  const ropes = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, 0, -0.5), new T.MeshLambertMaterial({ color: 0x141414 }), (LOADS + 1) * 5);
  const blocks = new Builder(); // hook and sling
  blocks.color = RIG; blocks.box([0, 0, 2.2], [1.5, 1, 1.6]); blocks.color = [0.14, 0.14, 0.14]; blocks.box([0, 0, 0.9], [0.4, 0.4, 1.3]);
  blocks.color = shade(STEEL, 0.8); for (const s of [-1, 1]) blocks.box([s * 1.9, 0, 0], [0.3, CD * 0.8, 0.35]); for (const e of [-1, 1]) blocks.box([0, e * 2.4, 0.1], [4, 0.3, 0.35]); for (const s of [-1, 1]) for (const e of [-1, 1]) blocks.beam([0, 0, 1.6], [s * 1.9, e * 2.4, 0.3], 0.1, 0.1);
  const hooks = new T.InstancedMesh(blocks.geometry(), cranePaint, LOADS + 1);
  for (const m of [ropes, hooks]) { m.castShadow = true; m.frustumCulled = false; here.add(m); }
  const freight = plugs(closed, shell("pod"), Array.from({ length: LOADS + 1 }, () => ({ at: [0, 0, 0], life: [rnd(), 7, 1e4, 1e4] })));
  const guest = plugs(home(), shell("home", { side: T.DoubleSide }), [{ at: [0, 0, 0], life: [0.123, 7, 1e4, 1e4] }]);
  guest.geometry.attributes.life.setXYZW(0, 0.5205, 7, 1e4, 1e4);
  here.add(freight, guest, legs.mesh(cranePaint));
  const put = (mesh, i, [x, y, z], turn = 0, sx = 1, sy = sx, sz = sx) => { o.position.set(x, y, z); o.rotation.set(0, 0, turn); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  const GONE = [0, 0, -9000];
  /** A load at p (its foot), hanging from height `above`. */
  const hangs = (i, p, turn, above, loaded, mesh = freight) => {
    put(mesh, mesh === freight ? i : 0, loaded ? p : GONE, turn);
    if (mesh !== freight) put(freight, i, GONE);
    put(hooks, i, [p[0], p[1], p[2] + CH], turn);
    const top = p[2] + CH + 3.6;
    for (let k = 0; k < 2; k++) put(ropes, i * 5 + k, [p[0] + (k ? 0.35 : -0.35), p[1], above], 0, 0.13, 0.13, Math.max(above - top, 0.1));
  };
  /** Where a crane is in its round: down for a load, across, down again, and back. */
  const round = ({ from, to, span, at }, w) => {
    const p = (((w / span + at) % 1) + 1) % 1;
    const over = p < 0.55 ? smooth(0.27, 0.5, p) : 1 - smooth(0.74, 0.97, p);
    const drop = Math.max(1 - Math.abs(p - 0.11) / 0.16, 1 - Math.abs(p - 0.62) / 0.12, 0);
    return { a: from[0] + (to[0] - from[0]) * over, r: from[1] + (to[1] - from[1]) * over, drop: drop * drop * (3 - 2 * drop), low: p < 0.38 ? from[2] : to[2], loaded: p > 0.11 && p < 0.62 };
  };

  // --- the way out: lorries, and what they take away ---------------------------------------------------------------------------------------------------------------

  const lorry = new Builder();
  lorry.color = [0.10, 0.10, 0.10]; for (const x of [-4.6, -3.2, 4.2]) for (const e of [-1, 1]) lorry.tube([[x, e * 0.85, 0.55], [x, e * 1.25, 0.55]], 0.55, 10);
  lorry.box([-0.6, 0, 0.8], [11, 1.1, 0.35]); lorry.color = [0.30, 0.22, 0.13]; lorry.box([-1.8, 0, 1.15], [8.4, 2.7, 0.2]);
  lorry.color = [0.12, 0.24, 0.18]; lorry.box([4.4, 0, 0.75], [2.3, 2.5, 2.3]); lorry.color = [0.05, 0.06, 0.07]; lorry.box([4.6, 0, 1.95], [2.0, 2.54, 0.8]);
  lorry.color = [1, 1, 1];
  { const g = closed; const n = lorry.p.length / 3; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { lorry.p.push(-1.8 - p.getY(i), p.getX(i) * 0.98, 1.35 + p.getZ(i)); lorry.n.push(-g.attributes.normal.getY(i), g.attributes.normal.getX(i), g.attributes.normal.getZ(i)); lorry.c.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)); lorry.a.push(...BARE); } for (const i of g.index.array) lorry.i.push(i + n); }
  const FADED = [[0.42, 0.40, 0.34], [0.36, 0.37, 0.36], [0.44, 0.22, 0.10], [0.45, 0.35, 0.13], [0.16, 0.24, 0.17], [0.24, 0.32, 0.37], [0.36, 0.12, 0.09]];
  const ROAD = [[BACK[0] + 31.5, 900], [BACK[0] + 31.5, 285]]; // up to the crane
  const queue = traffic(lorry.geometry(), Array.from({ length: 36 }, (_, i) => ({ from: [...ROAD[0], 0.15], to: [...ROAD[1], 0.15], speed: 1.6, phase: (i + rnd(0, 0.1)) / 36, tint: FADED[Math.floor(rnd() * 7)] })), { shade: 0.1 });
  const TIP = [BACK[0] - 57, BACK[1] + 24];
  const heapAt = (x, y) => { const r = Math.hypot((x - TIP[0]) / 1.35, y - TIP[1]); return 27 * Math.max(0, 1 - r / 46) ** 0.8; };
  const junk = new T.InstancedMesh(closed, stuff({ key: "junk", rough: 0.5, grime: 0.3, color: "c *= vec3(0.72, 0.66, 0.56) * (0.55 + 0.7 * vnoise(vLocal.xy * 0.7 + vLocal.z)); if (vAux.z > 4.5 && vAux.z < 5.5) c = vec3(0.03);" }), 620);
  for (let i = 0; i < 620; i++) { const [a, r] = [rnd(0, TAU), 47 * Math.sqrt(rnd())]; const [x, y] = [TIP[0] + 1.35 * r * Math.cos(a), TIP[1] + r * Math.sin(a)]; o.position.set(x, y, heapAt(x, y) - 1.4 + rnd(-0.6, 0.8)); o.rotation.set(rnd(-0.6, 0.6) + (rnd() < 0.2 ? 1.57 : 0), rnd(-0.5, 0.5), rnd(0, TAU)); o.scale.setScalar(1); o.updateMatrix(); junk.setMatrixAt(i, o.matrix); junk.setColorAt(i, tone.setRGB(...shade(FADED[Math.floor(rnd() * 7)], 1.25))); }
  o.rotation.set(0, 0, 0);
  junk.castShadow = junk.receiveShadow = true;
  const yard = strollers(26, (r) => [BACK[0] + r(-14, 26), BACK[1] + r(-40, 50), 0.1], { seed: 12, tones: [[0.65, 0.35, 0.04], ...DRESS.dark], stride: 6, still: 0.5 });
  const outback = group(queue, junk, yard);
  here.add(bones.mesh(stuff({ key: "bones", rough: 0.12, side: T.DoubleSide })), offices, hang.mesh(stuff({ key: "hang", rough: 0.1 })), shops, signs, dish.mesh(stuff({ key: "dish", rough: 0.1, side: T.DoubleSide })), crowd, buyers, residents, silo.mesh(stuff({ key: "silo", rough: 0.2 })), park, roads, outback);
  here.add(trees(planted.map(([x, y, h, z]) => [x, y, h, z]), { kind: "far", seed: 8 }));

  // --- the country it stands in --------------------------------------------------------------------------------------------------------------------------------------------

  const shoreAt = (y) => COAST + 210 * Math.sin(y * 0.0011 + 1) + 90 * Math.sin(y * 0.0037) + 22 * Math.sin(y * 0.021);
  const land = ground({
    key: "plug", land: ["fields", "meadow"], size: 24000, hole: "w.x > 2500.0 + 210.0 * sin(w.y * 0.0011 + 1.0) + 90.0 * sin(w.y * 0.0037) + 22.0 * sin(w.y * 0.021)",
    color: /* glsl */ `c = fields(w, px, d) * vec3(0.92, 1.02, 0.90);
      float in_ = max(abs(w.x) - 372.0, max(-62.0 - w.y, w.y - 270.0)); float n2 = fbm(w * 0.07); vec3 yard = mix(vec3(0.27, 0.26, 0.235), vec3(0.20, 0.195, 0.18), n2); yard *= 1.0 - 0.25 * max(line(w.x, ${G.toFixed(2)}, 0.25, px), line(w.y, ${G.toFixed(2)}, 0.25, px)); c = mix(yard, c, ss(-1.0, 1.0, in_ + 5.0 * n2));
      vec2 q = w - vec2(${TIP[0].toFixed(1)}, ${TIP[1].toFixed(1)}); float tip = max(abs(q.x - 32.0) - 92.0, abs(q.y) - 84.0) + 16.0 * n2; c = mix(vec3(0.17, 0.145, 0.115) * (0.6 + 0.8 * fbm(w * 0.2)), c, ss(-2.0, 6.0, tip));
      float r1 = abs(w.x - ${ROAD[0][0].toFixed(1)}) - 4.0; if (w.y > 262.0 && w.y < 1600.0) c = mix(vec3(0.115, 0.112, 0.108) * (0.8 + 0.4 * n2), c, ss(-0.2, 0.3, r1));
      float r2 = abs(w.y + 470.0 + 26.0 * sin(w.x * 0.006)) - 3.0; c = mix(vec3(0.15, 0.147, 0.14), c, ss(-0.2, 0.3, r2)); c = mix(c, vec3(0.10, 0.13, 0.045), ss(4.4, 3.6, r2) * ss(0.4, 1.2, r2) * 0.7);`,
  });
  const cliff = new Builder();
  for (let i = 0; i < 900; i++) { const [y0, y1] = [-9000 + i * 20, -8980 + i * 20]; const [x0, x1] = [shoreAt(y0), shoreAt(y1)]; cliff.color = shade([0.64, 0.63, 0.58], rnd(0.9, 1.06)); cliff.quad([x0 + 9, y0, SEA - 3], [x1 + 9, y1, SEA - 3], [x1 - 1, y1, 0], [x0 - 1, y0, 0]); }
  const chalk = cliff.mesh(stuff({ key: "chalk", rough: 0.35, grain: 0.1, color: "c *= 0.88 + 0.2 * vnoise(vec2(vLocal.y * 0.3, vLocal.z * 0.05)); c = mix(vec3(0.13, 0.15, 0.06), c, ss(-1.0, -5.0 - 6.0 * vnoise(vLocal.yy * 0.07), vLocal.z));" }));
  const sea = new Water({ size: 60000, height: SEA, deep: [0.020, 0.040, 0.043], swell: 0.5 });
  const village = new Builder();
  const cots = [];
  const wallTones = [[0.44, 0.22, 0.14], [0.60, 0.57, 0.48], [0.47, 0.30, 0.20], [0.55, 0.50, 0.40]];
  for (let i = 0; i < 27; i++) { const x = -640 + i * 31 + rnd(-5, 5); for (const e of [-1, 1]) if (rnd() < 0.8 && !(x > -330 && e > 0)) { const y = -470 - 26 * Math.sin(x * 0.006) + e * rnd(15, 21); cots.push([x, y, 0, rnd(-0.12, 0.12) + 0.156 * -Math.cos(x * 0.006), rnd(10, 17), rnd(6.5, 8), rnd(4.6, 5.8), wallTones[Math.floor(rnd() * 4)], rnd() < 0.6 ? [0.30, 0.13, 0.08] : [0.16, 0.16, 0.17]]); } }
  houses(village, cots);
  const church = [-560, -395];
  village.color = [0.42, 0.40, 0.34]; village.box([church[0] - 9, church[1], 0], [6.4, 6.4, 19]); village.lathe([[4, 19], [0, 33]], [church[0] - 9, church[1], 0], 4);
  houses(village, [[...church.map((v, i) => v + (i ? 0 : 4)), 0, 0, 20, 9, 8, [0.44, 0.42, 0.36], [0.17, 0.17, 0.18]]]);
  const copse = [], woods = [];
  for (let i = 0; i < 90; i++) { const x = rnd(-700, 700); copse.push([x, -470 - 26 * Math.sin(x * 0.006) + (rnd() < 0.5 ? -1 : 1) * rnd(26, 60), rnd(8, 15)]); }
  for (let i = 0; i < 1100; i++) { const [a, r] = [rnd(0, TAU), 420 + 2600 * Math.sqrt(rnd())]; const [x, y] = [r * Math.cos(a), r * Math.sin(a)]; if (x < shoreAt(y) - 20 && !(Math.abs(x) < 410 && y > -90 && y < 1000) && Math.abs(Math.abs(x) - 6.5 * G) > 26 && y !== 0 && !(Math.abs(y + 30) < 230)) woods.push([x, y, rnd(8, 17)]); }
  const folkHere = strollers(40, (r) => { const x = r(-420, 60); return [x, -470 - 26 * Math.sin(x * 0.006) + r(-3, 3), 0]; }, { seed: 14, tones: DRESS.dark, stride: 10, still: 0.4 });
  here.add(land, sea.mesh, chalk, village.mesh(stuff({ key: "village", rough: 0.25, window: [3.4, 2.6, 1.0, 1.1, 0.1], lit: 0.5 })), trees(copse, { seed: 5 }), trees(woods, { kind: "far", seed: 6 }), folkHere);

  // the rest of the line, over the coast and the sea
  const rest = new Builder();
  for (const [p, q, r, , y] of pipes) if (r > 1 && y !== 1) { rest.color = shade(CREAM, 0.9); rest.beam(p, q, 2.4, 2.4, undefined, false); }
  for (const { x, z } of STAIRS) { rest.color = shade([[0.62, 0.45, 0.2], [0.55, 0.53, 0.46], [0.5, 0.3, 0.17]][Math.round(z) % 3], 1); rest.box([x, -G / 2, z], [26, 36, 10]); }
  rest.color = [0.5, 0.42, 0.3]; rest.box([0, -G / 2, DECK - 1], [510, 36, 5]);
  for (const [x, z] of OFFICES) { rest.color = [0.45, 0.48, 0.48]; rest.box([x, -G / 2, z], [33, 34, 13]); }
  for (const s of [-6.5, 6.5]) { rest.color = shade(CREAM, 0.85); for (const dx of [-0.5, 0.5]) for (const y of [-1.25, -0.25]) rest.box([s * G + dx * G, y * G, -60], [6, 6, 310]); rest.color = RIG; rest.beam([(s + 0.5) * G - 20, -0.75 * G, 265], [(s + 0.5) * G + 60, -0.75 * G - 10, 265], 3, 3); }
  for (let i = -8; i <= 8; i++) for (const y of [-G, 0]) { rest.color = [0.42, 0.42, 0.40]; rest.box([i * G, y, -60], [3, 3, 60]); }
  for (const [x, y] of [A, B]) { rest.color = shade(CREAM, 0.8); rest.lathe([[15, -60], [15, Z0]], [x, y, 0], 16); rest.color = [0.60, 0.56, 0.47]; const n = rest.a.length; rest.lathe([[R0 + 1.5, Z0], [R1 + 1.5, H], [0, H]], [x, y, 0], 40); mark(rest, n, 7); rest.color = RIG; rest.beam([x + 20, y, H + 18], [x + 112, y + 20, H + 18], 3, 3); rest.box([x + 40, y, H], [4, 4, 26]); }
  for (const [mx, my, top, k] of MASTS) { rest.color = shade(CREAM, 0.8); rest.lathe([[4, -60], [4, top * H]], [mx * G, my * G, 0], 8); const step = (top * H - 30) / k; for (let q = 0; q < k; q++) { const n = rest.a.length; rest.color = [0.60, 0.50, 0.36]; rest.lathe([[12.4, 22 + step * q], [12.4, 22 + step * (q + 1) - 13]], [mx * G, my * G, 0], 14); mark(rest, n, 7); } }
  const REPEAT = 21.5 * G;
  const line = flock(rest.geometry(), stuff({
    key: "rest", rough: 0.1,
    color: `if (vAux.z > 6.5) { vec2 g = vec2(vAux.x / 5.6, vLocal.z / ${RISE.toFixed(3)}); float h = hash1(floor(g)); vec3 k = h < 0.42 ? c : h < 0.56 ? vec3(0.70, 0.25, 0.05) : h < 0.69 ? vec3(0.72, 0.50, 0.07) : h < 0.79 ? vec3(0.17, 0.35, 0.20) : h < 0.90 ? vec3(0.27, 0.44, 0.55) : vec3(0.55, 0.09, 0.06); vec2 f = abs(fract(g) - 0.5); float seam = step(0.45, max(f.x, f.y)), win = step(f.x, 0.25) * step(f.y, 0.22); k = mix(k, vec3(0.05), max(seam, win)); c = mix(k, vec3(0.30, 0.27, 0.21), ss(2.5, 12.0, px)); }`,
  }), Array.from({ length: 24 }, (_, i) => [(i < 3 ? -(i + 1) : i - 2) * REPEAT, 0, 0]));
  line.castShadow = true;
  here.add(line);

  // --- the calendar ------------------------------------------------------------------------------------------------------------------------------------------------------------------------

  const digits = document.createElement("canvas");
  [digits.width, digits.height] = [1024, 128];
  const ink = digits.getContext("2d");
  ink.fillStyle = "#fff"; ink.textAlign = "center"; ink.textBaseline = "middle"; ink.font = "800 112px Helvetica, Arial, sans-serif";
  [..."0123456789", "Y", "E", "A", "R", " ", " "].forEach((s, i) => ink.fillText(s, 32 + i * 64 + 0, 70, 60));
  const uDate = { value: 0 };
  const panel = new T.Mesh(new T.PlaneGeometry(74, 17).rotateX(Math.PI / 2), shader({
    uniforms: { map: { value: Object.assign(new T.CanvasTexture(digits), { anisotropy: 4 }) }, uDate }, side: T.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }",
    fragmentShader: "uniform sampler2D map; uniform float uDate; varying vec2 vUv; varying vec3 vWorld; void main(){ float x = vUv.x * 7.4 - 0.2, i = floor(x), f = fract(x); float n = floor(uDate), g = i < 4.0 ? 10.0 + i : i < 5.0 ? 14.0 : i < 6.0 ? floor(n / 10.0) : mod(n, 10.0); float k = i >= 0.0 && i < 7.0 ? texture2D(map, vec2((g + 0.03 + f * 0.94) / 16.0, vUv.y)).r : 0.0; vec3 c = mix(vec3(0.012), vec3(2.4, 1.1, 0.16), k); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), 1.0); }",
  }));
  panel.position.set(-10, -G - 1, 4 * G + 34);
  const stand = new Builder();
  stand.color = [0.15, 0.15, 0.15]; stand.box([-10, -G + 0.4, 4 * G + 25], [76, 1.4, 18]); for (const e of [-30, 0, 30]) truss(stand, [-10 + e, -G + 1, 4 * G], [-10 + e, -G + 1, 4 * G + 26], 2, 2, 8, 0.2);
  const plate = (text, x, y, z) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [768, 128];
    const g = c.getContext("2d");
    g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, 768, 128); g.fillStyle = "#f4ead0"; g.font = "700 74px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const wide = g.measureText(text).width;
    g.save(); g.translate(384, 68); if (wide > 720) g.scale(720 / wide, 1); g.fillText(text, 0, 0); g.restore();
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const m = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false, color: 0xd0d0d0 }));
    m.scale.set(96, 16, 1);
    m.position.set(x, y, z);
    m.renderOrder = 9;
    return m;
  };
  const tags = [plate("SHOP  6 MONTHS", -150, -60, 171), plate("KITCHEN  3 YEARS", 205, 50, 316), plate("WORKPLACE  4 YEARS", -190, -60, 98), plate("BEDROOM  5–8 YEARS", -88, 60, 316), plate("PLACE OF A HOUSE  15 YEARS", 128, -60, 128), plate("FRAME  40 YEARS", 0, -60, 26)];
  const calendar = group(panel, stand.mesh(stuff({ key: "stand" })), ...tags);
  here.add(calendar);

  // --- Tokyo ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

  const tokyo = new T.Group();
  scene.add(tokyo);
  const uAge = { value: 0 };
  const cell = new Builder(); // 2.5 by 4 by 2.5 m, with one round window
  const [cw, cd, ch] = [2.46, 4, 2.5];
  cell.color = [0.68, 0.67, 0.62];
  cell.box([0, 0, 0], [cw, cd, ch]);
  mark(cell, 0, -1);
  const disc = (r, y, hue, z) => { const n = cell.a.length; cell.color = hue; cell.flat(Array.from({ length: 24 }, (_, i) => [r * Math.cos((TAU * i) / 24), 1.25 + r * Math.sin((TAU * i) / 24)]), [], ([x, zz]) => [x, -cd / 2 - y, zz], [0, -1, 0]); mark(cell, n, z); };
  disc(0.78, 0.05, [0.30, 0.30, 0.29], -1); disc(0.64, 0.08, [0.04, 0.05, 0.06], 5);
  const rooms = [];
  const cores = [[0, 0, 9], [15.4, 3, 8.5]];
  const nk = new Builder();
  const FOOT = 9;
  for (const [x, y, levels] of cores) {
    const tall = FOOT + levels * 2.68 + 7;
    nk.color = [0.24, 0.20, 0.17]; nk.box([x, y, 0], [6.4, 6.4, tall]);
    nk.color = [0.17, 0.14, 0.12]; const z = tall; nk.quad([x - 3.2, y - 3.2, z], [x + 3.2, y - 3.2, z], [x + 3.2, y + 3.2, z + 4.4], [x - 3.2, y + 3.2, z + 4.4]); nk.tri([x + 3.2, y - 3.2, z], [x + 3.2, y + 3.2, z], [x + 3.2, y + 3.2, z + 4.4]); nk.tri([x - 3.2, y + 3.2, z], [x - 3.2, y - 3.2, z], [x - 3.2, y + 3.2, z + 4.4]); nk.quad([x + 3.2, y + 3.2, z], [x - 3.2, y + 3.2, z], [x - 3.2, y + 3.2, z + 4.4], [x + 3.2, y + 3.2, z + 4.4]);
    for (let l = 0; l < levels * 2; l++) { const L = Math.floor(l / 2); const side = l % 2; for (let k = 0; k < 2; k++) for (const e of [-1, 1]) { // north and south, then east and west half a storey up
      const [px, py, t] = side ? [k ? 5.25 : -5.25, e * 1.95, k ? Math.PI / 2 : -Math.PI / 2] : [e * 1.95, k ? 5.25 : -5.25, k ? Math.PI : 0];
      rooms.push([x + px, y + py, FOOT + L * 2.68 + side * 1.34, t]); } }
  }
  nk.color = [0.30, 0.29, 0.27]; nk.box([7, 1.5, 0], [27, 15, FOOT - 1]); nk.color = [0.05, 0.06, 0.065]; nk.box([7, 1.5, 0.4], [27.2, 15.2, 3.2]);
  const order = rooms.map((r, i) => [r[2] + rnd(0, 1.2), i]).sort((a, b) => b[0] - a[0]);
  const leave = new Float32Array(rooms.length * 4);
  order.forEach(([, i], n) => leave.set([94.6 + (3.6 * n) / rooms.length, 0.9, rnd(), 0], i * 4));
  const uDay = { value: 0 };
  const boxes = flock(cell.geometry(), stuff({
    key: "nakagin", rough: 0.08, uniforms: { uAge }, head: "uniform float uAge;",
    color: "{ float drip = vnoise(vec2(q.x * 2.3 + vLocal.x, vLocal.z * 0.22)) * 0.6 + fbm(vLocal.xy * 0.4 + vLocal.z * 0.3) * 0.7; c *= mix(vec3(1.0), vec3(0.50, 0.43, 0.34) * (0.7 + 0.8 * drip), uAge * 0.92 * ss(0.25, 0.75, drip + 0.25)); if (vAux.z > 4.5 && vAux.z < 5.5) pane = 0.8 - 0.4 * uAge; }",
  }), rooms);
  const lifts_ = (mat) => { const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey?.() ?? ""]; mat.onBeforeCompile = (s, r) => { was?.call(mat, s, r); s.uniforms.uDay = uDay; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 leave; uniform float uDay;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float k = clamp((uDay - leave.x) / leave.y, 0.0, 1.0); transformed.z += 60.0 * k * k; if (k >= 1.0) transformed.z = -9000.0; }"); }; mat.customProgramCacheKey = () => `${key}leave`; return mat; };
  boxes.geometry.setAttribute("leave", new T.InstancedBufferAttribute(leave, 4));
  lifts_(boxes.material);
  boxes.customDepthMaterial = lifts_(new T.MeshDepthMaterial());
  boxes.frustumCulled = false;
  const ginza = new Builder();
  const GREYS = [[0.42, 0.41, 0.38], [0.34, 0.30, 0.26], [0.50, 0.48, 0.43], [0.29, 0.30, 0.31], [0.45, 0.36, 0.28]];
  for (let i = -9; i <= 9; i++) for (let j = -6; j <= 9; j++) { const [x, y] = [i * 27 + rnd(-2, 2), j * 27 + rnd(-2, 2)]; if (Math.abs(x - 7) < 32 && y > -90 && y < 24) continue; if (y < -20 && y > -52) continue; ginza.color = shade(GREYS[Math.floor(rnd() * 5)], rnd(0.8, 1.1)); const h = rnd(18, 42) + (rnd() < 0.08 ? 30 : 0); ginza.box([x, y, 0], [rnd(18, 23), rnd(18, 23), h]); ginza.color = [0.3, 0.3, 0.3]; ginza.box([x + rnd(-4, 4), y + rnd(-4, 4), h], [6, 5, 4]); mark(ginza, ginza.a.length - 96, -1); }
  const deckway = new Builder(); // the expressway in front
  deckway.color = [0.40, 0.40, 0.38]; deckway.box([0, -36, 7], [900, 17, 1.3]); for (const e of [-1, 1]) deckway.box([0, -36 + e * 8.3, 8.3], [900, 0.35, 1.1]); for (let x = -440; x < 440; x += 30) { deckway.box([x, -36, 0], [2.4, 3, 7]); deckway.box([x, -36, 5.6], [3, 15, 1.5]); }
  const jam = traffic(car({ long: 4.4 }), Array.from({ length: 70 }, (_, i) => { const y = [-41.5, -38, -34, -30.5][i % 4]; const [p, q] = [[-440, y, 8.35], [440, y, 8.35]]; return { from: y < -36 ? p : q, to: y < -36 ? q : p, speed: 15, phase: (i + rnd() * 0.6) / 70, tint: CARS[Math.floor(rnd() * 6)] }; }), { shade: 8.35 });
  const taxis = traffic(car({ long: 4.4 }), Array.from({ length: 30 }, (_, i) => { const y = [-16, -20][i % 2]; const [p, q] = [[-300, y, 0.1], [300, y, 0.1]]; return { from: i % 2 ? p : q, to: i % 2 ? q : p, speed: 8, phase: (i + rnd() * 0.5) / 30, tint: CARS[Math.floor(rnd() * 6)] }; }), { shade: 0.1 });
  const walkers = strollers(120, (r) => [r(-60, 80), r(-12.6, -8.6), 0.1], { seed: 21, tones: DRESS.dark, stride: 14, still: 0.2 });
  const street = ground({ key: "ginza", land: ["flags"], size: 900, z: 0.02, color: "c = vec3(0.105, 0.105, 0.108) * (0.8 + 0.4 * fbm(w * 0.1)); if (w.y > -13.0) c = flags(w, px, 0.9) * 0.75; float lane = line(w.y + 18.0, 200.0, 0.08, px) * step(fract(w.x / 9.0), 0.5); c = mix(c, vec3(0.55), lane);" });
  tokyo.add(boxes, nk.mesh(stuff({ key: "core", rough: 0.25, grime: 0.2 })), ginza.mesh(stuff({ key: "ginza", rough: 0.2, window: [2.7, 3.3, 1.9, 1.6], lit: 0.4, grime: 0.1 })), deckway.mesh(stuff({ key: "deckway", rough: 0.25, grime: 0.25 })), jam, taxis, walkers, street);

  sea.hide = [crowd, buyers, residents, inside, land, village, roads].filter((m) => m?.isObject3D);

  // --- the flight -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

  const polar = (r, a, z, c = A) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), z];
  const a0 = HERO.a;
  const shots = [
    [
      [0, -215, -575, 6, 30, -40, 88, 58],
      [6, -190, -530, 12, 20, -40, 96, 58],
      [12, -130, -440, 34, 10, -30, 100, 58],
    ],
    [
      [12, G - 5, -G - 17, 2 * G - 1, G + 2, -G, 2 * G + 0.5, 46],
      [15, G + 3, -G - 17, 2 * G + 1, G + 6, -G, 2 * G + 1, 47],
      [18, 1.5 * G, -G - 37, 2 * G + 4, 1.5 * G, -G, 2 * G + 1, 50],
      [21, 2 * G - 3, -G - 17, 2 * G + 2, 2 * G - 2, -G, 2 * G + 1, 47],
      [24, 2 * G + 6, -G - 17, 2 * G + 4, 2 * G + 0.5, -G, 2 * G + 1, 47],
    ],
    [
      [24, 170, -470, 120, 70, 60, 215, 56],
      [30, 90, -500, 190, 66, 60, 215, 56],
      [36, -30, -510, 270, 62, 60, 218, 56],
    ],
    [
      [36, ...polar(152, a0 - 0.32, 336), ...polar(108, a0, 330), 50],
      [40, ...polar(146, a0 - 0.26, 368), ...polar(106, a0, 366), 50],
      [44, ...polar(126, a0 - 0.16, 372), ...polar(98, a0, 368.2), 48],
      [48, ...polar(105.5, a0 - 0.012, 368.4), ...polar(92, a0 + 0.012, 367.5), 52],
    ],
    [
      [48, -196, -92, 34, -118, -26, 48, 54],
      [54, -96, -96, 104, -34, -24, 104, 54],
      [60, 22, -98, 140, 62, -22, 114, 52],
    ],
    [
      [60, 70, -470, 150, 14, 40, 178, 56],
      [77, 10, -430, 176, 2, 40, 186, 56],
    ],
    [
      [77, -236, -21.6, DECK + 2.7, -200, -22.4, DECK + 3.4, 64],
      [83, -200, -22.4, DECK + 2.9, -150, -21.6, DECK + 4.4, 64],
      [88, -170, -21.8, DECK + 4.2, -110, -23, DECK + 11, 64],
    ],
    [
      [88, -22, -47, 13, 5, 2, 21, 54],
      [94, -12, -50, 17, 7, 2, 23, 54],
      [99, 2, -52, 21, 8, 2, 23, 54],
    ],
    [
      [99, BACK[0] + 64, BACK[1] + 82, 7, BACK[0] - 12, BACK[1] + 4, 24, 58],
      [105, BACK[0] + 66, BACK[1] + 104, 13, BACK[0] - 14, BACK[1] + 4, 27, 58],
      [110, BACK[0] + 70, BACK[1] + 156, 34, BACK[0] - 12, BACK[1] - 8, 40, 58],
    ],
    [
      [110, -900, -760, 330, 900, 0, 150, 50],
      [116, -300, -1040, 480, 2500, 0, 90, 50],
      [122, 900, -1250, 620, 5200, 0, 20, 48],
    ],
  ];

  return flight({
    f, scene, sky, shots, water: sea,
    near: (t) => ((t >= 12 && t < 24) || (t >= 36 && t < 48) ? 0.5 : t >= 77 && t < 99 ? 0.6 : 3),
    orbit: { target: [0, 60, 150], radius: [90, 3200], start: [760, -2.1, 0.22], low: 4, fov: 50 },
    hours: [[0, 7.2], [12, 9], [12.1, 11], [24, 11.6], [24.1, 13], [36, 14.4], [36.1, 14.6], [48, 15.2], [48.1, 10], [60, 11.2], [60.1, 12.6], [77, 15.4], [77.1, 19.55], [88, 20.1], [88.1, 9.6], [99, 12.6], [99.1, 16.6], [110, 17.4], [110.1, 17.6], [122, 18.9]],
    declination: 17,
    haze: [[0, 4200], [12, 7000], [36, 9000], [48, 11000], [88, 9000], [88.1, 1500], [99, 1500], [99.1, 5000], [110, 5200], [110.1, 9000], [122, 11000]],
    exposure: [[0, 1.3], [12, 1.15], [77, 1.15], [77.1, 1.7], [88, 2.2], [88.1, 1.25], [99, 1.2], [99.1, 1.25], [110, 1.3], [122, 1.35]],
    bloom: [[0, 0.3], [77, 0.3], [77.1, 0.55], [88, 0.6], [88.1, 0.3], [122, 0.35]],
    light: { tint: 1.4, moon: 0.4 },
    each({ t, w, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const abroad = at(88, 99);
      here.visible = !abroad;
      tokyo.visible = abroad;
      uAge.value = abroad ? smooth(88.4, 94.6, t) : 0;
      uDay.value = t;
      if (abroad) { sky.focus.set(6, 0, 10); sky.reach = 70; return { shadows: true }; }
      raiseFrame(free ? 12 : t);
      knots.count = joints.length;
      knots.visible = free || t > 7.4;
      cutaway.visible = free || t > 9;
      uNow.value = free ? 1e9 : t;
      uYear.value = at(60, 77) ? Math.max(t - 60.6, 0) : free ? 5 + w * 0.05 : t > 77 ? 16.4 : 0.02 * t;
      uBusy.value = at(60, 77) ? 1 : 0.1;
      uDate.value = Math.min(uYear.value + 1, 16);
      calendar.visible = at(60, 77);
      const built = free || t >= 24;
      for (const m of [pods, near, offices, shops]) m.visible = built;
      for (const m of [crowd, buyers, residents, signs]) m.visible = free || t > 36;
      line.visible = at(110, 999) || !!free;
      outback.visible = free || t > 48;
      // cranes
      rigs.forEach((r, i) => {
        if (i === 0 && at(36, 48)) return;
        const c = round(r, w * (at(60, 77) ? 2 : 1));
        r.m.rotation.z = c.a;
        const above = r.base[2] + r.high;
        const rest_ = above - CH - 9;
        const z = rest_ + (Math.min(c.low, rest_) - rest_) * c.drop;
        hangs(i, [r.base[0] + c.r * Math.cos(c.a), r.base[1] + c.r * Math.sin(c.a), z], c.a + Math.PI / 2, above, c.loaded && built);
      });
      if (at(36, 48)) {
        const up = smooth(35, 40.6, t);
        const r = HERO.r + 15 * (1 - smooth(41.6, 45, t));
        const z = HERO.z + (1 - up) * -46 + 1.6 * smooth(39.6, 41, t) * (1 - smooth(43.6, 45.2, t));
        const free_ = smooth(45.6, 47.4, t);
        const a = HERO.a;
        rigs[0].m.rotation.z = a;
        const turn = a + Math.PI / 2 + 0.5 * (1 - smooth(36, 41.5, t)) * Math.sin(t * 0.9);
        hangs(0, polar(r, a, z), turn, H + 0.5 + roof.high, true, guest);
        put(hooks, 0, [...polar(r, a, z + CH + 9 * free_)], turn);
      } else put(guest, 0, t > 45 || free ? polar(HERO.r, HERO.a, HERO.z) : GONE, HERO.a + Math.PI / 2);
      travellers.forEach(({ m, i }) => {
        const x = at(77, 88) ? -108 + i * 210 - (t - 77) * 5 : (i ? 120 : -130) + 95 * Math.sin(w * 0.13 + i * 2);
        m.position.x = x;
        const n = rigs.length + i;
        const y = -G / 2 + 7 * Math.sin(w * 0.21 + i);
        hangs(n, [x, y, 4 * G - 5 + 4 * Math.sin(w * 0.3 + i)], Math.PI / 2, 4 * G + 15, built);
      });
      for (const m of [ropes, hooks, freight, guest]) m.instanceMatrix.needsUpdate = true;
      air.uCloud.value = at(77, 88) ? 0.5 : 0.42;
      const c = at(0, 12) ? [-120, -120, 60] : at(12, 24) ? [60, -40, 88] : at(36, 48) ? polar(96, a0, 360) : at(48, 60) ? [-40, -30, 90] : at(77, 88) ? [-120, -22, DECK] : at(99, 110) ? [BACK[0], BACK[1] + 40, 20] : at(110, 999) ? [600, 0, 100] : [0, 60, 160];
      sky.focus.set(...c);
      sky.reach = at(12, 24) ? 60 : at(36, 48) ? 60 : at(48, 60) ? 170 : at(77, 88) ? 130 : at(99, 110) ? 170 : at(110, 999) ? 1300 : 460;
      return { shadows: true };
    },
  });
}
