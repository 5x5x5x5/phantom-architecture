// New York: Manhattan's buildings from the city's own survey, its shores, piers,
// ships, one bridge and one statue. The plans are made by scripts/cities.py.

import { Builder, TAU, dice } from "./build.js";
import { T, flock, ground, shade, stuff, traffic } from "./kit.js";
import { city, land, read, walls } from "./city.js";

export const BASE = 2.5; // the streets, above the water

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
    b.beam(at(p, 0, road(p)), at(q, 0, road(q)), 26, 1.2, [-uy, ux, 0]);
    for (const v of [-13, -4, 4, 13]) { b.beam(at(p, v, road(p) + 4.5), at(q, v, road(q) + 4.5), 0.7, 0.7, [0, 0, 1], false); b.beam(at(p, v, road(p) + 0.5), at(q, v, road(q) + 4.5), 0.4, 0.4, [0, 0, 1], false); }
    for (const v of [-13, -4, 4, 13]) { b.beam(at(p, v, rope(p)), at(q, v, rope(q)), 0.8, 0.8, [0, 0, 1], false); b.beam(at(p, v, road(p)), at(p, v, rope(p)), 0.22, 0.22, [ux, uy, 0], false); }
  }
  for (let k = 1; k <= 8; k++) {
    b.color = [0.20, 0.17, 0.14];
    const [u0, u1] = [E + 0, E + 320].map((u) => u);
    if (k === 1) for (const s of [-1, 1]) b.beam(at(s * u0, 0, 27), at(s * u1, 0, 3), 26, 1.4, [-uy, ux, 0]);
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

/** Lower Manhattan's shore: Brooklyn Bridge, Liberty on her island and the piers. The numbers are
 *  metres from the blocks later cleared for the World Trade Center, which stand at `at`. */
export function harbour(b, at = [0, 0]) {
  const o = ([x, y]) => [x + at[0], y + at[1]];
  const isle = o([-2677, -2499]);
  bridge(b, o([1340, -622]), [0.652, -0.758]);
  liberty(b, [...isle, 49], 46, -0.7);
  b.color = [0.50, 0.44, 0.35];
  b.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [isle[0] + 14 * u, isle[1] + 14 * v]), 20, 49, { top: 0.72, about: isle });
  b.lathe([[52, 3], [48, 20], [0, 20]], [...isle, 0], 11);
  const west = [[-395, -640], [-335, -290], [-117, 245], [-52, 610], [30, 1500], [150, 2400]].map(o);
  const slips = [];
  for (let i = 0; i + 1 < west.length; i++) slips.push(...piers(b, west[i + 1], west[i], { side: -1, seed: 5 + i, long: i < 1 ? 150 : 210 }));
  slips.push(...piers(b, o([760, -900]), o([1090, -560]), { side: -1, seed: 31, long: 130, every: 74 }));
  slips.push(...piers(b, o([1230, -430]), o([2350, 40]), { side: -1, seed: 33, long: 120, every: 78 }));
  return slips;
}

const DOWN = -0.226; // the streets there run thirteen degrees off north
const down = (x, y) => [x * Math.cos(DOWN) - y * Math.sin(DOWN), x * Math.sin(DOWN) + y * Math.cos(DOWN)];

/** The Singer Tower and Trinity Church, which the survey no longer has or draws only as walls. */
export function singer(b, at = [0, 0]) {
  const [sx, sy] = [at[0] + 221, at[1] - 222];
  b.color = [0.46, 0.21, 0.13];
  b.box([sx - 14, sy - 4, BASE], [56, 38, 58], DOWN);
  b.color = [0.50, 0.23, 0.14];
  b.box([sx, sy, BASE + 58], [20, 20, 92], DOWN);
  b.color = [0.62, 0.55, 0.43];
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = down(u * 9.2, v * 9.2); b.box([sx + x, sy + y, BASE + 58], [3, 3, 93], DOWN); }
  b.box([sx, sy, BASE + 148], [23, 23, 3], DOWN);
  b.color = [0.22, 0.33, 0.28];
  b.lathe([[12.6, 151], [13, 156], [12, 163], [8.6, 168.5], [5, 170], [4.4, 178], [3.4, 180], [0.4, 184], [0, 190]], [sx, sy, BASE], 8, { from: DOWN + TAU / 16, to: DOWN + TAU / 16 + TAU });
  const [tx, ty] = [at[0] + 47, at[1] - 403];
  b.color = [0.27, 0.17, 0.12];
  b.box([tx, ty, BASE], [44, 24, 19], DOWN + Math.PI);
  b.box([tx + 26, ty - 6, BASE], [10, 10, 40], DOWN);
  b.lathe([[5.6, 40], [0, 84]], [tx + 26, ty - 6, BASE], 8);
}

