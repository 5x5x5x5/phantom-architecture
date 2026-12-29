// Adolf Loos's column for the Chicago Tribune, on the plot of the competition.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, LAMP, T, Works, beacon, car, column, flight, label, mass, person, puffs, ramp, shade, slice, smooth, strollers, stuff, traffic, trees, wall } from "./kit.js";
import { buildings, shores, steamer, town } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "The most beautiful office building", text: "In 1922 the Chicago Tribune offered $50,000 for a design. There were 263 entries from twenty-three countries. The winner, by John Mead Howells and Raymond Hood, stands on Michigan Avenue today." },
  { t: 14, title: "Entry no. 206", text: "Adolf Loos sent a Doric column. It is {height} m high, or 400 feet, which was the most the rules allowed. Its number suggests that it arrived just after the closing date." },
  { t: 30, title: "The doorway", text: "Two more Doric columns stand in the entrance. They are of an ordinary size, and they give the measure of the other one." },
  { t: 43, title: "Black granite", text: "Every flute has a window for each of the twenty-one floors. Loos was known for an essay against ornament. He said that he was replacing it with the quality of the material, which here is polished stone." },
  { t: 57, title: "One floor", text: "The floors in the shaft are discs of nineteen to twenty-four metres across. By our reckoning the lifts and stairs would fill the middle, with a ring of wedge-shaped rooms round them. It would not have been a good office building." },
  { t: 71, title: "Precedents", text: "He cited Trajan’s Column in Rome and the one in the Place Vendôme in Paris. We have stood them beside his. At about 35 and 44 m, they are roughly as high as its base." },
  { t: 84, title: "If not in Chicago", text: "“This huge, Greek Doric column will be built,” he wrote. “If not in Chicago, then in another city. If not for the Chicago Tribune, then for someone else. If not by me, then by another architect.” It received no prize and no mention." },
];

const G = 2.5; // the street
const STOREY = 3.75;
const BLACK = [0.034, 0.034, 0.038];
const [DX, DY] = [30.5, 41.4]; // the plot: 100 ft on the avenue, 135 ft 11 in deep
const Q = -Math.PI / 2; // drawn facing south, and turned to face west
const at = (x, y, z = 0) => [y, -x, G + z];
const [SWAP, KEEP] = [19, 26];

