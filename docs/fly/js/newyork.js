// New York: Manhattan's buildings from the city's own survey, its shores, piers,
// ships, one bridge and one statue. The plans are made by scripts/cities.py.

import { Builder, TAU, dice } from "./build.js";
import { T } from "./kit.js";
import { city, land, read, walls } from "./city.js";

/** Every building as {rings, height, lean, seed}, small ones too, less those `skip` names. */
export function buildings(plan, skip = () => false, at = [0, 0]) {
  const q = 1 / plan.quarter;
  const v = new Int16Array(Uint8Array.from(atob(plan.houses), (c) => c.charCodeAt(0)).buffer);
  const out = [];
  for (let i = 0; i < v.length; i += 7) {
    const [x, y, w, d, height, turn, seed] = [v[i] * q, v[i + 1] * q, (v[i + 2] * q) / 2, (v[i + 3] * q) / 2, v[i + 4] * q, v[i + 5] / 1e4, v[i + 6] / 32768];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    out.push({ height, lean: 0, seed, rings: [[[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c])] });
  }
  out.push(...read(plan));
  if (at[0] || at[1]) for (const o of out) o.rings = o.rings.map((r) => r.map(([x, y]) => [x + at[0], y + at[1]]));
  return out.filter((o) => {
    const r = o.rings[0];
    return !skip(r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length, o);
  });
}

// brownstone, brick, limestone and terracotta
export const PAINT = {
  1908: [[0.36, 0.19, 0.13], [0.42, 0.24, 0.16], [0.50, 0.44, 0.35], [0.30, 0.18, 0.13], [0.46, 0.30, 0.20], [0.33, 0.27, 0.22], [0.54, 0.49, 0.40], [0.38, 0.22, 0.17]],
  1960: [[0.40, 0.26, 0.19], [0.46, 0.38, 0.30], [0.52, 0.48, 0.41], [0.33, 0.21, 0.16], [0.47, 0.33, 0.24], [0.37, 0.34, 0.30], [0.56, 0.53, 0.47], [0.42, 0.27, 0.20]],
};
export const town = (list, { paint = PAINT[1908], facade = [2.7, 3.7, 0.42, 0.55], lit = 0.3, tile = 700, base = 2.5, uniforms, light, head } = {}) =>
  city(list, walls({ paint, facade, litShare: lit, roof: [0.15, 0.135, 0.12], uniforms, light, head }), { base, tile });

export const shores = (plan, material, at = [0, 0]) => {
  const g = land(plan, material, { top: 2.5, foot: -2 });
  g.position.set(at[0], at[1], 0);
  return g;
};

/** Piers with sheds, at right angles to the line from p to q. */
export function piers(b, p, q, { every = 82, long = 210, wide = 26, seed = 3, side = 1, tones = [[0.30, 0.33, 0.28], [0.36, 0.22, 0.17], [0.32, 0.30, 0.26]], bare = 0.15 } = {}) {
  const rnd = dice(seed);
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const l = Math.hypot(dx, dy);
  const turn = Math.atan2(dy, dx);
  const slips = [];
  for (let u = every / 2; u < l; u += every * rnd(0.92, 1.1)) {
    const n = long * rnd(0.8, 1.1);
    const at = (a, v) => [p[0] + ((u + a) * dx) / l - (side * v * dy) / l, p[1] + ((u + a) * dy) / l + (side * v * dx) / l];
    b.color = [0.17, 0.145, 0.12];
    b.box([...at(0, n / 2 - 3), -1.5], [wide + 6, n + 6, 3.6], turn);
    slips.push([...at(every / 2, n * 0.52), turn + (side * Math.PI) / 2, rnd()]);
    if (rnd() < bare) continue;
    const h = rnd(8, 12);
    b.color = tones[Math.floor(rnd() * tones.length)];
    b.box([...at(0, n / 2), 2.1], [wide, n - 5, h], turn);
    b.color = [0.23, 0.22, 0.20];
    const e = [-wide / 2 - 0.6, 0, wide / 2 + 0.6].map((a) => [at(a, 2), at(a, n - 3)]);
    const [z0, z1] = [2.1 + h, 2.1 + h + 3.4];
    b.quad([...e[0][1], z0], [...e[0][0], z0], [...e[1][0], z1], [...e[1][1], z1]);
    b.quad([...e[2][0], z0], [...e[2][1], z0], [...e[1][1], z1], [...e[1][0], z1]);
    b.quad([...e[0][0], z0], [...e[2][0], z0], [...e[1][0], z1], [...e[1][0], z1]);
    b.quad([...e[2][1], z0], [...e[0][1], z0], [...e[1][1], z1], [...e[1][1], z1]);
    b.color = [0.52, 0.49, 0.42];
    b.box([...at(0, n - 1.5), 2.1], [wide + 2, 3, h + 5], turn);
  }
  return slips;
}