/** Six towers downtown with tops that the survey gives as flat, as they stood in 1960; the
 *  numbers are metres from Times Square, as in the plan of Midtown. */
export function spires(b, z = 2.5) {
  const up = (x, y, turn) => ([w, d], z0, z1, u = 0, v = 0) => b.box([x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn), z + z0], [w, d, z1 - z0], turn);
  const roof = (x, y, turn, [w, d], z0, z1, top = 0.04) => b.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const [p, q] = [(u * w) / 2, (v * d) / 2]; return [x + p * Math.cos(turn) - q * Math.sin(turn), y + p * Math.sin(turn) + q * Math.cos(turn)]; }), z + z0, z + z1, { top, about: [x, y] });
  const COPPER = [0.25, 0.37, 0.31];
  let t = up(-2013, -4702, -0.542); // the Woolworth Building
  b.color = [0.60, 0.58, 0.52];
  t([59, 44], 0, 112);
  t([26, 27], 112, 178, -14);
  t([21, 22], 178, 204, -14);
  for (const e of [-1, 1]) for (const f of [-1, 1]) t([3.6, 3.6], 178, 216, -14 + e * 11, f * 11.5);
  b.color = COPPER;
  roof(-2013 - 14 * Math.cos(0.542), -4702 + 14 * Math.sin(0.542), -0.542, [21, 22], 204, 236, 0.16);
  b.lathe([[1.8, 234], [1.3, 238], [0, 241]], [-2013 - 14 * Math.cos(0.542), -4702 + 14 * Math.sin(0.542), z], 8);
  t = up(-2136, -5305, -0.665); // 40 Wall Street
  b.color = [0.56, 0.52, 0.44];
  for (const [w, d, z0, z1] of [[66, 56, 0, 78], [54, 48, 78, 106], [44, 40, 106, 134], [33, 33, 134, 214], [27, 27, 214, 230]]) t([w, d], z0, z1);
  b.color = COPPER;
  roof(-2136, -5305, -0.665, [27, 27], 230, 262, 0.12);
  b.lathe([[1.6, 260], [1.2, 270], [0.3, 283], [0, 283.4]], [-2136, -5305, z], 8);
  t = up(-1961, -5367, 0.885); // 70 Pine Street
  b.color = [0.52, 0.45, 0.35];
  for (const [w, d, z0, z1] of [[38, 74, 0, 82], [36, 58, 82, 118], [33, 44, 118, 150], [29, 32, 150, 226], [24, 25, 226, 240], [17, 17, 240, 251], [11, 11, 251, 259]]) t([w, d], z0, z1);
  b.lathe([[4, 259], [3, 266], [0.9, 268], [0.5, 288], [0, 290]], [-1961, -5367, z], 8);
  t = up(-2115, -5472, 0.152); // 20 Exchange Place
  b.color = [0.57, 0.54, 0.47];
  for (const [w, d, z0, z1] of [[62, 44, 0, 74], [44, 40, 74, 98], [29, 29, 98, 206], [24, 24, 206, 217], [17, 17, 217, 226]]) t([w, d], z0, z1);
  t = up(-1616, -4646, 0.953); // the Municipal Building
  b.color = [0.58, 0.55, 0.48];
  t([112, 24], 0, 124, 0, -12);
  for (const e of [-1, 1]) t([30, 44], 0, 124, e * 41, 4);
  t([24, 24], 124, 140, 0, -8);
  const [mx, my] = [-1616 + 8 * Math.sin(0.953), -4646 - 8 * Math.cos(0.953)];
  b.lathe([[10, 140], [10, 153], [11, 154], [6.5, 155], [6.5, 164], [7, 165], [2.6, 168], [2.2, 172], [0, 177]], [mx, my, z], 16);
  t = up(-2219, -5238, -0.669); // the Bankers Trust Company
  b.color = [0.60, 0.57, 0.50];
  t([52, 57], 0, 96);
  t([30, 30], 96, 134, -8, 8);
  roof(-2219 - 8 * Math.cos(0.669) + 8 * Math.sin(0.669), -5238 + 8 * Math.sin(0.669) + 8 * Math.cos(0.669), -0.669, [28, 28], 134, 164, 0.1);
}