export async function make({ facts, load, stage }) {
  const plan = await load("michigan.json");
  const f = facts["tribune-column"];
  const H = f.size.height;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.30, 0.29, 0.28], shadow: 170, map: 3072 });
  const rnd = dice(206);
  const water = new Water({ size: 26000, height: 0, deep: [0.026, 0.040, 0.034], swell: 0.3 });
  scene.add(water.mesh);

  // --- the column --------------------------------------------------------------------------------

  const Z0 = 9 * STOREY;
  const Z1 = Z0 + 2 * STOREY;
  const Z2 = H - 7;
  const [FOOT, NECK, FLUTES] = [12.2, 9.4, 24];
  const radius = (z) => FOOT + (NECK - FOOT) * ((z - Z1) / (Z2 - Z1)) + 0.14 * Math.sin((Math.PI * (z - Z1)) / (Z2 - Z1));
  const step = (Z2 - Z1) / 21;
  const works = new Works();
  const glass = new Works();
  const holes = (wide, n, skip = () => false) => Array.from({ length: n * 9 }, (_, k) => [k % n, Math.floor(k / n)]).filter(([i, j]) => !skip(i, j)).map(([i, j]) => [((i + 0.5) * wide) / n, 0.72, j * STOREY + 0.95, j * STOREY + 3.05, true]);
  const local = (b, draw) => { // draw facing south, then turn to the avenue
    const n = b.p.length;
    draw();
    for (let i = n; i < b.p.length; i += 3) for (const a of [b.p, b.n]) [a[i], a[i + 1]] = [a[i + 1], -a[i]];
  };
  const T0 = SWAP + 0.6;
  works.add(T0, 0.9, (b) => local(b, () => {
    const o = { tone: BLACK, deep: 0.5, behind: [0.06, 0.06, 0.065], lamps: 0.4 };
    const [a, c] = [DX / 2, DY / 2];
    // the front in three pieces, round the doorway
    const front = holes(DX, 8);
    const near = (u0, u1) => front.filter((h) => h[0] > u0 && h[0] < u1).map((h) => [h[0] - u0, ...h.slice(1)]);
    const [d0, d1] = [a - 6.6, a + 6.6];
    wall(b, [-a, -c], [-6.6, -c], G, G + Z0, near(0, d0), o);
    wall(b, [6.6, -c], [a, -c], G, G + Z0, near(d1, DX), o);
    wall(b, [-6.6, -c], [6.6, -c], G + 12.6, G + Z0, near(d0, d1).filter((h) => h[2] > 14).map(([u, h, z0, z1, k]) => [u, h, z0 - 12.6, z1 - 12.6, k]), o);
    wall(b, [a, -c], [a, c], G, G + Z0, holes(DY, 11), o);
    wall(b, [a, c], [-a, c], G, G + Z0, holes(DX, 8), o);
    wall(b, [-a, c], [-a, -c], G, G + Z0, holes(DY, 11), o);
    b.color = shade(BLACK, 1.15);
    b.box([0, 0, G + Z0 - 0.9], [DX + 0.8, DY + 0.8, 0.95]);
    b.box([0, 0, G + Z0], [DX - 3, DY - 6, STOREY]);
    b.box([0, 0, G + Z0 + STOREY], [DX - 5.2, DY - 12, STOREY]);
  }));
  // the porch, with its two columns
  const recess = new Builder();
  local(recess, () => {
    const y = -DY / 2;
    const d = 5;
    const p = (u, v, k) => [u, y + k, G + v];
    recess.color = [0.15, 0.14, 0.13];
    recess.quad(p(-6.6, 0, d), p(6.6, 0, d), p(6.6, 12.6, d), p(-6.6, 12.6, d));
    recess.color = [0.075, 0.075, 0.08];
    recess.quad(p(-6.6, 0, 0), p(-6.6, 0, d), p(-6.6, 12.6, d), p(-6.6, 12.6, 0));
    recess.quad(p(6.6, 0, d), p(6.6, 0, 0), p(6.6, 12.6, 0), p(6.6, 12.6, d));
    recess.color = [0.30, 0.27, 0.22];
    recess.quad(p(-6.6, 12.6, 0), p(-6.6, 12.6, d), p(6.6, 12.6, d), p(6.6, 12.6, 0));
    recess.color = [0.33, 0.31, 0.28];
    recess.quad(p(-6.6, 0.02, 0), p(6.6, 0.02, 0), p(6.6, 0.02, d), p(-6.6, 0.02, d));
    // three pairs of doors, and glass over them
    for (const u of [-4.2, 0, 4.2]) {
      recess.color = [0.42, 0.28, 0.11];
      recess.box([u, y + d - 0.12, G], [2.9, 0.2, 3.9]);
      recess.color = [0.05, 0.05, 0.05];
      for (const e of [-0.68, 0.68]) recess.quad(...[[-0.52, 0.5], [0.52, 0.5], [0.52, 3.3], [-0.52, 3.3]].map(([a, v]) => p(u + e + a, v, d - 0.24)), Array(4).fill(LAMP));
      recess.quad(...[[-1.4, 4.4], [1.4, 4.4], [1.4, 10.6], [-1.4, 10.6]].map(([a, v]) => p(u + a, v, d - 0.05)), Array(4).fill(LAMP));
    }
    recess.color = shade(BLACK, 1.5);
    for (const x of [-2.6, 2.6]) column(recess, [x, y + 0.6, G], 12.6, 1.12, { order: "doric", sides: 20 });
    recess.color = shade(BLACK, 1.25);
    recess.box([0, y - 0.35, G + 12.6], [14.6, 1.3, 2.0]);
    recess.color = [0.72, 0.56, 0.24];
    for (let i = 0; i < 15; i++) recess.box([-5.6 + 0.8 * i, y - 1.02, G + 13.2], [0.12 + 0.36 * ((i * 7) % 3 !== 0), 0.06, 0.85]);
  });
  // the shaft comes down drum by drum
  const N = 10;
  const drum = (k) => Z1 + ((Z2 - Z1) * k) / N;
  const PER = 8;
  for (let k = 0; k < N; k++) {
    const start = T0 + 1.0 + 0.36 * k;
    works.add(start, 0.5, (b) => {
      const n = FLUTES * PER;
      const prof = (i, z) => { const u = (i % PER) / PER; const q = radius(z) * (1 - 0.052 * Math.sin(Math.PI * u) ** 0.8); const t = (TAU * i) / n; return [q * Math.cos(t), q * Math.sin(t), G + z]; };
      const [za, zb] = [drum(k), drum(k + 1)];
      b.color = BLACK;
      for (let i = 0; i < n; i++) {
        const no = (c, left) => { const [p, q] = left ? [prof(c - 1, za), prof(c, za)] : [prof(c, za), prof(c + 1, za)]; const d = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(...d); return [d[1] / l, -d[0] / l, 0.034]; };
        const mix = (c, left) => { if (c % PER === 0) return no(c, left); const [a, d] = [no(c, true), no(c, false)]; const m = [a[0] + d[0], a[1] + d[1], a[2] + d[2]]; const l = Math.hypot(...m); return m.map((x) => x / l); };
        b.quad(prof(i, za), prof(i + 1, za), prof(i + 1, zb), prof(i, zb), undefined, [mix(i, false), mix(i + 1, true), mix(i + 1, true), mix(i, false)]);
      }
    }, { foot: G, fall: 46 });
    glass.add(start, 0.5, (b) => {
      for (let j = 0; j < 21; j++) for (let i = 0; i < FLUTES; i++) {
        const [lo, hi] = [Z1 + step * (j + 0.24), Z1 + step * (j + 0.80)];
        if (lo < drum(k) || lo >= drum(k + 1)) continue;
        const a = (TAU * (i + 0.5)) / FLUTES;
        const q = (e, z) => { const r = radius(z) * 0.9495 + 0.07; const t = a + (e * 0.72) / r; return [r * Math.cos(t), r * Math.sin(t), G + z]; };
        b.color = [0.055, 0.06, 0.07];
        b.quad(q(-1, lo), q(1, lo), q(1, hi), q(-1, hi), Array(4).fill(rnd() < 0.5 ? LAMP : BARE));
        b.color = [0.10, 0.10, 0.105];
        b.beam(q(-1.1, lo - 0.06), q(1.1, lo - 0.06), 0.18, 0.16);
        b.beam(q(0, lo), q(0, hi), 0.08, 0.06);
      }
    }, { foot: G, fall: 46 });
  }
  works.add(T0 + 1.2 + 0.36 * N, 0.6, (b) => {
    b.color = shade(BLACK, 1.1);
    b.lathe([[NECK, Z2], [NECK + 0.25, Z2 + 0.1], [NECK + 0.25, Z2 + 0.35], [NECK + 0.5, Z2 + 0.5], [NECK + 1.7, Z2 + 1.3], [NECK + 3.2, Z2 + 2.2], [NECK + 4.2, Z2 + 2.9], [NECK + 4.6, H - 3.6]], [0, 0, G], 72);
    b.box([0, 0, G + H - 3.6], [32, 32, 3.6]);
    b.color = [0.10, 0.10, 0.10];
    b.box([0, 0, G + H], [31, 31, 0.05]);
  }, { foot: G, fall: 46 });
  const polish = "outgoingLight += vec3(0.006);";
  const granite = "{ float s = hash1(floor(q * 34.0)); c *= 1.0 + 0.9 * (s - 0.5) * ss(0.02, 0.004, px); vec2 g = vec2(lies ? q.x : q.x, q.y) / vec2(2.4, 1.25); float j = max(line(q.y, 1.25, 0.008, px), 0.0); c *= 1.0 + 0.5 * j; }";
  const stone = works.mesh(stuff({ key: "granite", gloss: 0.3, rough: 0.12, color: granite, glow: polish }));
  const lights = glass.mesh(stuff({ key: "granglass", gloss: 0.8, rough: 0 }), { cast: false });
  const black = stuff({ key: "granporch", gloss: 0.25, rough: 0.1, glow: "outgoingLight += diffuseColor.rgb * vec3(0.55, 0.42, 0.25) * (0.35 + 1.8 * uNight);" });
  const entrance = recess.mesh(black);
  scene.add(stone, lights, entrance);

  // --- the tower that won --------------------------------------------------------------------------------

  const won = new Builder();
  const LIME = [0.50, 0.465, 0.40];
  const holesIn = (n, wide, m) => Array.from({ length: n * m }, (_, k) => [((k % n) + 0.5) * (wide / n), 0.75, 6 + 4 * Math.floor(k / n), 8.4 + 4 * Math.floor(k / n), true]);
  mass(won, [0, 0], [40, 30], G, G + 100, 0, { front: [], back: [], left: [], right: [], tone: LIME });
  for (const [n, wide, side] of [[9, 40, 0], [7, 30, 1]]) for (const e of [-1, 1]) for (let i = 0; i <= n; i++) {
    const u = -wide / 2 + (wide * i) / n;
    const main = i % 3 === 0 || i === n;
    won.color = shade(LIME, main ? 1.06 : 0.98);
    const c = side ? [e * 20.3, u] : [u, e * 15.3];
    won.box([...c, G], main ? [1.8, 1.8, 104] : [0.9, 0.9, 97]);
    if (main) won.lathe([[0.9, 0], [0.2, 4.5], [0, 4.6]], [...c, G + 104], 4);
    if (i < n) for (let j = 0; j < 23; j++) {
      const m = u + wide / n / 2;
      const w = wide / n / 2 - 0.75;
      won.color = [0.05, 0.055, 0.06];
      const p = (a, z) => (side ? [e * 20.06, m + e * a, G + z] : [m - e * a, e * 15.06, G + z]);
      won.quad(p(-w, 8 + 4 * j), p(w, 8 + 4 * j), p(w, 10.6 + 4 * j), p(-w, 10.6 + 4 * j), Array(4).fill(rnd() < 0.4 ? LAMP : BARE));
    }
  }
  void holesIn;
  won.color = LIME;
  won.lathe([[10.8, 100], [10.8, 132], [11.3, 132.3], [11.3, 134], [8.6, 134], [8.6, 141], [0, 141]], [0, 0, G], 8, { from: TAU / 16, to: TAU / 16 + TAU });
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + TAU / 16;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    won.color = shade(LIME, 1.05);
    won.box([15.2 * c * 1.12, 13.2 * s, G + 100], [2, 2, 17], a);
    won.lathe([[1.1, 0], [0.2, 5], [0, 5.2]], [17 * c, 13.2 * s, G + 117], 4);
    won.tube(Array.from({ length: 9 }, (_, k) => { const t = (Math.PI / 2) * (k / 8); return [c * (17 - 6.5 * Math.sin(t)), s * (13.2 - 2.7 * Math.sin(t)), G + 112 + 14 * (1 - Math.cos(t))]; }), 0.7, 6);
    won.color = [0.05, 0.055, 0.06];
    const b = a + TAU / 16;
    const p = (u, z) => [10.02 * Math.cos(b) - u * Math.sin(b), 10.02 * Math.sin(b) + u * Math.cos(b), G + z];
    for (const u of [-1.9, 1.9]) won.quad(p(u - 1.1, 104), p(u + 1.1, 104), p(u + 1.1, 126), p(u - 1.1, 126), Array(4).fill(LAMP));
  }
  const uTop = { value: 999 };
  const winner = won.mesh(stuff({ key: "winner", rough: 0.25, head: "uniform float uTop;", uniforms: { uTop }, color: "if (vWorld.z + 14.0 * hash1(floor(vWorld.xz * 1.3) + floor(vWorld.y * 1.3) * 0.37) > uTop) discard;" }));
  scene.add(winner);

  // --- one floor -------------------------------------------------------------------------------------------

  const ZC = Z1 + step * 9; // the floor shown
  const cut = ZC + 2.4;
  const inner = radius(ZC) - 1.4;
  const floorAt = new Builder();
  floorAt.color = [0.36, 0.25, 0.15];
  floorAt.lathe([[inner + 0.3, 0], [0, 0]], [0, 0, G + ZC], 72);
  floorAt.color = [0.46, 0.44, 0.40];
  floorAt.lathe([[5.4, 0.02], [3.9, 0.02]], [0, 0, G + ZC], 48);
  const poche = new Builder();
  const TOPZ = G + cut;
  poche.color = [0.25, 0.085, 0.045];
  { // the wall, cut through between and at the windows
    const n = FLUTES * PER;
    for (let i = 0; i < n; i++) {
      const q = (c, out) => { const u = (c % PER) / PER; const r = out ? radius(cut) * (1 - 0.052 * Math.sin(Math.PI * u) ** 0.8) - 0.02 : inner; const t = (TAU * c) / n; return [r * Math.cos(t), r * Math.sin(t), TOPZ - 0.02]; };
      const pier = Math.abs(((i + 0.5) % PER) - PER / 2) > 2;
      const tall = pier ? 2.38 : 0.84;
      const down = (v, h) => [v[0], v[1], G + ZC + h];
      floorAt.color = [0.56, 0.53, 0.46];
      floorAt.quad(down(q(i + 1, false), 0), down(q(i, false), 0), down(q(i, false), tall), down(q(i + 1, false), tall));
      if (!pier) { floorAt.color = [0.40, 0.38, 0.34]; floorAt.quad(down(q(i, false), tall), down(q(i, true), tall), down(q(i + 1, true), tall), down(q(i + 1, false), tall)); continue; }
      poche.quad(q(i, false), q(i, true), q(i + 1, true), q(i + 1, false));
    }
  }
  const partition = (p, q, t = 0.22, high = 2.38) => {
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    floorAt.color = [0.58, 0.54, 0.46];
    floorAt.box([...m, G + ZC], [l, t, high - 0.03], a);
    poche.color = [0.25, 0.085, 0.045];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const o = (u, v) => [m[0] + c * u - s * v, m[1] + s * u + c * v, TOPZ - 0.015];
    poche.quad(o(-l / 2, -t / 2), o(l / 2, -t / 2), o(l / 2, t / 2), o(-l / 2, t / 2));
  };
  const ringWall = (r, gaps, n = 96) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (gaps(t)) continue; const p = (k) => [r * Math.cos((TAU * k) / n), r * Math.sin((TAU * k) / n)]; partition(p(i), p(i + 1), 0.2); } };
  const ROOMS = 12;
  ringWall(5.5, (t) => { const u = (t * ROOMS) % 1; return u > 0.36 && u < 0.62; });
  ringWall(3.8, (t) => { const u = (t * 4) % 1; return u > 0.40 && u < 0.60; });
  for (let i = 0; i < ROOMS; i++) { const a = (TAU * i) / ROOMS; partition([5.6 * Math.cos(a), 5.6 * Math.sin(a)], [inner * Math.cos(a), inner * Math.sin(a)], 0.16); }
  for (const [p, q] of [[[-3.7, 0], [3.7, 0]], [[0, 0], [0, 3.7]], [[-1.9, -3.2], [-1.9, 0]], [[1.9, -3.2], [1.9, 0]]]) partition(p, q, 0.18);
  for (const [x, y] of [[-1.7, 1.5], [1.7, 1.5]]) { floorAt.color = [0.22, 0.22, 0.24]; floorAt.box([x, y, G + ZC], [1.9, 1.9, 2.2]); poche.color = [0.12, 0.12, 0.13]; poche.box([x, y, G + ZC + 2.2], [1.9, 1.9, 0.02]); }
  for (let i = 0; i < 9; i++) { floorAt.color = shade([0.5, 0.47, 0.42], 0.8 + 0.05 * i); floorAt.box([-1.4 + 0.35 * i, -1.4, G + ZC], [0.33, 1.7, 0.18 * (i + 1)]); }
  const workers = [];
  for (let i = 0; i < ROOMS; i++) {
    const a = (TAU * (i + 0.5)) / ROOMS;
    const o = (r, u) => [r * Math.cos(a) - u * Math.sin(a), r * Math.sin(a) + u * Math.cos(a)];
    floorAt.color = [0.20, 0.12, 0.07];
    floorAt.box([...o(8.4, 0.1), G + ZC], [0.8, 1.5, 0.76], a);
    floorAt.color = [0.74, 0.72, 0.66];
    floorAt.box([...o(8.35, 0.25), G + ZC + 0.76], [0.42, 0.5, 0.03], a + 0.1);
    floorAt.color = [0.27, 0.17, 0.09];
    floorAt.box([...o(7.4, 0.1), G + ZC], [0.5, 0.5, 0.46], a);
    floorAt.box([...o(6.2, 1.15), G + ZC], [1.1, 0.4, 1.4], a);
    if (i % 4 !== 3) workers.push({ from: [...o(7.45, 0.1), G + ZC - 0.35], turn: a, tint: DRESS.dark[i % 6] });
  }
  workers.push({ from: [4.6, 0, G + ZC], to: [0, 4.6, G + ZC], speed: 0.8, back: true, tint: DRESS.dark[2] });
  const storey = floorAt.mesh(stuff({ key: "floor", rough: 0.15, glow: "outgoingLight += diffuseColor.rgb * 0.22;" }));
  const edges = poche.mesh(stuff({ key: "cutfloor", rough: 0.05, glow: "outgoingLight += diffuseColor.rgb * 0.3;" }), { cast: false });
  const staff = traffic(person("plain"), workers);
  const plate = [storey, edges, staff];
  scene.add(...plate);
  const plane = new T.Plane(new T.Vector3(0, 0, -1), 500);
  slice(stage, scene, plane, (o) => o !== stone && o !== lights);

  // --- the two that he cited ---------------------------------------------------------------------------------

  const pair = new Works();
  const cited = (start, [x, y], r, high, ped, wide, tone, figure) => pair.add(start, 1.3, (b) => {
    b.color = tone;
    b.box([x, y, G], [wide + 1.2, wide + 1.2, 1]);
    b.box([x, y, G + 1], [wide, wide, ped - 1.8]);
    b.box([x, y, G + ped - 0.8], [wide + 0.9, wide + 0.9, 0.8]);
    b.lathe([[r * 1.35, 0], [r * 1.35, r * 0.4], [r * 1.02, r * 0.75], [r, r], [r * 0.9, high - r * 1.1], [r * 1.25, high - r * 0.6]], [x, y, G + ped], 40);
    b.box([x, y, G + ped + high - r * 0.6], [r * 2.9, r * 2.9, r * 0.6]);
    b.lathe([[r * 0.75, 0], [r * 0.75, 1.2], [r * 0.8, 1.4], [0, 2.2]], [x, y, G + ped + high], 20);
    b.color = figure;
    b.lathe([[0.7, 0], [0.75, 1.4], [0.55, 2.7], [0.2, 3.0], [0.33, 3.3], [0.3, 3.7], [0, 3.9]], [x, y, G + ped + high + 2], 10);
  });
  const [TRAJAN, VENDOME] = [[6, -58], [27, -70]];
  cited(72.2, TRAJAN, 1.85, 29.8, 5.3, 6.2, [0.60, 0.56, 0.48], [0.28, 0.24, 0.14]);
  cited(73.2, VENDOME, 1.8, 34, 6.2, 6.4, [0.13, 0.17, 0.14], [0.13, 0.17, 0.14]);
  const band = `{ vec2 o = vWorld.xy - (abs(vWorld.y - (${TRAJAN[1].toFixed(1)})) < 8.0 ? vec2(${TRAJAN.map((v) => v.toFixed(1))}) : vec2(${VENDOME.map((v) => v.toFixed(1))})); if (length(o) < 2.4 && vWorld.z > 10.0) { float t = atan(o.y, o.x) / 6.28318; float v = vWorld.z / 1.35 + t; float g = abs(fract(v) - 0.5); c *= 1.0 - 0.45 * ss(0.44, 0.49, g) * ss(0.6, 0.1, px); vec2 r = vec2((floor(v) + t) * 9.0, v); c *= 0.75 + 0.5 * mix(vnoise(r * vec2(2.3, 5.0)), 0.5, ss(0.15, 0.6, px)); } }`;
  const others = pair.mesh(stuff({ key: "cited", rough: 0.25, color: band }));
  scene.add(others);

  // --- Chicago ---------------------------------------------------------------------------------------------------

  const near = (x, y) => Math.abs(x) < 34 && Math.abs(y) < 30;
  const list = buildings(plan, near);
  const taken = list.map((o) => o.rings[0].reduce((a, p) => [a[0] + p[0] / o.rings[0].length, a[1] + p[1] / o.rings[0].length], [0, 0]));
  const fill = (x0, x1, y0, y1, keep, [lo, hi]) => { for (let x = x0; x < x1; x += 27) for (let y = y0; y < y1; y += 31) {
    if (rnd() > keep || taken.some((p) => Math.abs(p[0] - x) < 30 && Math.abs(p[1] - y) < 30)) continue;
    const [w, d] = [rnd(11, 13), rnd(12, 15)];
    list.push({ height: rnd(lo, hi), lean: 0, seed: rnd(), rings: [[[x - w, y - d], [x + w, y - d], [x + w, y + d], [x - w, y + d]]] });
  } };
  fill(-560, -90, 40, 110, 0.7, [9, 26]);
  fill(60, 230, 40, 100, 0.75, [8, 22]);
  fill(60, 420, 130, 640, 0.35, [8, 24]);
  fill(-300, -90, 130, 520, 0.45, [8, 30]);
  fill(-90, 520, -290, -270, 0.5, [8, 20]);
  fill(-430, -110, -560, -240, 0.7, [24, 62]);
  fill(-90, 60, -560, -330, 0.5, [12, 40]);
  scene.add(town(list, { lit: 0.12 }));
  const own = new Builder();
  own.color = [0.42, 0.30, 0.22]; // the paper's own works, behind
  own.box([62, 2, G], [66, 46, 24]);
  own.color = [0.33, 0.24, 0.18];
  for (let i = 0; i < 4; i++) own.box([42 + 14 * i, 2, G + 24], [8, 34, 3.4]);
  const white = [0.72, 0.71, 0.67];
  own.color = white; // the Wrigley Building
  own.prism([[-146, -96], [-98, -116], [-92, -66], [-140, -66]], G, G + 66);
  own.box([-108, -90, G + 66], [18, 18, 40]);
  own.box([-108, -90, G + 106], [20, 20, 1.6]);
  own.box([-108, -90, G + 107.6], [13, 13, 9]);
  own.lathe([[6, 0], [6, 7], [6.5, 7.3], [4, 9], [3.4, 14], [0, 19]], [-108, -90, G + 116], 12);
  own.color = [0.10, 0.10, 0.10];
  const towers = own.mesh(stuff({ key: "wrigley", window: [2.7, 3.9, 1.25, 2.2], lit: 0.25, rough: 0.12 }));
  scene.add(towers);
  const faces = new Builder();
  for (const [x, y, u, v] of [[-98.9, -90, 0, 1], [-108, -99.1, 1, 0], [-117.1, -90, 0, -1], [-108, -80.9, -1, 0]]) for (const [r, tone, o] of [[3.1, [0.1, 0.1, 0.1], 0], [2.8, [0.85, 0.84, 0.78], 0.06]]) { faces.color = tone; faces.flat(Array.from({ length: 28 }, (_, i) => [r * Math.cos((TAU * i) / 28), r * Math.sin((TAU * i) / 28)]), [], ([a, z]) => [x + u * a + v * o, y + v * a - u * o, G + 97 + z], [v, -u, 0], () => LAMP); }
  scene.add(faces.mesh(stuff({ key: "clock", rough: 0 }), { cast: false }));

  const AVE = -57;
  const shore = stuff({ key: "loop", rough: 0.2, grain: 0.1, color: /* glsl */ `if (N.z > 0.5) { vec2 w = vWorld.xy; float s = vnoise(w * 0.03);
      vec3 road = mix(vec3(0.115, 0.112, 0.108), vec3(0.155, 0.15, 0.142), 0.5 * s + 0.5 * fine), walk = vec3(0.33, 0.315, 0.285) * (0.92 + 0.14 * fine) * (1.0 - 0.3 * max(line(w.x, 1.6, 0.012, px), line(w.y, 1.6, 0.012, px)));
      float ave = abs(w.x + 57.0); float d = length(w);
      vec3 lot = mix(vec3(0.23, 0.205, 0.17), vec3(0.17, 0.16, 0.10), ss(0.4, 0.7, fbm(w * 0.02)));
      vec2 g = abs(fract((w + vec2(29.0, -28.0)) / vec2(122.0, 104.0)) - 0.5) * vec2(122.0, 104.0);
      float street = max(ss(52.5 - px, 52.5 + px, g.x), ss(43.5 - px, 43.5 + px, g.y)), side = max(ss(49.0 - px, 49.0 + px, g.x), ss(40.0 - px, 40.0 + px, g.y));
      c = mix(mix(lot, walk, side * (1.0 - street)), road, street);
      c = mix(c, walk, ss(24.0 + px, 24.0 - px, ave)); c = mix(c, road, ss(16.0 + px, 16.0 - px, ave));
      c = mix(c, vec3(0.42, 0.41, 0.38), ss(0.09 + px, 0.05, min(abs(ave - 5.3), abs(ave - 10.6))) * step(0.5, fract(w.y / 9.0)) * min(1.0, 0.14 / px));
      if (w.x > -33.0 && w.x < 44.0 && w.y > -100.0 && w.y < 21.0) c = walk * 1.08;
      vec3 out_ = mix(vec3(0.21, 0.17, 0.135), vec3(0.13, 0.13, 0.12), hash1(floor(w / vec2(17.0, 13.0)))); c = mix(c, mix(out_, road, 0.7 * street), ss(1500.0, 1800.0, d)); }
      else c = vec3(0.27, 0.25, 0.22);`, glow: "if (lies) { vec2 w = vWorld.xy; float a = abs(w.x + 57.0) - 18.0; float p = (fract(w.y / 30.0) - 0.5) * 30.0; outgoingLight += diffuseColor.rgb * vec3(5.0, 3.2, 1.6) * uNight * exp(-(a * a + p * p) * 0.012); outgoingLight += vec3(1.0, 0.62, 0.28) * uNight * 0.05 * ss(600.0, 1500.0, length(w)) * vnoise(w * 0.05); }" });
  scene.add(shores(plan, shore));
  // the Michigan Avenue Bridge and its four houses
  const span = new Builder();
  span.color = [0.16, 0.155, 0.15];
  span.box([AVE, -168, G - 0.6], [34, 104, 0.75]);
  span.color = [0.20, 0.21, 0.20];
  for (const e of [-1, 1]) {
    for (let i = 0; i < 8; i++) { const [p, q] = [i, i + 1].map((k) => -212 + 11 * k); const low = (y) => G - 1.4 - 3.4 * (Math.abs(y + 168) / 44) ** 2; span.beam([AVE + e * 16, p, low(p)], [AVE + e * 16, q, low(q)], 0.7, 0.7); span.beam([AVE + e * 16, p, low(p)], [AVE + e * 16, p, G], 0.35, 0.35); }
    span.box([AVE + e * 17.2, -168, G], [0.3, 92, 1.15]);
    span.color = [0.50, 0.465, 0.39];
    for (const y of [-118, -218]) { span.box([AVE + e * 20.5, y, 0], [8, 9, 11.5]); span.box([AVE + e * 20.5, y, 11.5], [9, 10, 0.8]); span.lathe([[4.6, 0], [3.4, 2.6], [0, 4]], [AVE + e * 20.5, y, 12.3], 4, { from: TAU / 8, to: TAU / 8 + TAU }); }
    span.color = [0.20, 0.21, 0.20];
  }
  scene.add(span.mesh(stuff({ key: "span", rough: 0.15 })));

  // --- traffic, people, lamps, boats ---------------------------------------------------------------------------------

  const tints = [[0.03, 0.03, 0.035], [0.03, 0.03, 0.035], [0.05, 0.06, 0.12], [0.17, 0.04, 0.03], [0.05, 0.10, 0.07], [0.26, 0.22, 0.13]];
  const cars = [];
  for (const [x, d] of [[-8.0, -1], [-2.8, -1], [2.8, 1], [8.0, 1]]) for (let i = 0; i < 13; i++) cars.push({ from: [AVE + x, -d * 620, G], to: [AVE + x, d * 620, G], speed: 8 + Math.abs(x) * 0.12, phase: (i + rnd(0, 0.35)) / 13, tint: tints[Math.floor(rnd() * 6)] });
  for (const y of [76, -20, 180]) for (const d of [-1, 1]) for (let i = 0; i < 5; i++) cars.push({ from: [-d * 460, y + 2.6 * d + (y < 0 ? 46 : 0), G], to: [d * 460, y + 2.6 * d + (y < 0 ? 46 : 0), G], speed: 7, phase: rnd(), tint: tints[Math.floor(rnd() * 6)] });
  const motors = traffic(car({ roof: [0.03, 0.03, 0.03], long: 4.3 }), cars, { shade: null, gloss: 0.4, lit: [2.4, 1.9, 1.2] });
  const people = strollers(230, (r) => (r() < 0.55 ? [r(-38, -23), r(-98, 90), G] : r() < 0.6 ? [r(-80, -74), r(-60, 200), G] : [r(-20, 24), r(-96, -24), G]), { seed: 6, era: "hat", tones: DRESS.dark, stride: 16, z: G, shade: null });
  const door = strollers(9, (r) => [r(-26, -22), r(-6, 6), G], { seed: 8, era: "hat", tones: DRESS.dark, stride: 6, z: G, shade: null });
  const lamps = new Builder();
  const posts = new Builder();
  posts.color = [0.05, 0.06, 0.055];
  for (const e of [-1, 1]) for (let y = -105; y < 420; y += 30) { const x = AVE + e * 18; posts.tube([[x, y, G], [x, y, G + 4.6]], (t) => 0.13 - 0.06 * t, 6); lamps.lathe([[0, 0], [0.32, 0.35], [0.26, 0.8], [0, 1]], [x, y, G + 4.6], 8); }
  const green = trees(Array.from({ length: 14 }, (_, i) => [-29, -95 + 9 * i, G, rnd(5.5, 7)]).filter((p) => p[1] < -26 || p[1] > 24), { fine: true, seed: 9 });
  const barge = steamer({ long: 74, stacks: 1, decks: 1, hull: [0.10, 0.07, 0.06], stack: [0.08, 0.08, 0.08] });
  const boats = traffic(barge, [{ from: [900, -225, 0], to: [-60, -172, 0], speed: 2.2, phase: 0.3, back: true }, { from: [1600, 300, 0], to: [900, -2300, 0], speed: 4, phase: 0.6 }, { from: [2100, -900, 0], to: [1500, 2500, 0], speed: 4, phase: 0.2 }]);
  const smoke = puffs(Array.from({ length: 26 }, () => { const o = list[Math.floor(rnd() * list.length)]; const p = o.rings[0][0]; return [p[0], p[1], G + o.height + 1, rnd(12, 24), rnd(0.4, 0.9)]; }).flatMap((p) => [0, 1, 2, 3, 4].map(() => [p[0] + rnd(-1, 1), p[1] + rnd(-1, 1), ...p.slice(2)])), { rise: 80, speed: 0.045, drift: [0.8, -0.4], strength: 0.45, color: "uCloudLit * 0.6 + uHorizon * 0.3" });
  scene.add(motors, people, door, lamps.mesh(beacon([1.0, 0.8, 0.52], { night: 5, day: 0.7 }), { cast: false }), posts.mesh(stuff({ key: "posts" })), green, boats, smoke);
  water.hide = [people, door, motors, smoke, green, storey, edges, staff];

  const names = new T.Group();
  for (const [s, [x, y], z, tall] of [["Trajan", TRAJAN, 46, 4.4], ["Vendôme", VENDOME, 54, 4.4], ["Loos", [0, 0], H + 10, 5.6]]) { const o = label([s], { tall }); o.position.set(x, y, G + z); names.add(o); }
  scene.add(names);

  // --- the flight --------------------------------------------------------------------------------------------------------

  const shots = [
    [
      [0, -40, -560, 128, -30, 0, 58, 42],
      [7, -92, -330, 62, -18, 0, 68, 48],
      [12, -58, -236, 34, -4, 0, 70, 54],
      [20, -52, -206, 26, 0, 0, 66, 58],
      [26, -62, -150, 20, 0, 0, 62, 62],
      [30, -66, -88, 12, 0, 0, 44, 62],
    ],
    [
      [30, -44.5, -24, G + 2.0, -20, 0, G + 10, 62],
      [35, -40, -9, G + 1.8, -18, 1, G + 8, 62],
      [39, -31, 2.2, G + 1.8, -16, 0.4, G + 7.5, 64],
      [43, -40, 12, G + 6, -14, 2, G + 26, 62],
    ],
    [
      [43, -31, -19, G + 38, -4, 0, G + 58, 58],
      [49, -20, -21, G + 74, 0, 0, G + 80, 58],
      [54, -28, -20, G + 101, -2, 0, G + 112, 56],
      [57, -44, -30, G + 122, 0, 0, G + 112, 54],
    ],
    [
      [57, -34, -27, G + 118, 0, 0, G + 82, 50],
      [61, -20, -17, G + ZC + 26, 0, 0, G + ZC + 1, 50],
      [65, -6, -15, G + ZC + 17, 0, -0.5, G + ZC + 1, 52],
      [71, 10, -12, G + ZC + 15.5, 0, 0, G + ZC + 1, 52],
    ],
    [
      [71, -50, -188, 16, 8, -34, 48, 54],
      [77, -56, -170, 22, 6, -34, 52, 56],
      [84, -72, -150, 34, 4, -30, 58, 56],
    ],
    [
      [84, -150, 96, 26, 0, 0, 60, 54],
      [89, -96, 22, 22, 0, 0, 64, 60],
      [94, -60, -140, 44, 0, 0, 62, 56],
      [102, -68, -410, 92, -20, 0, 62, 44],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { height: H },
    credit: `City: ${plan.credit}`,
    near: (t) => (t > 30 && t < 71 ? 0.25 : 1),
    orbit: { target: [0, 0, 62], radius: [50, 1500], start: [280, -2.4, 0.2], low: 4, fov: 48 },
    hours: [[0, 13.6], [30, 15.4], [43, 16.2], [56.9, 17], [57.1, 13], [70.9, 13.6], [71.1, 15], [83.9, 16.4], [84.1, 18.7], [102, 20.1]],
    declination: 14,
    haze: [[0, 5200], [101, 5200]],
    exposure: [[0, 1.2], [30, 1.3], [84, 1.35], [92, 1.6], [101, 2.2]],
    each({ t, free }) {
      const time = free ? 1e9 : t;
      works.now.value = glass.now.value = time;
      pair.now.value = free ? 1e9 : t < 84 ? t : -1;
      others.visible = free || (t > 72 && t < 84);
      names.visible = !free && t > 74 && t < 84;
      for (const o of names.children) o.material.opacity = ramp([[74.4, 0], [75.6, 1], [82.6, 1], [83.4, 0]], t);
      entrance.visible = time > T0 + 0.6;
      uTop.value = 175 * (1 - smooth(16.4, SWAP + 0.4, time));
      winner.visible = time < SWAP + 0.4;
      const open = !free && t > 57.4 && t < 71;
      plane.constant = open ? G + (H + 2 + (cut - H - 2) * smooth(57.4, 61.4, t)) : 500;
      for (const o of plate) o.visible = open;
      const small = !free && t >= 30 && t < 71;
      sky.focus.set(0, 0, small && t > 43 ? 70 : 20);
      sky.reach = small ? 62 : free ? 260 : 190;
      return { shadows: !free && ((t > 15 && t < KEEP) || (t > 57 && t < 62) || (t > 71 && t < 76)) };
    },
  });
}