/** A steamer along x, its waterline at z = 0. */
export function steamer({ long = 120, hull = [0.05, 0.05, 0.055], red = [0.34, 0.09, 0.05], stack = [0.55, 0.30, 0.12], stacks = 2, decks = 2 } = {}) {
  const b = new Builder();
  const [L, W, H] = [long / 2, long * 0.055, long * 0.075];
  const half = [[-L, 0.35], [-L * 0.86, 0.86], [-L * 0.5, 1], [L * 0.45, 1], [L * 0.8, 0.62], [L, 0.03]];
  const ring = [...half.map(([x, w]) => [x, -w * W]), ...[...half].reverse().map(([x, w]) => [x, w * W])];
  const band = (z0, z1, k0, k1, tone) => { b.color = tone; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; b.quad([p[0], p[1] * k0, z0], [q[0], q[1] * k0, z0], [q[0], q[1] * k1, z1], [p[0], p[1] * k1, z1]); }); };
  band(-1.5, H * 0.18, 0.9, 0.95, red);
  band(H * 0.18, H, 0.95, 1, hull);
  b.color = [0.40, 0.31, 0.20];
  b.flat(ring, [], (p) => [...p, H], [0, 0, 1]);
  for (let i = 0; i < decks; i++) {
    b.color = [0.70, 0.68, 0.62];
    b.box([-L * 0.04, 0, H + i * 2.8], [long * (0.58 - 0.09 * i), W * (1.72 - 0.2 * i), 2.5]);
    b.color = [0.10, 0.11, 0.12];
    b.box([-L * 0.04, 0, H + i * 2.8 + 1.0], [long * (0.575 - 0.09 * i), W * (1.72 - 0.2 * i) + 0.1, 0.8]);
  }
  const top = H + decks * 2.8;
  for (let i = 0; i < stacks; i++) {
    const x = long * 0.12 * (i - (stacks - 1) / 2) - L * 0.05;
    b.color = stack;
    b.tube([[x, 0, top - 1], [x - long * 0.012, 0, top + long * 0.085]], long * 0.017, 14);
    b.color = [0.03, 0.03, 0.03];
    b.tube([[x - long * 0.012, 0, top + long * 0.083], [x - long * 0.014, 0, top + long * 0.105]], long * 0.0174, 14);
  }
  b.color = [0.30, 0.22, 0.13];
  for (const x of [-L * 0.72, L * 0.66]) b.tube([[x, 0, H - 1], [x - long * 0.01, 0, H + long * 0.2]], (t) => long * 0.0035 * (1.2 - 0.6 * t), 6);
  return b.geometry();
}

/** The Brooklyn Bridge, from its middle. */
export function bridge(b, [x, y], [ux, uy], { span = 486, side = 284, high = 84, deck = 41, stone = [0.40, 0.34, 0.27] } = {}) {
  const at = (u, v, z) => [x + ux * u - uy * v, y + uy * u + ux * v, z];
  const turn = Math.atan2(uy, ux);
  for (const s of [-1, 1]) {
    const u = (s * span) / 2;
    b.color = stone;
    b.box(at(u, 0, -2), [18, 43, 12], turn);
    for (const v of [-17, 0, 17]) b.box(at(u, v, 10), [13, v ? 7.5 : 6, 58], turn);
    for (const v of [-8.5, 8.5]) { // the pointed arches
      for (const e of [-1, 1]) b.beam(at(u, v + e * 6, 60), at(u, v, 74), 13, 5, [ux, uy, 0]);
    }
    b.box(at(u, 0, 71), [13, 42, 9], turn);
    b.box(at(u, 0, 80), [15, 44, 4], turn);
    b.box(at(s * (span / 2 + side), 0, 0), [38, 34, 27], turn);
    for (let k = 0; k < 9; k++) b.box(at(s * (span / 2 + side + 32 + k * 36), 0, 0), [10, 25, 25 - k * 2.6], turn);
  }
  const E = span / 2 + side;
  const road = (u) => { const a = Math.abs(u); return a < span / 2 ? deck - 5 * (a / (span / 2)) ** 2 : 36 - (9 * (a - span / 2)) / side; };
  const rope = (u) => { const a = Math.abs(u); return a < span / 2 ? deck + 3 + (high - deck - 3) * (a / (span / 2)) ** 2 : high - ((high - 27) * (a - span / 2)) / side; };
  b.color = [0.20, 0.17, 0.14];
  const n = 48;
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((k) => -E + (2 * E * k) / n);
    b.beam(at(p, 0, road(p)), at(q, 0, road(q)), 26, 1.2);
    for (const v of [-13, -4, 4, 13]) { b.beam(at(p, v, road(p) + 4.5), at(q, v, road(q) + 4.5), 0.7, 0.7, [0, 0, 1], false); b.beam(at(p, v, road(p) + 0.5), at(q, v, road(q) + 4.5), 0.4, 0.4, [0, 0, 1], false); }
    for (const v of [-13, -4, 4, 13]) { b.beam(at(p, v, rope(p)), at(q, v, rope(q)), 0.8, 0.8, [0, 0, 1], false); b.beam(at(p, v, road(p)), at(p, v, rope(p)), 0.22, 0.22, [ux, uy, 0], false); }
  }
  for (let k = 1; k <= 8; k++) {
    b.color = [0.20, 0.17, 0.14];
    const [u0, u1] = [E + 0, E + 320].map((u) => u);
    if (k === 1) for (const s of [-1, 1]) b.beam(at(s * u0, 0, 27), at(s * u1, 0, 3), 26, 1.4);
  }
}