/** A steel suspension bridge from its middle: two towers, the cables and a deck out to the land. */
export function span(b, [x, y], [ux, uy], { main = 450, side = 221, high = 102, deck = 41, wide = 36, tone = [0.27, 0.32, 0.35] } = {}) {
  const at = (u, v, z) => [x + ux * u - uy * v, y + uy * u + ux * v, z];
  const turn = Math.atan2(uy, ux);
  const [h, E] = [main / 2, main / 2 + side];
  b.color = tone;
  for (const s of [-1, 1]) {
    b.color = [0.42, 0.38, 0.32];
    b.box(at(s * h, 0, -2), [16, wide + 12, 10], turn);
    b.box(at(s * E, 0, 0), [44, wide, deck - 7], turn);
    b.color = tone;
    for (const v of [-1, 1]) b.box(at(s * h, (v * wide) / 2, 8), [7, 5, high - 8], turn);
    for (const z of [deck + 14, high - 6]) b.box(at(s * h, 0, z), [5, wide, 6], turn);
    for (const v of [-1, 1]) for (const [p, q] of [[deck + 20, high - 6]]) b.beam(at(s * h, (-v * wide) / 2, p), at(s * h, (v * wide) / 2, q), 2.4, 2.4, [ux, uy, 0]);
    b.beam(at(s * E, 0, deck - 6), at(s * (E + 520), 0, 5), wide * 0.8, 3, [-uy, ux, 0]); // down to the streets
  }
  const rope = (u) => { const a = Math.abs(u); return a < h ? deck + 5 + (high - deck - 5) * (a / h) ** 2 : high - ((high - deck + 4) * (a - h)) / side; };
  const n = 36;
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((k) => -E + (2 * E * k) / n);
    b.beam(at(p, 0, deck - 4), at(q, 0, deck - 4), wide, 1.4, [-uy, ux, 0]);
    for (const v of [-0.5, 0.5]) {
      b.beam(at(p, v * wide, deck + 1), at(q, v * wide, deck + 1), 0.8, 6, [0, 0, 1], false);
      b.beam(at(p, v * wide, rope(p)), at(q, v * wide, rope(q)), 0.9, 0.9, [0, 0, 1], false);
      b.beam(at(p, v * wide, deck), at(p, v * wide, rope(p)), 0.3, 0.3, [ux, uy, 0], false);
    }
  }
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

const SPARKLE = "{ float lv = exp2(ceil(log2(max(px * 2.6, 1.0)))); lit = mix(lit, lit * (hash1(floor(q / lv) + N.xy * 7.0) > 0.7 ? 2.8 : 0.2), ss(1.0, 2.6, px)); }"; // windows too small to see one by one

/** Midtown and what lies round it in 1960, all but what is added to `scene` by hand. The strings
 *  are GLSL let into each material: a flight can put snow on it, or show it by its heat.
 *  `known` says where there is another plan, and no blocks need to be made up. */
