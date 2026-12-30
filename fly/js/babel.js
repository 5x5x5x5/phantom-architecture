// The Tower of Babel, after Bruegel's panel in Vienna.

import { Builder, TAU, dice } from "./build.js";
import { Air } from "./air.js";
import { BARE, DRESS, T, Works, arcade, boat, flight, ground, houses, noise, person, puffs, ramp, shade, smooth, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "A port like Antwerp", text: "Genesis gives the tower no height, no plan and no architect. Pieter Bruegel painted it in 1563, standing beside a harbour much like Antwerp’s. This flight follows his panel in Vienna." },
  { t: 17, title: "The king", text: "A king has come to look at the work, and the masons break off to kneel. He is usually called Nimrod. Genesis makes Nimrod king of Babel. It is Josephus who puts him in charge of the tower." },
  { t: 30, title: "The side he did not paint", text: "Bruegel shows one side only, and we have measured its storeys off the panel. The back is ours, carried on from the front: arcades of pale stone, borrowed from the Colosseum, with a ramp winding up outside them." },
  { t: 44, title: "Out of true", text: "The arches are set square to the ramp, and the ramp slopes. So the error grows with every turn, and the whole tower leans to the left." },
  { t: 57, title: "Behind the stone", text: "Here the facing stops. Brick walls rake down from a red core, much as they do in the panel, and a hill of living rock still stands where the masons have not cut it away." },
  { t: 69, title: "Ahead of itself", text: "The top has gone on without the bottom. Judged by its figures the tower is about {height} metres high, no more than the tallest Gothic spires." },
  { t: 82, title: "From the rock up", text: "The panel is a single moment. Work it backwards and this is one way the tower could have reached it, with the core always ahead and the difficult side left until later. The order is our guess." },
  { t: 102, title: "As he left it", text: "In the story the builders stop because they no longer understand one another. A builder looking at the picture might say that nobody was in charge." },
];

const RAD = Math.PI / 180;
const STONE = [0.60, 0.52, 0.40];
const BRICK = [0.41, 0.19, 0.115];
const DARK = [0.035, 0.028, 0.022];
const WOOD = [0.24, 0.16, 0.095];

/** A treadwheel crane: a mast and a jib with two men walking in the drum. */
function crane(b, [x, y, z], turn, k = 1) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (u, w, h) => [x + (u * c - w * s) * k, y + (u * s + w * c) * k, z + h * k];
  b.color = WOOD;
  const bar = (p, q, w = 0.4) => b.beam(at(...p), at(...q), w * k, w * k);
  bar([0, 0, 0], [0, 0, 11], 0.6);
  bar([-4, 0, 9.4], [9, 0, 13.6], 0.5);
  bar([0, 0, 6], [5.2, 0, 12.2], 0.34);
  for (const w of [-1.7, 1.7]) {
    bar([-4.2, w, 0], [-0.2, w * 0.2, 9]);
    bar([1.6, w, 0], [0, w * 0.2, 7]);
  }
  const ring = (w) => Array.from({ length: 18 }, (_, i) => at(-2.4 + 2.5 * Math.cos((TAU * i) / 18), w, 2.9 + 2.5 * Math.sin((TAU * i) / 18)));
  for (const w of [-0.8, 0.8]) b.tube(ring(w), 0.14 * k, 4, true);
  const [r, q] = [ring(-0.8), ring(0.8)];
  r.forEach((p, i) => b.beam(p, q[i], 0.5 * k, 0.1 * k));
  for (let i = 0; i < 4; i++) for (const w of [-0.8, 0.8]) b.beam(at(-2.4 + 2.4 * Math.cos((Math.PI * i) / 4), w, 2.9 + 2.4 * Math.sin((Math.PI * i) / 4)), at(-2.4 - 2.4 * Math.cos((Math.PI * i) / 4), w, 2.9 - 2.4 * Math.sin((Math.PI * i) / 4)), 0.12 * k, 0.12 * k);
  return at(9, 0, 13.4);
}

