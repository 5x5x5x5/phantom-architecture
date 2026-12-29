// The Tower of Babel, after Bruegel's panel in Vienna.

import { Builder, TAU, add, dice, mul, sub, unit } from "./build.js";
import { Air } from "./air.js";
import { BARE, DRESS, T, Works, boat, flight, ground, houses, noise, person, puffs, ramp, shade, smooth, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "A port like Antwerp", text: "Genesis gives the tower no height, no plan and no architect. Pieter Bruegel painted it in 1563, standing beside a harbour much like Antwerp’s. This flight follows his panel in Vienna." },
  { t: 17, title: "The king", text: "A king has come to look at the work, and the masons break off to kneel. He is usually called Nimrod. The name comes from Josephus and not from Genesis." },
  { t: 30, title: "The side he did not paint", text: "Bruegel shows one side only. The back is ours, carried on from the front: arcaded storeys of pale stone, borrowed from the Colosseum, with a ramp winding up outside them." },
  { t: 44, title: "Out of true", text: "The arches are set square to the ramp, and the ramp slopes. So the error grows with every turn, and the whole tower leans to the left." },
  { t: 57, title: "Behind the stone", text: "Here the facing stops. Inside it is a core of red brick, and under that a hill of living rock which the masons are still cutting away." },
  { t: 69, title: "Ahead of itself", text: "The top has gone on without the bottom. Judged by its figures the tower is about {height} metres high, no more than the tallest Gothic spires." },
  { t: 82, title: "From the rock up", text: "The panel is a single moment. Work it backwards and this is one way the tower could have reached it, with the core always ahead and the difficult side left until later. The order is our guess." },
  { t: 102, title: "As he left it", text: "In the story the builders stop because they no longer understand one another. A builder looking at the picture might say that nobody was in charge." },
];

const RAD = Math.PI / 180;
const STONE = [0.60, 0.52, 0.40];
const BRICK = [0.41, 0.19, 0.115];
const DARK = [0.035, 0.028, 0.022];
const WOOD = [0.24, 0.16, 0.095];