/** Bartholdi's Liberty, `high` metres from her feet to the torch, facing along `turn`. */
export function liberty(b, [x, y, z], high, turn = 0, tone = [0.27, 0.42, 0.36], gold = [0.85, 0.62, 0.22]) {
  const k = high / 46;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = ([u, v, w]) => [x + k * (c * u - s * v), y + k * (s * u + c * v), z + k * w];
  b.color = tone;
  // the robe in folds
  const rows = [[0, 5.6, 5.2], [4, 4.9, 4.7], [12, 4.5, 4.4], [19, 4.0, 4.2], [24, 3.5, 3.9], [28, 3.3, 4.2], [31, 2.9, 4.1], [32.6, 1.5, 1.7]];
  const n = 40;
  const ring = rows.map(([w, a, d], j) => Array.from({ length: n }, (_, i) => { const t = (TAU * i) / n; const f = 1 + (j < 6 ? 0.075 : 0.02) * Math.sin(11 * t + w * 0.16) + 0.03 * Math.sin(5 * t - w * 0.3); return at([a * f * Math.cos(t), d * f * Math.sin(t), w]); }));
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) b.quad(ring[j][i], ring[j][(i + 1) % n], ring[j + 1][(i + 1) % n], ring[j + 1][i]);
  const part = (pts, r, sides = 10) => b.tube(pts.map(at), (t) => k * (Array.isArray(r) ? r[0] + (r[1] - r[0]) * t : r), sides);
  part([[0, 0, 32], [0.2, 0, 34.4]], [1.15, 1.0]); // neck
  b.lathe([[0, 0], [1.25, 0.6], [1.6, 1.8], [1.55, 3.0], [1.0, 4.1], [0, 4.5]].map(([r, h]) => [r * k, h * k]), at([0.25, 0, 33.4]), 14);
  part([[0, -3.2, 30.4], [0.4, -4.9, 34.5], [0.2, -4.2, 38.5], [0.2, -3.9, 42]], [1.25, 0.75]); // the arm with the torch
  part([[0.2, -3.9, 40.8], [0.2, -3.9, 43.2]], [0.35, 0.9]);
  part([[0, 3.3, 30], [0.8, 4.5, 26.5], [3.3, 3.2, 25.6]], [1.2, 0.8]); // the arm with the tablet
  b.beam(at([2.6, 3.9, 23.6]), at([3.4, 3.1, 30.2]), 0.9 * k, 3.6 * k, [c, s, 0]);
  for (let i = 0; i < 7; i++) { const a = (-0.78 + (1.56 * i) / 6) * 1.25; part([[0.3, 1.5 * Math.sin(a), 36.3 + 1.2 * Math.cos(a)], [0.5, 4.2 * Math.sin(a), 36.3 + 4.2 * Math.cos(a)]], [0.26, 0.04], 5); }
  b.color = gold;
  b.lathe([[0.5, 0], [0.95, 0.9], [0.5, 2.1], [0, 3]].map(([r, h]) => [r * k, h * k]), at([0.2, -3.9, 43]), 8);
}

// Midtown's grid runs twenty-nine degrees off north. `a` counts along the streets from
// Sixth Avenue and 42nd Street, `b` up the avenues.
const [GC, GS] = [Math.cos((29 * Math.PI) / 180), Math.sin((29 * Math.PI) / 180)];
export const GRID = (-29 * Math.PI) / 180;
export const midtown = (a, b) => [a * GC + b * GS, b * GC - a * GS];
export const AVENUES = [-1071, -796, -522, -248, 26, 338, 492, 804, 960, 1176];