export function midtown1960(scene, plan, rnd, { uniforms = {}, head = "", light = "", wall = "", cap = "", tall = "", plain = "", earth = "", dock = "", hull = "", snow = "0.0", white = "0.0", lit: lamps = 1, known = () => false } = {}) {
  const skin = walls({
    paint: PAINT[1960], facade: [3.0, 3.7, 0.46, 0.55], litShare: 0.17 * lamps, roof: [0.15, 0.14, 0.125], uniforms, head, light, cap,
    extra: `{ float lv = exp2(ceil(log2(max(max(w.x, w.y) * 1.6, 1.0)))); lit = mix(lit, lit * (hash1(floor(q / lv) + floor(vAux.z * 977.0)) > 0.8 ? 4.4 : 0.15), blur); } ${wall}`,
  });
  const four = new Builder();
  towers(four, BASE);
  scene.add(four.mesh(stuff({ key: "towers", window: [2.9, 3.7, 1.3, 2.3], lit: 0.34 * lamps, rough: 0.12, foot: BASE, uniforms, head, light, color: `${SPARKLE} ${tall}` })));

  // the rest of the city across the rivers, as plain blocks
  const rings = plan.land.map((r) => r.map((q) => Array.from({ length: q.length / 2 }, (_, i) => [q[2 * i], q[2 * i + 1]])));
  const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const dry = (x, y) => rings.some(([o, ...h]) => inside(x, y, o) && !h.some((q) => inside(x, y, q)));
  const blocks = [];
  const west = [];
  for (let i = 0; i < 26000 && blocks.length + west.length < 7600; i++) {
    const [x, y] = [rnd(-7600, 5000), rnd(-9000, 4500)];
    if ((x > -2330 && x < 2500 && y > -2430 && y < 2200) || !dry(x, y) || known(x, y)) continue;
    const [a, b] = [x * 0.8746 - y * 0.4848, x * 0.4848 + y * 0.8746];
    if (a > -490 && a < 320 && b > 1385) continue; // the park
    const isle = Math.abs(a - 60) < 1500 && y > 0;
    const south = y < -4200 && Math.hypot(x + 2400, y + 5400) < 900;
    (x < -3000 ? west : blocks).push([x, y, BASE, isle ? GRID : x < -3000 ? 0.35 : -0.6, rnd(26, 60), south ? rnd(40, 190) : isle ? rnd(18, 48) : rnd(8, 22)]);
  }
  const cube = new Builder();
  cube.color = [1, 1, 1];
  cube.box([0, 0, 0], [1, 0.62, 1]);
  const far = stuff({ key: "far", window: [3.2, 3.7, 1.3, 2.0], lit: 0.3 * lamps, rough: 0.2, uniforms, head, light, snow, color: `${SPARKLE} ${plain}` });
  const outskirts = [];
  for (const list of [blocks, west]) { const m = flock(cube.geometry(), far, list, () => shade(PAINT[1960][Math.floor(rnd() * 8)], rnd(0.7, 1))); m.castShadow = false; scene.add(m); outskirts.push(m); }

  const paving = /* glsl */ `
    vec2 g_ = vec2(w.x * 0.87462 - w.y * 0.48481, w.x * 0.48481 + w.y * 0.87462); float isle = ss(-2100.0, -2060.0, g_.x) * ss(2000.0, 1960.0, g_.x);
    c = mix(vec3(0.235, 0.23, 0.22), vec3(0.20, 0.195, 0.185), vnoise(w * 0.07)) * (0.86 + 0.28 * vnoise(w * 1.1));
    { float st = 1e3; if (g_.y > -60.0) { float k = max(floor((g_.y - 26.0) / 79.8 + 0.5), 0.0); st = abs(g_.y - 26.0 - 79.8 * k) - (k < 0.5 || abs(k - 15.0) < 0.5 ? 9.0 : 4.6); } else if (g_.y > -560.0) { float k = floor((g_.y + 64.0) / 78.6 + 0.5); st = abs(g_.y + 64.0 - 78.6 * k) - 4.6; } else { float k = floor((g_.y + 535.0) / 81.5 + 0.5); st = abs(g_.y + 535.0 - 81.5 * k) - (abs(k + 1.0) < 0.5 ? 9.0 : 4.6); }
      float av = 1e3; ${AVENUES.map((a) => `av = min(av, abs(g_.x - ${a.toFixed(1)}));`).join(" ")} av -= 9.4;
      float road = clamp(0.5 - min(st, av) / max(px, 0.05), 0.0, 1.0) * isle; c = mix(c, vec3(0.085, 0.085, 0.09) * (0.8 + 0.4 * vnoise(w * 0.6)), road);
      float cross_ = step(st, 0.0) * step(av, 0.0); float dash = step(abs(av + 9.4), 0.14) * step(0.5, fract(g_.y / 12.0)) * (1.0 - cross_) + step(abs(abs(av + 9.4) - 3.3), 0.1) * step(0.5, fract(g_.y / 9.0)) * (1.0 - cross_); c = mix(c, vec3(0.5, 0.49, 0.44), dash * isle * ss(1.2, 0.2, px)); }
    { vec2 fr_ = abs(w - vec2(85.0, -115.0)) - vec2(2400.0, 2300.0); float out2 = step(0.0, max(fr_.x, fr_.y)); vec2 q_ = (w.x < -3000.0 ? mat2(0.94, -0.34, 0.34, 0.94) : mat2(0.83, 0.56, -0.56, 0.83)) * w / vec2(17.0, 24.0); vec2 id_ = floor(q_), fq = fract(q_); float h_ = hash1(id_); vec2 lane = abs(fract(q_ / vec2(12.0, 3.0)) - 0.5) * vec2(12.0, 3.0); vec3 roof_ = mix(vec3(0.17, 0.12, 0.095), vec3(0.32, 0.27, 0.22), h_) * (0.8 + 0.3 * step(0.12, fq.x)); roof_ = mix(roof_, vec3(0.13, 0.13, 0.13), max(step(5.6, lane.x), step(1.36, lane.y))); roof_ = mix(roof_, vec3(0.10, 0.135, 0.06), ss(0.55, 0.62, fbm(w * 0.0009 + 7.0)) * 0.85); roof_ = mix(roof_, vec3(0.115, 0.145, 0.07) * (0.8 + 0.4 * fbm(w * 0.004)), ss(6000.0, 15000.0, length(w)) * 0.8); c = mix(c, mix(roof_, c, step(abs(g_.x - 60.0), 1500.0) * step(1400.0, w.y) * 0.6), out2); }
    { float park = step(-478.0, g_.x) * step(g_.x, 310.0) * step(1392.0, g_.y) * step(g_.y, 5450.0); vec3 lawn = mix(vec3(0.085, 0.13, 0.04), vec3(0.17, 0.205, 0.075), fbm(w * 0.012)) * (0.84 + 0.32 * vnoise(w * 0.7) * ss(1.0, 0.1, px) + 0.16);
      float walk = min(abs(g_.x + 90.0 - 70.0 * sin(g_.y * 0.009)), abs(g_.y - 1520.0 - 46.0 * sin(g_.x * 0.013))); walk = min(walk, abs(g_.x - 170.0 + 90.0 * sin(g_.y * 0.0064 + 1.0))); lawn = mix(vec3(0.42, 0.37, 0.29) * (0.9 + 0.2 * vnoise(w * 0.8)), lawn, ss(2.4, 2.8 + px, walk));
      c = mix(c, lawn, park); }
    ${earth}`;
  const soil = (extra) => ground({ key: `midtown${extra ? 1 : 0}`, land: ["flags"], size: extra ? 26000 : 1, z: 2.3, uniforms, head, color: paving, hole: extra }).material;
  const shown = (m) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${light}`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${k}${light.length}`; return m; };
  scene.add(shores(plan, shown(soil(null))));
  const beyond = new T.Mesh(new T.CircleGeometry(26000, 96), shown(soil("(w.x > -7725.0 && w.x < 5108.0 && w.y > -10083.0 && w.y < 4575.0) || abs(w.x + 60.0 - (w.y - 2200.0) * 0.42 + 300.0 * sin((w.y - 4575.0) * 0.00042) + 70.0 * sin((w.y - 4575.0) * 0.0019)) < 620.0")));
  beyond.position.z = 2.3;
  scene.add(beyond);

  const quay = new Builder();
  const slips = [...piers(quay, [-2010, -560], [-1770, 280], { every: 88, long: 230, seed: 4 }), ...piers(quay, [-1740, 340], [-1340, 1000], { every: 118, long: 310, wide: 34, seed: 5 }), ...piers(quay, [-2060, -2200], [-2000, -900], { every: 92, long: 220, seed: 6 })];
  scene.add(quay.mesh(stuff({ key: "piers", rough: 0.25, uniforms, head, light, snow: white, color: dock })));
  const liner = steamer({ long: 260, stacks: 2, decks: 4, hull: [0.045, 0.05, 0.06], stack: [0.45, 0.10, 0.05] });
  const ship = flock(liner, stuff({ key: "ship", rough: 0.05, uniforms, head, light, color: hull }), slips.filter((s, i) => (i < 9 ? i % 4 === 1 : i % 3 === 0)).slice(0, 7).map(([x, y, turn], i) => [x, y, 0.3, turn, i > 1 && i < 5 ? 1 : 0.62]));
  const tug = steamer({ long: 34, stacks: 1, decks: 1, hull: [0.18, 0.06, 0.04] });
  const tugs = traffic(tug, [[[-2700, -2600], [-2300, 0]], [[-2350, 500], [-2750, -1800]], [[-2150, 700], [-1500, 2200]], [[1250, -1500], [1900, -500]], [[2300, 200], [1500, -1200]], [[-3000, -1200], [-2620, 300]]].map(([p, q], i) => ({ from: [...p, 0.2], to: [...q, 0.2], speed: 4, phase: i * 0.23 + 0.1, size: i === 2 ? 2 : 1 })), { shade: null });
  scene.add(ship, tugs);
  return { skin, dry, slips, outskirts };
}