export async function make({ facts }) {
  const f = facts.babel;
  const { steps, turns, ramp: table, gaps, bare, core, crags } = f.shape;
  const H = f.size.height;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.42, 0.36, 0.25], shadow: 175, map: 3072 });
  sky.focus.set(0, 0, 45);
  const rnd = dice(1563);

  // --- the tower -------------------------------------------------------------------------

  const track = (n) => {
    const x = Math.min(Math.max(n, 0), turns) * steps;
    const i = Math.min(Math.floor(x), table.length - 2);
    return [0, 1].map((d) => table[i][d] + (table[i + 1][d] - table[i][d]) * (x - i));
  };
  const lean = (p) => [p[0] - 0.05 * p[2], p[1], p[2]];
  const START = 205 * RAD;
  /** A place on the tower: turns of the ramp from its foot, metres outwards, height. */
  const spot = (n, out, z) => {
    const r = track(n)[0] + out;
    return lean([r * Math.cos(TAU * n + START), r * Math.sin(TAU * n + START), z]);
  };
  // what stands under the ramp: the pale facing, bare brick where that has not come yet, or nothing
  const built = (n) => (n > turns || gaps.some(([a, b]) => a <= n && n < b) ? "" : bare.some(([a, b]) => a <= n && n < b) ? "brick" : "stone");
  const U = H / 125;
  const inner = (z) => (core.find(([, , top]) => z < top * U - 1) ?? [14.5])[0];

  const works = new Works();
  const YEARS = 16; // of the flight's seconds, for the whole of it
  const BAYS = steps / 2;
  for (let k = 0; k < Math.round(turns * BAYS); k++) {
    const [n0, n1] = [k / BAYS, (k + 1) / BAYS];
    const nm = (n0 + n1) / 2;
    const kind = built(nm);
    if (!kind) continue;
    const body = kind === "brick" ? BRICK : STONE;
    const lo = (n) => (n < 1 ? -1 : track(n - 1)[1]);
    const hi = (n) => track(n)[1];
    const wide = track(nm)[0] * (TAU / BAYS);
    const tall = hi(nm) - lo(nm);
    if (tall < 1.5) continue;
    const a = (360 * nm + 205) % 360;
    const hard = smooth(60, 10, Math.abs(((a - 318 + 540) % 360) - 180)); // the side over the rock comes last
    const start = 1.5 + 11.5 * Math.pow(nm / turns, 0.85) + 1.6 * hard + rnd(0, 0.35);
    works.add(start, 0.8, (b) => {
      const at = (u, v, deep) => {
        const n = n0 + (n1 - n0) * (u / wide);
        return spot(n, -deep, lo(n) + (hi(n) - lo(n)) * (v / tall));
      };
      const half = Math.min(wide * 0.3, tall * 0.42);
      if (tall > 6) arcade(b, at, wide, tall, { half, foot: Math.min(0.8, tall * 0.05), crown: tall * 0.78, deep: 2.6, tone: shade(body, rnd(0.93, 1.05)) });
      else {
        b.color = body;
        b.quad(at(0, 0, 0), at(wide, 0, 0), at(wide, tall, 0), at(0, tall, 0));
      }
      // the ramp over it, its kerb, and the course below the kerb
      const above = nm + 1 > turns ? "end" : built(nm + 1);
      const back = (n) => (above === "end" ? 13 : above ? track(n)[0] - track(n + 1)[0] + 0.5 : track(n)[0] - inner(hi(n)) + 4);
      const cut = [0, 0.5, 1].map((c) => n0 + (n1 - n0) * c);
      for (let j = 0; j < 2; j++) {
        const [p, q] = [cut[j], cut[j + 1]];
        b.color = [0.47, 0.39, 0.28];
        b.quad(spot(p, 0, hi(p)), spot(q, 0, hi(q)), spot(q, -back(q), hi(q)), spot(p, -back(p), hi(p)), Array(4).fill(BARE));
        b.color = body;
        b.beam(spot(p, 0.15, hi(p) - 0.5), spot(q, 0.15, hi(q) - 0.5), 1.0, 1.0);
        if (kind === "stone" && rnd() < 0.72) b.beam(spot(p, -0.4, hi(p) + 0.45), spot(q, -0.4, hi(q) + 0.45), 0.9, 0.5);
      }
      if (above === "end") {
        // the end of the shell shows its thickness
        b.color = shade(body, 0.8);
        const [p, q] = [n0, n1];
        b.quad(spot(q, -13, hi(q) - 9), spot(p, -13, hi(p) - 9), spot(p, -13, hi(p)), spot(q, -13, hi(q)));
      }
      // the back of the wall, which shows from inside wherever the front is missing
      if (hi(nm) > 60 * U) {
        const d = above === "end" ? 13 : 5.2;
        const z = (n) => Math.max(lo(n) - 1, 58 * U);
        b.color = shade(BRICK, rnd(0.8, 0.95));
        b.quad(spot(n1, -d, z(n1)), spot(n0, -d, z(n0)), spot(n0, -d, hi(n0)), spot(n1, -d, hi(n1)));
        b.color = DARK;
        const [p, q] = [n0 + 0.36 / BAYS, n0 + 0.64 / BAYS];
        const v = (n, k) => z(n) + (hi(n) - z(n)) * k;
        b.quad(spot(q, -d - 0.06, v(q, 0.12)), spot(p, -d - 0.06, v(p, 0.12)), spot(p, -d - 0.06, v(p, 0.55)), spot(q, -d - 0.06, v(q, 0.55)));
      }
      if (tall > 5) {
        const n = n1;
        const [z0, z1] = [lo(n), lo(n) + (hi(n) - lo(n)) * 0.86];
        const w = 1.15 / track(n)[0] / TAU;
        const [r0, r1] = [2.6, 0.9];
        b.color = shade(body, 1.03);
        const p = (s, o, z) => spot(n + s * w, o, z);
        b.quad(p(-1, r0, z0), p(1, r0, z0), p(1, r1, z1), p(-1, r1, z1));
        b.quad(p(1, r0, z0), p(1, -0.2, z0), p(1, -0.2, z1), p(1, r1, z1));
        b.quad(p(-1, -0.2, z0), p(-1, r0, z0), p(-1, r1, z1), p(-1, -0.2, z1));
        b.quad(p(-1, r1, z1), p(1, r1, z1), p(1, -0.2, z1), p(-1, -0.2, z1));
      }
      // where the facing stops, its cut end
      for (const [n, s] of [[n0, -1], [n1, 1]]) if (n > 1 && built(n + (s * 0.5) / BAYS) !== kind) {
        b.color = [0.44, 0.33, 0.24];
        const d = Math.min(back(n), 7) + (n < 5 ? 2 : 0);
        const q = [spot(n, 0, lo(n)), spot(n, -d, lo(n)), spot(n, -d, hi(n)), spot(n, 0, hi(n))];
        b.quad(...(s > 0 ? q : [...q].reverse()));
      }
    }, { foot: lo(nm) });
  }

  // the brick core, always ahead
  const C = [3, 2];
  const ring = (r, i, n, z) => lean([C[0] + r * Math.cos((TAU * i) / n), C[1] + r * Math.sin((TAU * i) / n), z]);
  const drum = (r, z0, z1, n, early) => {
    for (let i = 0; i < n; i++) {
      const wide = (r * TAU) / n;
      works.add(early + rnd(0, 0.5), 0.7, (b) => {
        const at = (u, v, deep) => ring(r - deep, i + u / wide, n, z0 + v);
        arcade(b, at, wide, z1 - z0, { half: wide * 0.27, foot: 1.2, crown: (z1 - z0) * 0.76, deep: 1.4, pair: false, tone: shade(BRICK, rnd(0.9, 1.08)) });
        b.color = shade(BRICK, 1.15);
        b.beam(ring(r + 0.2, i, n, z1 - 0.4), ring(r + 0.2, i + 1, n, z1 - 0.4), 0.8, 0.8);
        // doorways, dark, in the back of some of the arches
        b.color = DARK;
        const o = wide / 2;
        b.quad(at(o - 1, 1.2, 1.32), at(o + 1, 1.2, 1.32), at(o + 1, 4.4, 1.32), at(o - 1, 4.4, 1.32));
      }, { foot: z0 });
    }
  };
  let when = 0.8;
  for (const [r, z0, z1] of core) {
    const floors = r > 30 ? 4 : z1 - z0 > 20 ? 2 : 1;
    const bays = Math.max(10, Math.round((r * TAU) / (r > 30 ? 11 : r > 20 ? 7 : 7.4)));
    for (let i = 0; i < floors; i++, when += 1.35) drum(r, (z0 + ((z1 - z0) * i) / floors) * U, (z0 + ((z1 - z0) * (i + 1)) / floors) * U, bays, when);
    works.add(when - 0.6, 0.6, (b) => {
      b.color = [0.36, 0.2, 0.13];
      b.flat(Array.from({ length: 44 }, (_, i) => ring(r, i, 44, z1 * U)), [], (p) => [p[0], p[1], z1 * U], [0, 0, 1], () => BARE);
    }, { foot: z1 * U - 3 });
  }
  // the floor round the core at the level the front has reached, and the arches that carry it
  works.add(6.6, 0.8, (b) => {
    b.color = [0.33, 0.2, 0.14];
    const N = 60;
    for (let i = 0; i < N; i++) {
      const P = (r, j) => lean([r * Math.cos((TAU * j) / N), r * Math.sin((TAU * j) / N), 62 * U]);
      b.quad(P(26, i), P(52, i), P(52, i + 1), P(26, i + 1), Array(4).fill(BARE));
    }
  }, { foot: 60 * U });
  for (let i = 0; i < 12; i++) works.add(6 + rnd(0, 0.5), 0.8, (b) => {
    const [a, wide] = [(284 + 6.4 * i) * RAD, 52 * 6.4 * RAD];
    const at = (u, v, deep) => { const t = a + (u / wide) * 6.4 * RAD; return lean([(52 - deep) * Math.cos(t), (52 - deep) * Math.sin(t), 44 * U + v]); };
    arcade(b, at, wide, 18 * U, { half: wide * 0.32, foot: 2, crown: 14 * U, deep: 1.6, pair: false, tone: shade(BRICK, rnd(0.84, 1)) });
  }, { foot: 44 * U });
  // raking walls between the core and the unfinished front, with a lower arcade behind them
  for (let i = 0; i < 9; i++) works.add(7.6 + rnd(0, 0.8), 0.9, (b) => {
    const a = (254 + 9 * i) * RAD;
    const P = (r, z, e) => lean([Math.cos(a) * r - Math.sin(a) * 0.9 * e, Math.sin(a) * r + Math.cos(a) * 0.9 * e, z * U]);
    const side = [[26, 64], [51, 64], [50, 68.5], [28, 88]];
    b.color = shade(BRICK, rnd(0.92, 1.08));
    for (const e of [-1, 1]) { const q = side.map(([r, z]) => P(r, z, e)); b.quad(...(e > 0 ? q.reverse() : q)); }
    for (const [m, n] of [[1, 2], [2, 3]]) b.quad(P(...side[m], -1), P(...side[m], 1), P(...side[n], 1), P(...side[n], -1));
    // steps on its back
    b.color = shade(BRICK, 1.2);
    for (let k = 0; k < 12; k++) { const u = (k + 0.5) / 12; b.beam(P(50 - 22 * u, 68.8 + 19.5 * u, -1), P(50 - 22 * u, 68.8 + 19.5 * u, 1), 0.7, 0.7); }
  }, { foot: 64 * U });
  for (const [r, z0, z1, early] of [[42, 64, 73.5, 7.2], [35, 64, 80.5, 7.4]]) for (let i = 0; i < 16; i++) works.add(early + rnd(0, 0.6), 0.8, (b) => {
    const [a, wide] = [(254 + 4.5 * i) * RAD, r * 4.5 * RAD];
    const at = (u, v, deep) => { const t = a + (u / wide) * 4.5 * RAD; return lean([(r - deep) * Math.cos(t), (r - deep) * Math.sin(t), z0 * U + v]); };
    arcade(b, at, wide, (z1 - z0) * U, { half: wide * 0.32, foot: 1, crown: (z1 - z0) * U * 0.8, deep: 1.3, pair: false, tone: shade(BRICK, rnd(0.86, 1.02)) });
    b.color = shade(BRICK, 1.1);
    b.quad(at(0, (z1 - z0) * U, 0), at(wide, (z1 - z0) * U, 0), at(wide, (z1 - z0) * U, 7), at(0, (z1 - z0) * U, 7));
  }, { foot: z0 * U });
  // the red horn on the right, the highest piece of the outer wall
  for (let i = 0; i < 6; i++) works.add(12.4 + 0.25 * i, 0.8, (b) => {
    const [n0, n1] = [5.36 + i * 0.026, 5.36 + (i + 1) * 0.026];
    const z = (n) => track(n)[1] - 0.4;
    const top = [15, 9.5, 6.8, 5, 3.8, 3, 2.4].map((v) => v * U);
    const P = (n, deep, up) => spot(n, -deep, z(n) + up);
    b.color = shade(BRICK, rnd(0.9, 1.05));
    b.quad(P(n0, 1, 0), P(n1, 1, 0), P(n1, 1.4, top[i + 1]), P(n0, 1.4, top[i]));
    b.quad(P(n1, 4.4, 0), P(n0, 4.4, 0), P(n0, 4, top[i]), P(n1, 4, top[i + 1]));
    b.quad(P(n0, 1.4, top[i]), P(n1, 1.4, top[i + 1]), P(n1, 4, top[i + 1]), P(n0, 4, top[i]));
    if (!i) b.quad(P(n0, 4.4, 0), P(n0, 1, 0), P(n0, 1.4, top[0]), P(n0, 4, top[0]));
  }, { foot: 96 * U });
  // broken off at different heights
  const Z2 = core.at(-1)[2] * U;
  for (let i = 0; i < 18; i++) {
    const z = i === 11 ? H : H * (0.945 + 0.05 * Math.max(Math.sin(i * 0.7), 0) * rnd(0.6, 1));
    works.add(12.6 + i * 0.12, 0.6, (b) => {
      b.color = shade(BRICK, rnd(0.88, 1.1));
      const p = [ring(13, i, 18, 0), ring(13, i + 1, 18, 0), ring(10, i + 1, 18, 0), ring(10, i, 18, 0)].map(([x, y]) => [x - 0.05 * Z2, y]);
      const m = [0, 1].map((d) => (p[0][d] + p[1][d]) / 2);
      const n = [0, 1].map((d) => (p[2][d] + p[3][d]) / 2);
      b.prism([p[0], m, n, p[3]], Z2, z, { top: 0.995 });
      b.prism([m, p[1], p[2], n], Z2, z - rnd(0.3, 1.8), { top: 0.995 });
    }, { foot: Z2 });
  }

  const masonry = stuff({
    key: "babel", course: [1.9, 0.85, 0.5], rough: 0.42, grain: 0.7, grime: 0.12,
    color: /* glsl */ `if (c.r > c.g * 1.8) { float r = line(q.y, 0.3, 0.012, px); c *= 1.0 - 0.25 * r; c = mix(c, vec3(0.5, 0.33, 0.24), 0.35 * ss(0.55, 0.75, blot)); }`,
  });
  const tower = works.mesh(masonry);
  scene.add(tower);

  // --- the hill, and the rock not yet cut away -----------------------------------------------

  {
    const b = new Builder();
    const [N, M] = [132, 26];
    const rough = noise(3);
    const at = (i, j) => {
      const a = (TAU * (i % N)) / N;
      const h = j / M;
      const front = Math.exp(-(((((a / RAD - 270 + 540) % 360) - 180) / 15) ** 2));
      const [x, y] = [Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9];
      const r = (68 * Math.sqrt(1 - h * h * 0.92) - 6 * h) * (1 + 0.10 * rough(x + h * 2, y - h * 2)) + front * (17 * (1 - h) ** 0.6 + 6 * rough(x * 2.5 + h * 4, y * 2.5 + h * 6));
      const z = -2 + h * (52 + 4 * front + 5 * rough(x * 2, y * 2 + h * 3)) + (j > 0 ? 1.6 * rough(x * 5, y * 5 + h * 11) : 0);
      return lean([r * Math.cos(a), r * Math.sin(a), z]);
    };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      b.color = shade([0.40, 0.355, 0.28], rnd(0.86, 1.1));
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      b.tri(q[0], q[1], q[2]);
      b.tri(q[0], q[2], q[3]);
    }
    b.flat(Array.from({ length: N }, (_, i) => at(i, M)), [], (p) => p, [0, 0, 1]);
    // crags still standing where the masons have not got to them
    for (const [bearing, far, wide, foot, top] of crags) {
      const [x, y] = [far * Math.cos(bearing * RAD), far * Math.sin(bearing * RAD)];
      const [n, m] = [16, 11];
      const seed = bearing * 0.37;
      const at = (i, j) => {
        const a = (TAU * (i % n)) / n;
        const h = j / m;
        const low = foot && 14; // the upper ones rise from the hill, behind the facing
        const r = wide * (1.3 - 0.45 * h - 0.62 * h ** 5) * (1 + 0.42 * rough(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 + h * 1.4) + 0.14 * rough(Math.cos(a) * 4 + seed, Math.sin(a) * 4 + h * 6));
        const z = (low + (top - low) * (h + (j && j < m ? 0.05 * rough(a * 2 + seed, h * 9) : 0))) * U;
        return lean([x + r * Math.cos(a), y + r * Math.sin(a), z]);
      };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        b.color = shade([0.42, 0.385, 0.32], rnd(0.86, 1.1));
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        b.tri(q[0], q[1], q[2]);
        b.tri(q[0], q[2], q[3]);
      }
      b.flat(Array.from({ length: n }, (_, i) => at(i, m)), [], (p) => p, [0, 0, 1]);
    }
    scene.add(b.mesh(stuff({ key: "rock", rough: 0.7, grain: 0.55, color: "c *= 0.72 + 0.4 * vnoise(vec2(q.x * 0.22, q.y * 1.1));" })));
  }

  // --- cranes, huts, scaffolds, and stone on its way up -----------------------------------------

  const site = new Builder();
  const hooks = [];
  for (const [n, k] of [[1.62, 1], [1.93, 1.1], [2.36, 1], [2.66, 1], [3.02, 1.1], [3.2, 1], [3.72, 1], [4.09, 1], [4.75, 1], [5.05, 1], [5.86, 1]]) {
    const n2 = n;
    const p = spot(n2, -3, track(n2)[1]);
    const h = crane(site, p, TAU * n2 + START, k);
    hooks.push([h, track(n2 - 1)[1] + 0.6]);
  }
  for (const deg of [262, 292, 322]) {
    const a = deg * RAD;
    hooks.push([crane(site, lean([C[0] + 22.6 * Math.cos(a), C[1] + 22.6 * Math.sin(a), 89 * U]), a, 0.95), 69 * U]);
  }
  hooks.push([crane(site, spot(1.36, -3.4, track(1.36)[1]), TAU * 1.36 + START, 1.7), 1]); // the great crane, on the right
  const huts = [];
  for (let i = 0; i < 26; i++) {
    const n = rnd(1.02, 5);
    if (built(n) !== "stone" || !built(n + 0.04) || !built(n + 1)) continue;
    const p = spot(n, -rnd(2.4, 3), track(n)[1] - 0.3);
    huts.push([p[0], p[1], p[2], TAU * n + START + Math.PI / 2, rnd(4, 6.5), 3, 2.3, [0.40, 0.31, 0.2], [0.34, 0.26, 0.15]]);
  }
  houses(site, huts, { chimney: null });
  // scaffolding on the core
  site.color = WOOD;
  for (const [r, n, z0, z1, from, to] of [[19.9, 40, 89 * U, 106 * U, 30, 37], [15.9, 32, 105 * U, 119 * U, 24, 30], [28.4, 60, 67 * U, 90 * U, 53, 57]])
    for (let i = from; i <= to; i++) {
      site.beam(ring(r, i, n, z0), ring(r, i, n, z1), 0.2, 0.2);
      if (i < to) for (let z = z0 + 3; z < z1; z += 3.4) site.beam(ring(r, i, n, z), ring(r, i + 1, n, z), 0.16, 0.16);
    }
  // ladders leaning on the shell
  for (let i = 0; i < 16; i++) {
    const n = rnd(1.05, 5.4);
    if (built(n) !== "stone" || !built(n - 1)) continue;
    const [z0, z1] = [track(n - 1)[1], track(n)[1]];
    for (const d of [0, 0.0011]) site.beam(spot(n + d, 3.4, z0 - 0.4), spot(n + d, 0.6, z1 + 0.8), 0.13, 0.13);
  }
  site.color = [0.16, 0.12, 0.08];
  for (const [h, low] of hooks) site.beam(h, [h[0], h[1], Math.min(low + 1, h[2] - 5)], 0.08, 0.08);
  const timber = stuff({ key: "timber", rough: 0.5, grain: 2 });
  const gear = site.mesh(timber);
  scene.add(gear);

  const block = new Builder();
  block.color = [1, 1, 1];
  block.box([0, 0, -1.7], [1.7, 1.1, 1.0]);
  block.color = [0.14, 0.1, 0.07];
  block.box([0, 0, -0.7], [0.12, 0.12, 0.9]);
  const lifts = traffic(block.geometry(), hooks.map(([h, low], i) => ({ from: [h[0], h[1], h[2] - 1.5], to: [h[0], h[1], Math.min(low + 1.8, h[2] - 5)], speed: 1.5, phase: i * 0.31, back: true, turn: i, tint: [0.62, 0.54, 0.42] })));

  // --- people --------------------------------------------------------------------------------

  const crowd = [];
  const someone = (from, to, o = {}) => crowd.push({ from, to: to ?? from, speed: to ? rnd(0.8, 1.4) : 0, phase: rnd(), back: true, turn: to ? undefined : rnd(0, TAU), tint: DRESS.old[Math.floor(rnd() * 7)], size: rnd(0.94, 1.05), ...o });
  for (let i = 0; i < 420; i++) {
    const n = rnd(1, 5.95);
    const d = rnd(0.012, 0.03);
    if (!built(n) || !built(n + d)) continue;
    const o = -rnd(0.9, 4);
    if (rnd() < 0.55) someone(spot(n, o, track(n)[1]), spot(n + d, o, track(n + d)[1]));
    else someone(spot(n, o, track(n)[1]));
  }
  const climbers = traffic(person("robe"), crowd.splice(0));
  const KING = [-58, -122];
  for (let i = 0; i < 9; i++) someone([KING[0] + rnd(-3, 5), KING[1] + rnd(-3, 3), 0], null, { turn: 0.9 + rnd(-0.3, 0.3), tint: i ? DRESS.old[i % 7] : [0.62, 0.10, 0.07], size: i ? 1 : 1.08 });
  for (let i = 0; i < 7; i++) someone([KING[0] + 9 + rnd(0, 5), KING[1] + 3 + rnd(-4, 6), -0.55], null, { turn: 3.9 }); // kneeling
  for (let i = 0; i < 150; i++) {
    const a = rnd(170, 292) * RAD;
    const r = rnd(92, 150);
    const p = [r * Math.cos(a), r * Math.sin(a), 0];
    someone(p, rnd() < 0.6 ? [p[0] + rnd(-14, 14), p[1] + rnd(-14, 14), 0] : null);
  }
  for (let i = 0; i < 60; i++) {
    const p = [rnd(84, 108), rnd(-150, 60), 0];
    someone(p, [p[0] + rnd(-9, 9), p[1] + rnd(-20, 20), 0]);
  }
  scene.add(climbers, traffic(person("robe"), crowd, { shade: 0 }), lifts);

  // the yard: blocks dressed and undressed, and carts
  {
    const b = new Builder();
    for (let i = 0; i < 190; i++) {
      const near = rnd() < 0.5;
      const a = rnd(196, 290) * RAD;
      const [x, y] = near ? [KING[0] + 22 + rnd(-10, 22), KING[1] + rnd(-20, 16)] : [rnd(90, 150) * Math.cos(a), rnd(90, 150) * Math.sin(a)];
      if (Math.hypot(x - KING[0], y - KING[1]) < 9) continue;
      b.color = shade(STONE, rnd(0.8, 1.08));
      b.box([x, y, -0.1], [rnd(1.1, 2.8), rnd(0.9, 1.5), rnd(0.6, 1.3)], rnd(0, TAU));
    }
    for (let i = 0; i < 40; i++) {
      b.color = i % 3 ? BRICK : STONE;
      b.box([rnd(88, 106), rnd(-150, 40), 0], [rnd(2, 5), rnd(1.6, 3), rnd(0.8, 1.9)], rnd(-0.2, 0.2));
    }
    scene.add(b.mesh(stuff({ key: "yard", rough: 0.5, grain: 1.4 })));
  }

  // --- the town, the harbour and the plain -------------------------------------------------------

  const shore = (y) => 116 + 9 * Math.sin(y * 0.021) + 5 * Math.sin(y * 0.057 + 1) + (y > 150 ? (y - 150) * -0.42 : 0) + (y < -220 ? (y + 220) * -0.25 : 0);
  {
    const b = new Builder();
    const list = [];
    const taken = [];
    const WALLS = [[0.52, 0.42, 0.30], [0.40, 0.23, 0.16], [0.46, 0.33, 0.23], [0.58, 0.50, 0.38], [0.36, 0.25, 0.18]];
    const ROOFS = [[0.33, 0.135, 0.075], [0.29, 0.155, 0.095], [0.20, 0.17, 0.15], [0.38, 0.19, 0.11]];
    for (let i = 0; i < 5200 && list.length < 640; i++) {
      const row = rnd(0, 1);
      const x = -90 - rnd(0, 330) * (0.4 + 0.6 * row);
      const y = rnd(-70, 330);
      const g = 0.35 + 0.0016 * y; // the streets run roughly to the harbour
      const [c, s] = [Math.cos(g), Math.sin(g)];
      const [u, v] = [x * c + y * s, -x * s + y * c];
      if (((u % 62) + 62) % 62 < 6 || ((v % 27) + 27) % 27 < 5) continue; // streets
      if (Math.hypot(x, y) < 104) continue;
      const long = rnd(8, 14);
      if (taken.some(([a, d]) => Math.hypot(a - x, d - y) < 9.2)) continue;
      taken.push([x, y]);
      list.push([x, y, 0, g + (rnd() < 0.72 ? Math.PI / 2 : 0), long, rnd(6, 8), rnd(5.5, 10), WALLS[Math.floor(rnd() * 5)], ROOFS[Math.floor(rnd() * 4)]]);
    }
    houses(b, list, { pitch: 1.35 });
    // a church, and the town gate
    const wall = [0.45, 0.38, 0.29];
    houses(b, [[-215, 122, 0, 0.5, 46, 15, 17, wall, [0.17, 0.16, 0.16]], [-206, 126, 0, 0.5 + Math.PI / 2, 34, 12, 16, wall, [0.17, 0.16, 0.16]]], { pitch: 1.6, chimney: null });
    b.color = wall;
    b.box([-240, 108.4, 0], [11, 11, 44], 0.5);
    b.color = [0.15, 0.15, 0.16];
    b.lathe([[7.4, 0], [3, 12], [1.6, 13], [0, 34]], [-240, 108.4, 44], 8);
    for (const s of [-1, 1]) {
      b.color = wall;
      b.lathe([[5, 0], [4.8, 14], [5.5, 14.4], [5.5, 17]], [-104 + s * 8, -74 + s * 3, 0], 16);
      b.color = [0.25, 0.13, 0.08];
      b.lathe([[5.9, 0], [0, 9]], [-104 + s * 8, -74 + s * 3, 17], 16);
    }
    b.color = wall;
    b.box([-104, -74, 6], [10, 4, 7], 0.36);
    // the quay
    b.color = [0.42, 0.37, 0.29];
    for (let y = -420; y < 420; y += 12) b.beam([shore(y), y, -0.9], [shore(y + 12), y + 12, -0.9], 2.4, 1.7);
    b.color = WOOD;
    for (const y of [-118, -52, 14]) {
      const x = shore(y);
      b.box([x + 13, y, 0.05], [28, 4.4, 0.4]);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.beam([x + 3 + i * 4.6, y + s * 2, -3], [x + 3 + i * 4.6, y + s * 2, 1.1], 0.4, 0.4);
    }
    crane(b, [shore(-100) - 5, -100, 0], 0, 1.3);
    crane(b, [shore(-30) - 5, -30, 0], 0.2, 1.3);
    scene.add(b.mesh(stuff({ key: "town", window: [2.9, 3.1, 0.85, 1.3], lit: 0.1, rough: 0.35, grain: 0.8, foot: 0.4 })));
  }
  const wood = [];
  for (let i = 0; i < 900; i++) {
    const a = rnd(0, TAU);
    const r = 260 + 1600 * rnd() ** 1.6;
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    if (x > shore(y) - 14 || (x < -80 && x > -450 && y > -90 && y < 350)) continue;
    wood.push([x + 20 * Math.sin(i), y, rnd(8, 16), -0.3]);
  }
  scene.add(trees(wood));

  scene.add(ground({
    key: "babel", land: ["fields", "earth"],
    hole: "w.x > coast(w.y) && d > 0.0",
    head: "float coast(float y){ return 116.0 + 9.0 * sin(y * 0.021) + 5.0 * sin(y * 0.057 + 1.0) + (y > 150.0 ? (y - 150.0) * -0.42 : 0.0) + (y < -220.0 ? (y + 220.0) * -0.25 : 0.0); }",
    color: /* glsl */ `c = fields(w, px, d); float r = length(w); vec3 e = earth(w, px, d);
      c = mix(e * 0.92, c, ss(150.0, 235.0, r + 34.0 * (fbm(w * 0.02) - 0.5) * 2.0));
      vec2 t = w - vec2(-235.0, 120.0); c = mix(e * 0.72, c, ss(180.0, 235.0, length(t * vec2(1.0, 0.85)) + 20.0 * vnoise(w * 0.03)));
      c = mix(e * 0.85, c, ss(10.0, 26.0, coast(w.y) - w.x));
      float road = min(abs(w.y + 150.0 + 26.0 * sin(w.x * 0.012)), 99.0); c = mix(e, c, ss(3.0, 6.0, road + 3.0 * vnoise(w * 0.2)));`,
  }));
  const water = new Water({ size: 16000, height: -1.6, deep: [0.022, 0.040, 0.038], swell: 0.75 });
  water.hide = [climbers];
  scene.add(water.mesh);

  const ships = [];
  const sail = (x, y, turn, go = 0) => ships.push({ from: [x, y, -1.6], to: [x + go * Math.cos(turn), y + go * Math.sin(turn), -1.6], speed: go ? 1.6 : 0, phase: rnd(), turn, size: rnd(0.8, 1.25) });
  for (let i = 0; i < 16; i++) sail(rnd(180, 560), rnd(-330, 260), rnd(0, TAU), 60);
  for (const y of [-126, -110, -60, -44, 6, 22]) sail(shore(y) + rnd(12, 22), y, rnd(-0.2, 0.2) + (rnd() < 0.5 ? Math.PI : 0));
  sail(236, -205, 2.8, 50);
  scene.add(traffic(boat({ long: 21 }), ships));

  // a band of cloud across the core, as in the panel
  const cloud = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, TAU);
    const r = rnd(56, 118);
    cloud.push([r * Math.cos(a) - 6, r * Math.sin(a), rnd(96, 108), rnd(26, 60), rnd(0.25, 0.6)]);
  }
  const mist = puffs(cloud, { flat: 0.36 });
  scene.add(mist);
  water.hide.push(mist);

  // --- the flight ------------------------------------------------------------------------------

  const round = (n, out, up, look = [0.09, 2, 4]) => {
    const p = spot(n, out, track(n)[1] + up);
    const q = spot(n + look[0], look[1], track(n + look[0])[1] + look[2]);
    return [...p, ...q];
  };
  const polar = (deg, r, z) => lean([r * Math.cos(deg * RAD), r * Math.sin(deg * RAD), z]);
  const shots = [
    [
      [0, 372, -232, 7, 60, -30, 44, 46],
      [9, 236, -250, 14, 10, -8, 50, 48],
      [17, 44, -214, 19, -30, -60, 36, 52],
      [25, -74, -150, 5.2, -20, -58, 20, 58],
      [31, -128, -72, 20, -40, -10, 34, 58],
      [37, ...round(1.82, 40, 8), 58],
      [43, ...round(1.62 + 0.35, 24, 9), 60],
      [49, ...round(2.06, 30, 22, [0.1, -8, 10]), 58],
      [57, ...polar(262, 104, 84), ...polar(292, 34, 72), 56],
      [64, ...polar(290, 92, 90), ...polar(300, 30, 76), 56],
      [70, ...polar(318, 118, 108), ...lean([3, 2, 96]), 54],
      [76, ...spot(2.62, 26, 142), ...lean([5, 4, 112]), 54],
      [81.4, ...spot(2.82, 52, 150), ...lean([4, 2, 100]), 52],
    ],
    [
      [81.4, 34, -262, 52, -4, 0, 46, 46],
      [100, -26, -282, 60, -4, 0, 52, 44],
      [112, -52, -330, 74, -2, 20, 52, 42],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    credit: "After Pieter Bruegel the Elder, The Tower of Babel, 1563, Kunsthistorisches Museum, Vienna",
    near: (t) => (t > 18 && t < 80 ? 0.5 : 2),
    orbit: { target: [-2, 0, 50], radius: [120, 620], start: [300, -1.75, 0.22], low: 4, fov: 46 },
    hours: [[0, 8.4], [30, 9.2], [81, 10.4], [82, 9.4], [112, 10.6]],
    declination: 14,
    light: { fill: 1.2 },
    haze: [[0, 2300], [81, 2600], [112, 2100]],
    exposure: 1.15,
    each({ t, free }) {
      const going = !free && t > 81.4;
      const now = going ? ramp([[82.5, 0], [101, YEARS]], t) : 1e9;
      const still = works.now.value === now;
      works.now.value = now;
      const people = going ? smooth(100.5, 102, t) : 1;
      climbers.userData.show.value = people;
      climbers.visible = people > 0;
      gear.visible = lifts.visible = people > 0.5;
      mist.userData.show.value = free ? 0.6 : ramp([[60, 0.75], [66, 0.35], [71, 0.3], [75, 0.6], [81, 0.6], [82, 0], [100, 0], [106, 0.7]], t);
      return { shadows: !still };
    },
  });
}