/** A wall with an arch through it. `at(u, v, in)` places a point: u along and v up in metres. */
function arcade(b, at, wide, tall, { half, foot = 0, crown, deep = 2, pair = true, tone, back = 4 }) {
  const arc = (x, h, f, c, n) => {
    const spring = Math.max(c - h, f + 0.4);
    return [[x - h, f], [x + h, f], ...Array.from({ length: n + 1 }, (_, i) => [x + h * Math.cos((Math.PI * i) / n), spring + (c - spring) * Math.sin((Math.PI * i) / n)])];
  };
  const out = (o) => unit(sub(at(wide / 2, tall / 2, o), at(wide / 2, tall / 2, o + 1)));
  const n = out(0);
  const mid = wide / 2;
  const edge = [0, 0.33, 0.67, 1];
  const big = arc(mid, half, foot, crown, 8);
  b.color = tone;
  b.flat([...edge.map((k) => [k * wide, 0]), ...[...edge].reverse().map((k) => [k * wide, tall])], [big], ([u, v]) => at(u, v, 0), n);
  const reveal = (ring, from, to) => ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    b.quad(at(...p, from), at(...q, from), at(...q, to), at(...p, to));
  });
  reveal(big, 0, deep);
  const small = pair ? [-1, 1].map((s) => arc(mid + s * half * 0.48, half * 0.34, foot + 0.5, foot + (crown - foot) * 0.68, 5)) : [];
  b.color = shade(tone, 0.92);
  b.flat(big, small, ([u, v]) => at(u, v, deep), n);
  for (const r of small) reveal(r, deep, deep + 1);
  if (pair) {
    b.color = DARK;
    b.flat(big, [], ([u, v]) => at(u, v, deep + back * 0.4), n);
  }
}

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
  const { steps, turns, ramp: table } = f.shape;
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
  const built = (n) => {
    const a = (360 * n + 205) % 360;
    return n < 2 || !(285 < a && a < 352);
  };

  const works = new Works();
  const YEARS = 16; // of the flight's seconds, for the whole of it
  const BAYS = steps / 2;
  for (let k = 0; k < turns * BAYS; k++) {
    const [n0, n1] = [k / BAYS, (k + 1) / BAYS];
    const nm = (n0 + n1) / 2;
    if (!built(nm)) continue;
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
      if (tall > 6) arcade(b, at, wide, tall, { half, foot: Math.min(0.8, tall * 0.05), crown: tall * 0.78, deep: 2.6, tone: shade(STONE, rnd(0.93, 1.05)) });
      else {
        b.color = STONE;
        b.quad(at(0, 0, 0), at(wide, 0, 0), at(wide, tall, 0), at(0, tall, 0));
      }
      // the ramp over it, its kerb, and the course below the kerb
      const back = (n) => (n + 1 > turns ? 13 : track(n)[0] - track(n + 1)[0] + 0.5);
      const cut = [0, 0.5, 1].map((c) => n0 + (n1 - n0) * c);
      for (let j = 0; j < 2; j++) {
        const [p, q] = [cut[j], cut[j + 1]];
        b.color = [0.47, 0.39, 0.28];
        b.quad(spot(p, 0, hi(p)), spot(q, 0, hi(q)), spot(q, -back(q), hi(q)), spot(p, -back(p), hi(p)), Array(4).fill(BARE));
        b.color = STONE;
        b.beam(spot(p, 0.15, hi(p) - 0.5), spot(q, 0.15, hi(q) - 0.5), 1.0, 1.0);
        if (rnd() < 0.72) b.beam(spot(p, -0.4, hi(p) + 0.45), spot(q, -0.4, hi(q) + 0.45), 0.9, 0.5);
      }
      if (n1 + 1 > turns) {
        // the end of the shell shows its thickness
        b.color = shade(STONE, 0.8);
        const [p, q] = [n0, n1];
        b.quad(spot(q, -13, hi(q) - 9), spot(p, -13, hi(p) - 9), spot(p, -13, hi(p)), spot(q, -13, hi(q)));
      }
      if (tall > 5) {
        const n = n1;
        const [z0, z1] = [lo(n), lo(n) + (hi(n) - lo(n)) * 0.86];
        const w = 1.15 / track(n)[0] / TAU;
        const [r0, r1] = [2.6, 0.9];
        b.color = shade(STONE, 1.03);
        const p = (s, o, z) => spot(n + s * w, o, z);
        b.quad(p(-1, r0, z0), p(1, r0, z0), p(1, r1, z1), p(-1, r1, z1));
        b.quad(p(1, r0, z0), p(1, -0.2, z0), p(1, -0.2, z1), p(1, r1, z1));
        b.quad(p(-1, -0.2, z0), p(-1, r0, z0), p(-1, r1, z1), p(-1, -0.2, z1));
        b.quad(p(-1, r1, z1), p(1, r1, z1), p(1, -0.2, z1), p(-1, -0.2, z1));
      }
      // where the facing stops, its cut end
      for (const [n, s] of [[n0, -1], [n1, 1]]) if (n > 1 && !built(n + (s * 0.5) / BAYS)) {
        b.color = [0.44, 0.33, 0.24];
        const q = [spot(n, 0, lo(n)), spot(n, -back(n) - 6, lo(n)), spot(n, -back(n) - 6, hi(n)), spot(n, 0, hi(n))];
        b.quad(...(s > 0 ? q : [...q].reverse()));
      }
    }, { foot: lo(nm) });
  }

  // the brick core, always ahead
  const C = [5, 4];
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
  const [Z1, Z2] = [0.76 * H, 0.9 * H];
  for (let i = 0; i < 6; i++) drum(39, (Z1 * i) / 6, (Z1 * (i + 1)) / 6, 22, 0.8 + 1.5 * i);
  drum(31, Z1, Z2, 18, 10.4);
  works.add(9.9, 0.6, (b) => {
    b.color = [0.36, 0.2, 0.13];
    b.flat(Array.from({ length: 44 }, (_, i) => [i, 0]).map(([i]) => ring(39, i, 44, Z1)), [], (p) => [p[0], p[1], Z1], [0, 0, 1], () => BARE);
  }, { foot: Z1 - 3 });
  works.add(11.6, 0.6, (b) => {
    b.color = [0.36, 0.2, 0.13];
    b.flat(Array.from({ length: 36 }, (_, i) => ring(31, i, 36, Z2)), [], (p) => [p[0], p[1], Z2], [0, 0, 1], () => BARE);
  }, { foot: Z2 - 3 });
  // broken off at different heights
  for (let i = 0; i < 18; i++) {
    const z = i === 2 ? H : H * (0.93 + 0.07 * Math.max(Math.sin(i * 0.7), 0) * rnd(0.6, 1));
    works.add(12 + i * 0.14, 0.6, (b) => {
      b.color = shade(BRICK, rnd(0.88, 1.1));
      const p = [ring(24, i, 18, 0), ring(24, i + 1, 18, 0), ring(18, i + 1, 18, 0), ring(18, i, 18, 0)].map(([x, y]) => [x - 0.05 * Z2, y]);
      const m = [0, 1].map((d) => (p[0][d] + p[1][d]) / 2);
      const n = [0, 1].map((d) => (p[2][d] + p[3][d]) / 2);
      b.prism([p[0], m, n, p[3]], Z2, z, { top: 0.995 });
      b.prism([m, p[1], p[2], n], Z2, z - rnd(0.4, 2.2), { top: 0.995 });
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
      const front = Math.exp(-(((((a / RAD - 314 + 540) % 360) - 180) / 25) ** 2));
      const [x, y] = [Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9];
      const r = (68 * Math.sqrt(1 - h * h * 0.92) - 6 * h) * (1 + 0.10 * rough(x + h * 2, y - h * 2)) + front * (26 * (1 - h) ** 0.6 + 9 * rough(x * 2.5 + h * 4, y * 2.5 + h * 6));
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
    scene.add(b.mesh(stuff({ key: "rock", rough: 0.7, grain: 0.55, color: "c *= 0.72 + 0.4 * vnoise(vec2(q.x * 0.22, q.y * 1.1));" })));
  }

  // --- cranes, huts, scaffolds, and stone on its way up -----------------------------------------

  const site = new Builder();
  const hooks = [];
  for (const [n, k] of [[1.32, 1.25], [1.66, 1], [1.93, 1.1], [2.36, 1], [2.66, 1], [3.02, 1.2], [3.38, 1], [3.72, 1], [4.1, 1]]) {
    const n2 = built(n) ? n : 2.19;
    const p = spot(n2, -4.5, track(n2)[1]);
    const h = crane(site, p, TAU * n2 + START, k);
    hooks.push([h, track(n2 - 1)[1] + 0.6]);
  }
  for (const [i, z] of [[2, Z1], [9, Z1], [15, Z1]]) {
    const p = ring(34.6, i * 2.2, 44, z);
    const a = (TAU * i * 2.2) / 44;
    hooks.push([crane(site, p, a, 1), track(4.6)[1] + 2]);
  }
  hooks.push([crane(site, [...spot(2.2, -9, 0).slice(0, 2), track(2.2)[1]], TAU * 2.2 + START + 1.1, 1.35), 24]);
  const huts = [];
  for (let i = 0; i < 26; i++) {
    const n = rnd(1.02, 4.6);
    if (!built(n) || !built(n + 0.04)) continue;
    const p = spot(n, -rnd(5.5, 7), track(n)[1] - 0.3);
    huts.push([p[0], p[1], p[2], TAU * n + START + Math.PI / 2, rnd(4, 6.5), 3, 2.3, [0.40, 0.31, 0.2], [0.34, 0.26, 0.15]]);
  }
  houses(site, huts, { chimney: null });
  // scaffolding on the core
  site.color = WOOD;
  for (const [r, n, z0, z1, from, to] of [[32.6, 60, Z1, Z2 + 3, 32, 42], [40.6, 72, 62, Z1 + 2, 61, 70]])
    for (let i = from; i <= to; i++) {
      site.beam(ring(r, i, n, z0), ring(r, i, n, z1), 0.2, 0.2);
      if (i < to) for (let z = z0 + 3; z < z1; z += 3.4) site.beam(ring(r, i, n, z), ring(r, i + 1, n, z), 0.16, 0.16);
    }
  // ladders leaning on the shell
  for (let i = 0; i < 16; i++) {
    const n = rnd(1.05, 4.4);
    if (!built(n)) continue;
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
    const n = rnd(1, 4.7);
    const d = rnd(0.012, 0.03);
    if (!built(n) || !built(n + d)) continue;
    const o = -rnd(1.4, 5);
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
  const shots = [
    [
      [0, 372, -232, 7, 60, -30, 44, 46],
      [9, 236, -250, 14, 10, -8, 50, 48],
      [17, 44, -214, 19, -30, -60, 36, 52],
      [25, -74, -150, 5.2, -20, -58, 20, 58],
      [31, -128, -72, 20, -40, -10, 34, 58],
      [37, ...round(1.82, 40, 8), 58],
      [43, ...round(1.62 + 0.35, 24, 9), 60],
      [49, ...round(2.1, 26, 10, [0.09, 0, 6]), 58],
      [57, ...spot(2.235, 34, 52), ...spot(2.33, -22, 40), 56],
      [64, ...spot(2.32, 26, 58), ...spot(2.44, -30, 50), 56],
      [70, ...spot(2.42, 40, 104), ...lean([5, 4, 96]), 54],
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
    fill: { height: H },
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
      mist.userData.show.value = free ? 0.6 : ramp([[60, 0.75], [72, 0.9], [76, 0.6], [81, 0.6], [82, 0], [100, 0], [106, 0.7]], t);
      return { shadows: !still };
    },
  });
}