/** The four towers the plan of Midtown leaves out, as they stood in 1960. */
export function towers(b, z = 2.5) {
  const up = (a, c) => (da, dc, [w, d], z0, z1) => b.box([...midtown(a + da, c + dc), z + z0], [w, d, z1 - z0], GRID);
  const LIME = [0.56, 0.53, 0.47];
  let t = up(225, -665); // the Empire State Building
  b.color = LIME;
  for (const [w, d, z0, z1] of [[129, 57, 0, 24], [106, 52, 24, 76], [90, 47, 76, 98], [76, 41, 98, 288], [66, 36, 288, 304], [50, 30, 304, 321]]) t(0, 0, [w, d], z0, z1);
  for (const s of [-1, 1]) t(s * 31, 0, [16, 45], 98, 262);
  const [ex, ey] = midtown(225, -665);
  b.color = [0.50, 0.51, 0.51];
  b.lathe([[9, 321], [8, 326], [6, 328], [5.4, 362], [6.6, 364], [6.2, 370], [3.4, 378], [1.2, 381], [0.9, 412], [0.35, 414], [0.2, 443], [0, 443.4]], [ex, ey, z], 16);
  for (let i = 0; i < 4; i++) { const r = GRID + (Math.PI / 2) * (i + 0.5); b.box([ex + 6 * Math.cos(r), ey + 6 * Math.sin(r), z + 321], [7, 1.6, 34], r); }
  t = up(849, 64); // the Chrysler Building
  b.color = [0.55, 0.54, 0.52];
  for (const [w, d, z0, z1] of [[61, 61, 0, 60], [52, 46, 60, 90], [42, 42, 90, 118], [33, 33, 118, 214]]) t(0, 0, [w, d], z0, z1);
  b.color = [0.30, 0.29, 0.28];
  for (const s of [-1, 1]) for (const e of [-1, 1]) t(s * 15, e * 15, [5, 5], 118, 210);
  const [cx, cy] = midtown(849, 64);
  const steps = [[14.6, 214], [13.2, 226], [11.4, 238], [9.2, 250], [6.8, 261], [4.4, 271], [2.4, 280]];
  steps.forEach(([w, h], i) => {
    const next = steps[i + 1]?.[1] ?? 287;
    b.color = [0.58, 0.60, 0.61];
    b.box([cx, cy, z + h - 4], [w * 1.72, w * 1.72, next - h + 4], GRID);
    for (let k = 0; k < 4; k++) { // an arch of steel on each side, with its lights
      const r = GRID + (k * Math.PI) / 2;
      const at = (u, v, o) => [cx + (w * 0.86 + o) * Math.cos(r) - u * Math.sin(r), cy + (w * 0.86 + o) * Math.sin(r) + u * Math.cos(r), z + v];
      const arch = Array.from({ length: 13 }, (_, j) => { const q = (Math.PI * j) / 12; return [w * 0.98 * Math.cos(q), h - 6 + (next - h + 9) * Math.sin(q)]; });
      b.color = [0.62, 0.64, 0.65];
      b.flat(arch, [], ([u, v]) => at(u, v, 1.2), [Math.cos(r), Math.sin(r), 0], () => [0, 0, -1, 0]);
      b.color = [0.06, 0.06, 0.07];
      for (let j = 1; j < 6; j++) { const q = (Math.PI * j) / 6; const [u, v] = [w * 0.72 * Math.cos(q), h - 6 + (next - h + 9) * 0.72 * Math.sin(q)]; b.tri(at(u - 1.1, v - 1.4, 1.3), at(u + 1.1, v - 1.4, 1.3), at(u, v + 1.8, 1.3), Array(3).fill([0, 0, -2, 0])); }
    }
  });
  b.color = [0.58, 0.60, 0.61];
  b.lathe([[2, 284], [1.2, 296], [0.4, 319], [0, 319.4]], [cx, cy, z], 8);
  t = up(131, 621); // the RCA Building
  b.color = [0.55, 0.52, 0.46];
  for (const [w, d, z0, z1] of [[164, 42, 0, 40], [100, 30, 40, 259], [118, 24, 40, 222], [134, 18, 40, 176], [84, 38, 40, 206], [70, 42, 40, 150]]) t(0, 0, [w, d], z0, z1);
  t = up(520, -1429); // the Metropolitan Life tower
  b.color = [0.60, 0.57, 0.50];
  for (const [w, d, z0, z1] of [[26, 23, 0, 150], [29, 26, 118, 122], [29, 26, 146, 150], [21, 18, 150, 163]]) t(0, 0, [w, d], z0, z1);
  const [mx, my] = midtown(520, -1429);
  b.color = [0.36, 0.38, 0.36];
  b.prism([[-11, -10], [11, -10], [11, 10], [-11, 10]].map(([u, v]) => { const [p, q] = midtown(520 + u, -1429 + v); return [p, q]; }), z + 163, z + 198, { top: 0.24, about: [mx, my] });
  b.lathe([[3, 198], [3, 206], [1, 211], [0, 213]], [mx, my, z], 8);
}
