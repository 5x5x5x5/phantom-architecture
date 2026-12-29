// The Hotel Attraction, after Joan Matamala's drawings, in the New York of 1908.

import { Air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { DRESS, LAMP, T, beacon, cart, flight, ground, label, person, puffs, ramp, shade, slice, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { bridge, buildings, liberty, piers, shores, steamer, town } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "New York, 1908", text: "Two businessmen are said to have asked Antoni Gaudí for a hotel in New York. No client is named and no site is known. Later writers put it in lower Manhattan, so we have too, on blocks near the Hudson." },
  { t: 14, title: "One witness", text: "All of this comes from Joan Matamala, a sculptor whose father had worked for Gaudí. He was about fifteen in 1908. He wrote the story down in 1956, and drew what you see here." },
  { t: 27, title: "Guest rooms", text: "The rooms fill the outer buildings, whose fronts ripple like that of the Casa Milà. Matamala says the colour grew stronger with height, from earth and green at the foot to glazed domes. The tiles are ours, after Gaudí’s own roofs." },
  { t: 41, title: "A shell, not a cage", text: "The usual figure for the height is {height} m, though labels on one drawing come to about 310. The skyscrapers around it are frames of steel hung with stone. The shape of this one suggests a shell in compression, though one account says it was to be built in the American way." },
  { t: 54, title: "The public middle", text: "Five dining halls stand one above another, each fourteen metres high, for America, Europe, the Orient, Australia and Africa. Over them come an exhibition floor and a theatre." },
  { t: 68, title: "Homage to America", text: "Above the theatre is a hall 125 m high with a Statue of Liberty in it. The drawing gives the statue no size that we could find. Ours is a guess." },
  { t: 82, title: "Nothing to fail", text: "No letter, contract or invoice survives, and Gaudí’s early biographers do not mention the hotel. The architect Luis Gueilburt calls it invented. What we have for certain is some ten drawings by Matamala, one of them dated 1952." },
  { t: 95, title: "The star", text: "The Singer Tower, finished that year, was the tallest building in the world at 187 m. Whoever first thought of this one, New York built nothing as high until 1931." },
];

const TURN = -0.226; // the streets here run thirteen degrees off north
const [CT, ST] = [Math.cos(TURN), Math.sin(TURN)];
const R = (x, y) => [x * CT - y * ST, x * ST + y * CT];
const BASE = 2.5;
const STONE = [0.55, 0.45, 0.33];
const TILE = { green: [0.105, 0.23, 0.165], blue: [0.095, 0.165, 0.25], gold: [0.52, 0.34, 0.11], white: [0.60, 0.56, 0.48], red: [0.36, 0.125, 0.075] };

export async function make({ facts, load, stage }) {
  const plan = await load("downtown.json");
  const f = facts["hotel-attraction"];
  const H = f.size.height;
  const TOP = 0.92 * H;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.29, 0.27, 0.24], shadow: 260, map: 3072 });
  const rnd = dice(1908);
  const water = new Water({ size: 24000, height: 0, deep: [0.018, 0.034, 0.036], swell: 0.5 });
  scene.add(water.mesh);

  // --- the hotel -------------------------------------------------------------------------------------

  // each tower: middle, radius at the ground, height; its radius falls as the root of the height left
  const MAIN_R = 45;
  const TOWERS = [
    { at: [0, 0], r: MAIN_R, h: TOP, cap: "gold", cols: 16, from: 0.60, to: 0.86, rows: 5 },
    { at: [44, 0], r: 13.5, h: 0.68 * H, cap: "blue", cols: 12, from: 0.10, to: 0.72, rows: 12 },
    { at: [-44, 0], r: 13.5, h: 0.64 * H, cap: "green", cols: 12, from: 0.10, to: 0.72, rows: 12 },
    { at: [0, -40], r: 24, h: 0.68 * H, cap: "green", cols: 14, from: 0.10, to: 0.74, rows: 13 },
    { at: [0, 40], r: 24, h: 0.66 * H, cap: "blue", cols: 14, from: 0.10, to: 0.74, rows: 13 },
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => ({ at: [33 * a, 33 * b], r: 15, h: 0.47 * H, cap: i % 2 ? "red" : "gold", cols: 9, from: 0.12, to: 0.74, rows: 9 })),
  ];
  const wide = (tw, z) => tw.r * Math.sqrt(Math.max(1 - z / tw.h, 0));
  const steps = (tw, z0 = 0, z1 = tw.h, n = 40) => Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * Math.sin((Math.PI / 2) * (i / n)));
  const [shell, lining, panes, cutaway, lines, rooms] = Array.from({ length: 6 }, () => new Builder());
  TOWERS.forEach((tw, k) => {
    const p = [...R(...tw.at), BASE];
    const zs = steps(tw);
    zs.slice(1).forEach((z, i) => {
      const u = zs[i] / tw.h;
      const band = u > 0.80 ? TILE[tw.cap] : u > 0.77 ? TILE.white : u > 0.745 ? TILE.red : Math.abs(u - 0.07) < 0.02 ? shade(STONE, 0.8) : shade(STONE, 1 + 0.10 * u);
      shell.color = band;
      shell.lathe([[wide(tw, zs[i]), zs[i]], [wide(tw, z), z]], p, k ? 40 : 64);
    });
    lining.color = k ? [0.42, 0.37, 0.30] : [0.60, 0.53, 0.42];
    const inside = zs.filter((z) => z < tw.h * 0.985);
    lining.lathe(inside.map((z) => [Math.max(wide(tw, z) - 1.3, 0.1), z]), p, k ? 32 : 64, { flip: -1 });
    // ribs that run up to the tip
    const n = k ? 12 : 16;
    for (let i = 0; i < n; i++) {
      const a = TURN + (TAU * (i + 0.5)) / n;
      shell.color = shade(STONE, 1.12);
      shell.tube(zs.filter((z, j) => j % 2 === 0 && z < tw.h * 0.97).map((z) => { const r = wide(tw, z) + 0.1; return [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a), BASE + z]; }), (t) => (k ? 0.5 : 0.85) * (1.05 - 0.6 * t), 5);
      const l = zs.filter((z, j) => j % 3 === 0).map((z) => [p[0] + wide(tw, z) * Math.cos(a), p[1] + wide(tw, z) * Math.sin(a), BASE + z]);
      for (let j = 1; j < l.length; j++) lines.beam(l[j - 1], l[j], k ? 0.24 : 0.34, k ? 0.24 : 0.34, [0, 0, 1], false);
    }
    for (let j = 1; j < 12; j++) { const z = tw.h * (1 - (1 - j / 12) ** 1.4); const r = wide(tw, z); const ring = Array.from({ length: 28 }, (_, i) => [p[0] + r * Math.cos((TAU * i) / 28), p[1] + r * Math.sin((TAU * i) / 28), BASE + z]); ring.forEach((a, i) => lines.beam(a, ring[(i + 1) % 28], 0.16, 0.16, [0, 0, 1], false)); }
    // arched lights in rows
    for (let j = 0; j < tw.rows; j++) for (let i = 0; i < tw.cols; i++) {
      const z = tw.h * (tw.from + ((tw.to - tw.from) * (j + 0.2)) / tw.rows);
      const tall = ((tw.to - tw.from) * tw.h * (k ? 0.62 : 0.66)) / tw.rows;
      const a = TURN + (TAU * (i + (k ? 0 : 0))) / tw.cols;
      const w = Math.min((0.24 * TAU * wide(tw, z)) / tw.cols, k ? 1.7 : 2.6);
      const at = (u, v) => { const r = wide(tw, z + v) + 0.16; const t = a + u / r; return [p[0] + r * Math.cos(t), p[1] + r * Math.sin(t), BASE + z + v]; };
      const arch = [[-w, 0], [w, 0], [w, tall * 0.55], [w * 0.7, tall * 0.84], [0, tall], [-w * 0.7, tall * 0.84], [-w, tall * 0.55]];
      panes.color = [0.045, 0.055, 0.065];
      const lit = Array(4).fill(rnd() < (k ? 0.55 : 1) ? LAMP : [0, 0, 0, 0]);
      const P = arch.map(([u, v]) => at(u, v));
      panes.quad(P[0], P[1], P[2], P[6], lit);
      panes.quad(P[6], P[2], P[3], P[5], lit);
      panes.tri(P[5], P[3], P[4], lit.slice(0, 3));
      shell.color = i % 2 ? TILE.white : shade(TILE[tw.cap], 1.2);
      shell.tube([P[0], P[6], P[5], P[4], P[3], P[2], P[1]], k ? 0.3 : 0.45, 4);
    }
    // the cut edge of the wall, in the plane of the section
    if (tw.at[0] === 0) zs.slice(1).forEach((z, i) => {
      for (const s of [-1, 1]) {
        const [a, b_] = [zs[i], z].map((h) => [wide(tw, h), Math.max(wide(tw, h) - 1.5, 0)]);
        const q = (v, h) => [...R(0.05, tw.at[1] + s * v), BASE + h];
        cutaway.color = [0.34, 0.125, 0.07];
        const quad = [q(a[1], zs[i]), q(a[0], zs[i]), q(b_[0], z), q(b_[1], z)];
        if (Math.hypot(...R(0, tw.at[1] + s * a[0])) > 0 && (k === 0 || (s > 0) === (tw.at[1] > 0) || Math.abs(tw.at[1]) - a[0] > wide(TOWERS[0], zs[i]))) cutaway.quad(...(s > 0 ? quad.reverse() : quad));
      }
    });
  });
  // the low bodies of rooms on arcades, their fronts in waves
  const LOW = [-1, 1].flatMap((a) => [[-55, 0.33], [55, 0.37]].map(([y, t]) => ({ at: [24 * a, y], r: 15, top: t * H })));
  const [W0, W1] = [12.6, 88.6];
  for (const { at: c, r, top } of LOW) {
    const p = R(...c);
    const n = 72;
    const wave = (a, z) => r - 0.9 + 0.9 * Math.cos(9 * a - z * 0.061);
    const m = 38;
    const ids = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => {
      const [a, z] = [(TAU * i) / n, W0 + ((W1 - W0) * j) / m];
      const at = (aa, zz) => { const q = wave(aa, zz); return [p[0] + q * Math.cos(aa), p[1] + q * Math.sin(aa), BASE + zz]; };
      const [e, g, h] = [at(a, z), at(a + 0.02, z), at(a, z + 0.3)];
      const [u, v] = [g.map((x, d) => x - e[d]), h.map((x, d) => x - e[d])];
      const no = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...no);
      shell.color = j % 4 === 0 ? shade(STONE, 1.18) : shade(STONE, 1.02);
      return shell.vertex(e, no.map((x) => x / l), [0, 0, 0, 0]);
    }));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) shell.i.push(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j][i], ids[j + 1][i + 1], ids[j + 1][i]);
    // balconies with iron, floor by floor, and doors behind them
    for (let j = 0; j < 19; j++) for (let i = 0; i < 18; i++) {
      const z = W0 + 1 + 4 * j;
      const a = (TAU * (i + (j % 2) * 0.5)) / 18;
      const q = (u, v, o) => { const t = a + u / r; const w = wave(t, z + v) + o; return [p[0] + w * Math.cos(t), p[1] + w * Math.sin(t), BASE + z + v]; };
      panes.color = [0.045, 0.055, 0.065];
      const lit = Array(4).fill(rnd() < 0.55 ? LAMP : [0, 0, 0, 0]);
      panes.quad(q(-0.85, 0, 0.12), q(0.85, 0, 0.12), q(0.85, 1.9, 0.12), q(-0.85, 1.9, 0.12), lit);
      panes.quad(q(-0.85, 1.9, 0.12), q(0.85, 1.9, 0.12), q(0.4, 2.6, 0.12), q(-0.4, 2.6, 0.12), lit);
      if ((i + j) % 2 === 0) {
        shell.color = [0.05, 0.055, 0.05];
        shell.tube([q(-1.4, 0.2, 0.1), q(-1.0, 0.3, 0.9), q(0, 0.35, 1.25), q(1.0, 0.3, 0.9), q(1.4, 0.2, 0.1)], 0.42, 5);
      }
    }
    shell.color = shade(STONE, 1.1);
    const cap = Array.from({ length: 15 }, (_, i) => i / 14);
    cap.slice(1).forEach((q, i) => { shell.color = q > 0.5 ? TILE.gold : TILE.green; shell.lathe([[(r - 1.2) * Math.sqrt(1 - cap[i]), W1 + (top - W1) * cap[i]], [(r - 1.2) * Math.sqrt(1 - q), W1 + (top - W1) * q]], [...p, BASE], 36); });
    shell.color = shade(STONE, 0.9);
    shell.lathe([[0, W0], [r + 0.4, W0]], [...p, BASE], 48, { flip: 1 });
    shell.lathe([[r - 0.4, W0 - 0.7], [r + 0.5, W0 - 0.7], [r + 0.5, W0 + 0.2], [r - 0.4, W0 + 0.2]], [...p, BASE], 48);
    for (let i = 0; i < 9; i++) {
      const a = TURN + (TAU * i) / 9;
      shell.color = shade(STONE, 1.05);
      shell.tube([[p[0] + (r - 0.9) * Math.cos(a), p[1] + (r - 0.9) * Math.sin(a), BASE], [p[0] + (r - 2.4) * Math.cos(a), p[1] + (r - 2.4) * Math.sin(a), BASE + W0 - 0.5]], (t) => 1.55 - 0.45 * t + 0.6 * t * t, 10);
    }
    for (let j = 0; j <= 6; j++) { const z = W0 + ((W1 - W0) * j) / 6; const ring = Array.from({ length: 54 }, (_, i) => { const a = (TAU * i) / 54; return [p[0] + wave(a, z) * Math.cos(a), p[1] + wave(a, z) * Math.sin(a), BASE + z]; }); ring.forEach((a, i) => lines.beam(a, ring[(i + 1) % 54], 0.18, 0.18, [0, 0, 1], false)); }
    for (let i = 0; i < 9; i++) { const a = TURN + (TAU * i) / 9; const l = [0, W0, W1, ...cap.slice(1).map((q) => W1 + (top - W1) * q)].map((z) => { const w = z <= W1 ? r - 0.9 : (r - 1.2) * Math.sqrt(Math.max(0, 1 - (z - W1) / (top - W1))); return [p[0] + w * Math.cos(a), p[1] + w * Math.sin(a), BASE + z]; }); for (let j = 1; j < l.length; j++) lines.beam(l[j - 1], l[j], 0.22, 0.22, [0, 0, 1], false); }
  }
  // the stem and its one star
  shell.color = shade(STONE, 1.1);
  shell.lathe([[2.6, TOP - 6], [1.6, H - 12]], [0, 0, BASE], 14);
  const star = new Builder();
  star.color = [0.95, 0.74, 0.30];
  star.lathe(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12 - 0.5); return [Math.max(4.5 * Math.cos(a), 0), 4.5 * Math.sin(a)]; }), [0, 0, BASE + H - 9], 24);
  for (let i = 0; i < 42; i++) { // rays all round, evenly spread
    const z = 1 - (2 * (i + 0.5)) / 42;
    const a = i * 2.39996;
    const d = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z];
    star.tube([4, 9].map((r) => d.map((v, j) => v * r + (j === 2 ? BASE + H - 9 : 0))), (t) => 0.62 - 0.55 * t, 6);
  }
  for (let i = 0; i < 12; i++) { const a = (TAU * i) / 12; lines.beam([0, 0, BASE + H - 9], [...R(0, 9 * Math.cos(a)), BASE + H - 9 + 9 * Math.sin(a)], 0.3, 0.3, [0, 0, 1], false); }
  lines.beam([0, 0, BASE + TOP], [0, 0, BASE + H - 13], 0.4, 0.4);

  const uGone = { value: 0 };
  const ghost = "if (uGone > 0.001 && hash1(floor(vWorld.xz * 2.2) + floor(vWorld.y * 2.2) * 0.37) < uGone * 1.02) discard;";
  const head = "uniform float uGone;";
  const uniforms = { uGone };
  // where a side tower runs into the main one, its wall stops
  const joined = `if (length(vLocal.xy) < ${MAIN_R}.0 * sqrt(max(1.0 - (vLocal.z - ${BASE.toFixed(1)}) / ${TOP.toFixed(1)}, 0.0)) - 1.5) discard;`;
  const mosaic = `${ghost} ${joined} { float grey_ = 1.0 - ss(0.05, 0.16, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)) - 0.08); vec3 tint_ = mix(vec3(0.84, 0.94, 0.66), vec3(1.14, 0.88, 0.80), ss(24.0, 150.0, vLocal.z)); c *= mix(vec3(1.0), tint_, grey_); } { vec2 g = q * vec2(1.5, 1.7); vec2 id = floor(g + 0.6 * vec2(vnoise(g * 0.7), vnoise(g * 0.7 + 9.0))); float near_ = ss(0.45, 0.06, px); float t = hash1(id); c *= mix(1.0, 0.72 + 0.56 * t, 0.5 * near_ + 0.12); }`;
  const outer = shell.mesh(stuff({ key: "attraction", rough: 0.3, grain: 0.7, grime: 0.12, head, uniforms, color: mosaic, side: T.DoubleSide }));
  const lights = panes.mesh(stuff({ key: "attrpanes", gloss: 0.8, head, uniforms, color: ghost + joined }), { cast: false });
  const stars = star.mesh(stuff({ key: "star", gloss: 0.3, rough: 0, head: `${head} uniform float uStar;`, uniforms: { ...uniforms, uStar: { value: 1 } }, color: ghost, glow: "outgoingLight += vec3(2.6, 1.8, 0.8) * uNight * 1.6 + diffuseColor.rgb * 0.25;" }));
  const drawn = lines.mesh(stuff({ key: "drawn", rough: 0, glow: "outgoingLight = diffuseColor.rgb;" }), { cast: false, receive: false });
  drawn.material.color.setRGB(0.13, 0.09, 0.07);
  scene.add(outer, lights, stars, drawn);

  // --- what is inside ---------------------------------------------------------------------------------------

  const inside = new Builder();
  const MAIN = TOWERS[0];
  const room = (z) => wide(MAIN, z) - 1.3;
  const at = (x, y, z) => [...R(x, y), BASE + z];
  const slabs = (z, tone, t = 1.2, hole = 0) => { inside.color = tone; inside.lathe([[hole, 0], [room(z), 0]], at(0, 0, z), 64); inside.color = shade(tone, 0.8); inside.lathe([[hole, -t], [room(z - t), -t]], at(0, 0, z), 64, { flip: -1 }); cutaway.color = [0.34, 0.125, 0.07]; const w = room(z); cutaway.quad(at(0.04, w, z - t), at(0.04, -w, z - t), at(0.04, -w, z), at(0.04, w, z)); };
  const D0 = 30;
  const [EXHIBIT, THEATRE, HALL] = [D0 + 70, D0 + 88, 155];
  const CONTINENT = [[0.50, 0.17, 0.10], [0.62, 0.44, 0.12], [0.12, 0.32, 0.24], [0.14, 0.24, 0.42], [0.46, 0.28, 0.40]];
  // the entrance hall, on leaning columns
  slabs(0.1, [0.52, 0.46, 0.38], 0.1);
  // a vault of small coves on columns that lean and branch
  const vaults = (z, high, tone, rings) => {
    for (const [r, n, off] of rings) for (let i = 0; i < n; i++) {
      const a = TURN + (TAU * (i + off)) / n;
      const p = [r * Math.cos(a), r * Math.sin(a)];
      inside.color = shade([0.60, 0.54, 0.44], 1);
      const q = (k, h) => [p[0] * k, p[1] * k, BASE + z + h];
      inside.tube([q(1.05, 0), q(0.99, high * 0.55)], (t) => high * (0.045 - 0.012 * t), 8);
      for (let b = 0; b < 4; b++) { const t = a + 0.6 + (b * TAU) / 4; const o = high * 0.22; inside.tube([q(0.99, high * 0.53), [p[0] * 0.98 + o * Math.cos(t), p[1] * 0.98 + o * Math.sin(t), BASE + z + high * 0.93]], (u) => high * (0.022 - 0.008 * u), 5); }
      inside.color = tone;
      inside.lathe([[high * 0.07, high * 0.50], [high * 0.10, high * 0.56], [high * 0.07, high * 0.58]], [p[0] * 0.99, p[1] * 0.99, BASE + z], 10);
    }
  };
  vaults(0.1, 27, TILE.green, [[24, 9, 0.5]]);
  const behind = (x, y) => x * CT + y * ST; // how far back from the section
  const tables = [];
  const guests = [];
  for (let j = 0; j < 5; j++) {
    const z = D0 + 14 * j;
    const tone = CONTINENT[j];
    slabs(z, shade([0.45, 0.34, 0.22], j % 2 ? 0.9 : 1.05));
    vaults(z, 12.6, tone, [[room(z) * 0.72, 12, 0.5], [room(z) * 0.36, 6, 0.5]]);
    // a painted band, and a coloured ceiling with rings
    inside.color = tone;
    inside.lathe([[room(z) - 0.15, 0.1], [room(z + 4) - 0.15, 4]], at(0, 0, z), 64, { flip: -1 });
    for (let k = 1; k < 7; k++) { inside.color = k % 2 ? shade(tone, 1.5) : [0.66, 0.60, 0.48]; const w = room(z + 12.7) / 7; inside.lathe([[w * k, 12.72], [w * (k + 1), 12.72]], at(0, 0, z), 64, { flip: -1 }); }
    for (const [r, n] of [[0.88, 26], [0.55, 15], [0.2, 5]]) for (let i = 0; i < n; i++) { const a = (TAU * (i + 0.3 * j)) / n; const q = room(z) * r; if (behind(q * Math.cos(a), q * Math.sin(a)) < 2) continue; tables.push([q * Math.cos(a), q * Math.sin(a), BASE + z, a]); for (let g = 0; g < 4; g++) if (rnd() < 0.75) { const t = a + (g * TAU) / 4; guests.push({ from: [q * Math.cos(a) + 1.5 * Math.cos(t), q * Math.sin(a) + 1.5 * Math.sin(t), BASE + z - 0.42], tint: DRESS.dark[Math.floor(rnd() * 6)], turn: t + Math.PI }); } }
  }
  slabs(EXHIBIT, [0.50, 0.46, 0.40]);
  vaults(EXHIBIT, 16.4, TILE.blue, [[room(EXHIBIT) * 0.6, 10, 0.5]]);
  for (let i = 0; i < 20; i++) { // cases and models
    const a = (TAU * i) / 20;
    const r = room(EXHIBIT) * (i % 2 ? 0.86 : 0.4);
    inside.color = [0.24, 0.17, 0.10];
    inside.box([r * Math.cos(a), r * Math.sin(a), BASE + EXHIBIT], [3, 1.6, 1.1], a);
    inside.color = [[0.5, 0.42, 0.2], [0.2, 0.32, 0.3], [0.42, 0.16, 0.1]][i % 3];
    inside.lathe([[0.9, 1.1], [0.6, 2.4], [0.9, 2.9], [0, 4]], [r * Math.cos(a), r * Math.sin(a), BASE + EXHIBIT], 8);
  }
  // the theatre: rows on a slope, a stage to the north
  slabs(THEATRE, [0.34, 0.16, 0.11]);
  for (let k = 0; k < 13; k++) for (let i = 0; i < 26; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / 26;
    const r = 8 + 1.75 * k;
    if (r > room(THEATRE + 4) - 1) continue;
    inside.color = [0.42, 0.07, 0.05];
    inside.box(at(r * Math.cos(a) * 1.0, 8 + r * Math.sin(a) * 1.35, THEATRE), [1.2, 1.5, 0.9 + k * 0.72], Math.atan2(Math.sin(a) * 1.35, Math.cos(a)) + TURN);
  }
  inside.color = [0.30, 0.20, 0.12];
  inside.box(at(0, 19, THEATRE), [34, 15, 1.5], TURN);
  inside.color = [0.55, 0.05, 0.04];
  for (let i = 0; i < 26; i++) { const x = -17 + (34 * (i + 0.5)) / 26; if (Math.abs(x) > 9) inside.tube([at(x, 13, THEATRE + 1.5), at(x, 13, THEATRE + 20)], 0.75, 6); }
  inside.color = TILE.gold;
  inside.tube(Array.from({ length: 17 }, (_, i) => { const a = (Math.PI * i) / 16; return at(17.5 * Math.cos(a), 12.4, THEATRE + 1.5 + 23 * Math.sin(a)); }), 0.9, 8);
  // the hall of homage
  slabs(HALL, [0.58, 0.52, 0.42], 2.2);
  inside.color = TILE.blue;
  for (let k = 0; k < 6; k++) inside.lathe([[5.5 + 4 * k, 0.05], [6.6 + 4 * k, 0.05]], at(0, 0, HALL), 48);
  for (let i = 0; i < 16; i++) { // ribs that rise and meet, with galleries between
    const a = TURN + (TAU * i) / 16;
    inside.color = [0.64, 0.57, 0.46];
    inside.tube(Array.from({ length: 15 }, (_, j) => { const z = HALL + (125 * j) / 14; const r = (room(z) - 0.4) * (1 - 0.65 * smooth(0.78, 1, j / 14)); return [r * Math.cos(a), r * Math.sin(a), BASE + z]; }), (t) => 1.25 - 0.7 * t, 7);
  }
  for (const z of [22, 46, 70]) { inside.color = TILE.gold; const r = room(HALL + z); inside.lathe([[r, 0], [r - 2.6, 0], [r - 2.6, 1.1], [r - 2.4, 1.1], [r - 2.4, 0.2], [r, 0.2]], at(0, 0, HALL + z), 48, { flip: -1 }); }
  slabs(HALL + 125, [0.5, 0.45, 0.38], 1.5);
  slabs(HALL + 141, [0.5, 0.45, 0.38], 0.8);
  inside.color = [0.50, 0.42, 0.32];
  inside.lathe([[8.5, 0], [8.5, 1.2], [6.6, 1.2], [6, 11], [6.8, 11.4], [6.8, 12.4], [0, 12.4]], at(0, 0, HALL), 8);
  liberty(inside, at(0, 0, HALL + 12.4), 40, Math.PI + TURN);
  // floors of rooms in the side towers that are cut
  for (const tw of TOWERS.slice(3, 5)) for (let z = 6; z < tw.h - 26; z += 4.4) {
    const w = wide(tw, z) - 1.3;
    if (w < 4) break;
    rooms.color = [0.46, 0.38, 0.28];
    rooms.lathe([[0, 0], [w, 0]], at(...tw.at, z), 28);
    rooms.color = [0.64, 0.59, 0.50];
    rooms.lathe([[0, -0.3], [w, -0.3]], at(...tw.at, z), 28, { flip: -1 });
    if (w > 6) {
      rooms.color = [[0.50, 0.42, 0.30], [0.36, 0.40, 0.36], [0.48, 0.30, 0.24], [0.52, 0.48, 0.38]][Math.floor(rnd() * 4)];
      rooms.lathe([[w * 0.42, 0], [w * 0.42, 4]], at(...tw.at, z), 20);
      for (let i = 0; i < 9; i++) { const a = TURN + (TAU * (i + 0.5)) / 9; const [c, s] = [Math.cos(a), Math.sin(a)]; const o = at(...tw.at, z); rooms.beam([o[0] + c * w * 0.42, o[1] + s * w * 0.42, o[2] + 2], [o[0] + c * w, o[1] + s * w, o[2] + 2], 0.2, 4, [0, 0, 1]); }
    }
    cutaway.color = [0.34, 0.125, 0.07];
    const [y0, y1] = tw.at[1] > 0 ? [Math.max(40 - w, wide(MAIN, z)), 40 + w] : [-40 - w, -Math.max(40 - w, wide(MAIN, z))];
    cutaway.quad(at(0.04, y1, z - 0.3), at(0.04, y0, z - 0.3), at(0.04, y0, z), at(0.04, y1, z));
  }
  const glowIn = "outgoingLight += diffuseColor.rgb * vec3(0.55, 0.42, 0.27);";
  const within = inside.mesh(stuff({ key: "attrin", rough: 0.2, grain: 0.8, side: T.DoubleSide, glow: glowIn }));
  const flats = rooms.mesh(stuff({ key: "attrooms", rough: 0.2, grain: 0.8, side: T.DoubleSide, glow: glowIn, color: joined }));
  const back = lining.mesh(stuff({ key: "attrlining", rough: 0.2, grain: 0.6, glow: glowIn, color: `${joined} { float a = atan(vLocal.y, vLocal.x); if (length(vLocal.xy) < 45.0 && vLocal.z > ${(BASE + HALL).toFixed(1)}) { float s = fract((a / 6.28318) * 32.0); float open_ = ss(0.30, 0.34, s) * ss(0.70, 0.66, s) * step(0.35, fract((vLocal.z - ${(BASE + HALL).toFixed(1)}) / 13.0)); pane = open_; c = mix(c, vec3(0.62, 0.70, 0.74), open_); } }` }), { cast: false });
  back.material.shadowSide = T.DoubleSide;
  const edges = cutaway.mesh(stuff({ key: "attrcut", rough: 0.1, glow: "outgoingLight += diffuseColor.rgb * 0.2;" }), { cast: false });
  const cloth = new Builder();
  cloth.color = [0.80, 0.77, 0.70];
  cloth.lathe([[1.0, 0.1], [0.85, 0.78], [0.85, 0.8], [0, 0.8]], [0, 0, 0], 10);
  cloth.color = [0.9, 0.7, 0.35];
  cloth.lathe([[0.1, 0.8], [0.22, 1.25], [0, 1.35]], [0, 0, 0], 6);
  const laid = traffic(cloth.geometry(), tables.map(([x, y, z, a]) => ({ from: [x, y, z], turn: a })), { glow: "outgoingLight += diffuseColor.rgb * vec3(0.4, 0.3, 0.2);" });
  const eating = traffic(person("hat"), guests, { glow: "outgoingLight += diffuseColor.rgb * 0.4;" });
  const visitors = strollers(90, (r) => { const a = r(0, TAU); const q = r(10, 29); return behind(q * Math.cos(a), q * Math.sin(a)) < 1 ? null : [q * Math.cos(a), q * Math.sin(a), BASE + HALL + 0.1]; }, { seed: 5, era: "hat", tones: DRESS.dark, still: 0.5, z: BASE + HALL, shade: null });
  const innards = [within, flats, back, edges, laid, eating, visitors];
  scene.add(...innards);
  const plane = new T.Plane(new T.Vector3(CT, ST, 0), 100);

  // --- the city ------------------------------------------------------------------------------------------------

  const list = buildings(plan, (x, y) => { const [u, v] = [x * CT + y * ST, -x * ST + y * CT]; return Math.abs(u) < 82 && Math.abs(v) < 98; });
  scene.add(town(list, { lit: 0.07 }));
  const shore = stuff({ key: "streets", rough: 0.2, grain: 0.1, color: /* glsl */ `if (N.z > 0.5) { vec2 w = vWorld.xy; vec2 g = vec2(w.x * ${CT.toFixed(4)} + w.y * ${ST.toFixed(4)}, -w.x * ${ST.toFixed(4)} + w.y * ${CT.toFixed(4)});
      float s = vnoise(w * 0.02); c = mix(vec3(0.135, 0.125, 0.115), vec3(0.20, 0.18, 0.155), 0.6 * s + 0.4 * fine); vec2 cob = g * vec2(3.4, 7.0); cob.x += 0.5 * mod(floor(cob.y), 2.0); c *= 1.0 + (0.35 * hash1(floor(cob)) - 0.2) * ss(0.12, 0.03, px); float rail = min(abs(abs(g.x + 118.0) - 0.75), min(abs(abs(g.x + 124.0) - 0.75), abs(abs(g.x + 96.0) - 0.75))); c = mix(c, vec3(0.30, 0.29, 0.28), ss(0.07 + px, 0.05, rail) * min(1.0, 0.12 / px) * step(abs(g.y), 900.0));
      float d = length(w - vec2(200.0, 400.0)); vec3 out_ = mix(vec3(0.20, 0.165, 0.13), vec3(0.14, 0.15, 0.09), ss(0.45, 0.65, fbm(w * 0.0016))); float lots = hash1(floor(g / vec2(28.0, 34.0))); out_ *= 0.7 + 0.6 * lots; out_ = mix(out_, vec3(0.20, 0.18, 0.16), 0.6 * step(0.84, fract(g.x / 82.0)) + 0.6 * step(0.8, fract(g.y / 70.0)));
      float isle = step(-560.0, w.x) * step(w.x, 2900.0); c = mix(c, out_, max(ss(2700.0, 2900.0, w.y), max(ss(1250.0, 1300.0, w.x - 0.9 * (w.y + 500.0)) * step(w.y, 900.0), step(w.x, -900.0))));
      if (abs(g.x) < 78.0 && abs(g.y) < 94.0) { c = vec3(0.42, 0.37, 0.30) * (0.9 + 0.2 * fine); float k = max(line(g.x, 6.0, 0.12, px), line(g.y, 6.0, 0.12, px)); c *= 1.0 - 0.25 * k; } }
      else c = vec3(0.30, 0.28, 0.25);`, glow: "if (lies) { vec2 w = vWorld.xy; float n = vnoise(w * 0.03); outgoingLight += vec3(1.0, 0.62, 0.28) * uNight * 0.10 * n * n; }" });
  scene.add(shores(plan, shore));
  // the Singer Tower and Trinity Church, which the survey no longer has or draws only as walls
  const own = new Builder();
  const singer = [221, -222];
  own.color = [0.46, 0.21, 0.13];
  own.box([singer[0] - 14, singer[1] - 4, BASE], [56, 38, 58], TURN);
  own.color = [0.50, 0.23, 0.14];
  own.box([...singer, BASE + 58], [20, 20, 92], TURN);
  own.color = [0.62, 0.55, 0.43];
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = R(u * 9.2, v * 9.2); own.box([singer[0] + x, singer[1] + y, BASE + 58], [3, 3, 93], TURN); }
  own.box([...singer, BASE + 148], [23, 23, 3], TURN);
  own.color = [0.22, 0.33, 0.28];
  own.lathe([[12.6, 151], [13, 156], [12, 163], [8.6, 168.5], [5, 170], [4.4, 178], [3.4, 180], [0.4, 184], [0, 190]], [...singer, BASE], 8, { from: TURN + TAU / 16, to: TURN + TAU / 16 + TAU });
  const trinity = [47, -403];
  own.color = [0.27, 0.17, 0.12];
  own.box([...trinity, BASE], [44, 24, 19], TURN + Math.PI);
  own.box([trinity[0] + 26, trinity[1] - 6, BASE], [10, 10, 40], TURN);
  own.lathe([[5.6, 40], [0, 84]], [trinity[0] + 26, trinity[1] - 6, BASE], 8);
  const row = [422, -68]; // the Park Row Building's two cupolas
  own.color = [0.52, 0.46, 0.37];
  own.box([...row, BASE], [32, 40, 105], TURN);
  own.color = [0.24, 0.32, 0.27];
  for (const e of [-1, 1]) { const [x, y] = R(9, e * 15); own.lathe([[4, 105], [4, 112], [4.6, 112.5], [3.4, 117], [0, 120]], [row[0] + x, row[1] + y, BASE], 10); }
  scene.add(own.mesh(stuff({ key: "singer", window: [2.6, 3.9, 1.2, 2.1], lit: 0.3, rough: 0.25 })));
  const civil = new Builder();
  bridge(civil, [1340, -622], [0.652, -0.758]);
  liberty(civil, [-2677, -2499, 49], 46, -0.7);
  civil.color = [0.50, 0.44, 0.35];
  civil.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [-2677 + 14 * u, -2499 + 14 * v]), 20, 49, { top: 0.72, about: [-2677, -2499] });
  civil.lathe(Array.from({ length: 23 }, (_, i) => i).slice(0, 2).map((i) => [52 - 4 * i, 3 + 17 * i]).concat([[0, 20]]), [-2677, -2499, 0], 11);
  const H1 = [[-395, -640], [-335, -290], [-117, 245], [-52, 610], [30, 1500], [150, 2400]].map(([x, y]) => [x, y]);
  const slips = [];
  for (let i = 0; i + 1 < H1.length; i++) slips.push(...piers(civil, H1[i + 1], H1[i], { side: -1, seed: 5 + i, long: i < 1 ? 150 : 210 }));
  slips.push(...piers(civil, [760, -900], [1090, -560], { side: -1, seed: 31, long: 130, every: 74 }));
  slips.push(...piers(civil, [1230, -430], [2350, 40], { side: -1, seed: 33, long: 120, every: 78 }));
  scene.add(civil.mesh(stuff({ key: "harbour", rough: 0.3, grain: 0.4, side: T.DoubleSide })));

  // --- ships, streets, smoke ---------------------------------------------------------------------------------------

  const liner = steamer({ long: 205, stacks: 4, decks: 3 });
  const freighter = steamer({ long: 96, stacks: 1, decks: 1, hull: [0.14, 0.12, 0.10], stack: [0.08, 0.08, 0.08] });
  const ferry = steamer({ long: 62, stacks: 1, decks: 2, hull: [0.45, 0.42, 0.36], stack: [0.06, 0.06, 0.06] });
  const moored = slips.filter((s) => s[3] < 0.5);
  scene.add(
    traffic(liner, [{ from: [-1100, -3400, 0], to: [-560, 3200, 0], speed: 7, phase: 0.32 }, ...slips.filter((s, i) => i === 11 || i === 24).map(([x, y, turn]) => ({ from: [x, y, 0], turn }))], { bob: 0 }),
    traffic(freighter, [...moored.map(([x, y, turn]) => ({ from: [x, y, 0], turn })), { from: [-1500, 2600, 0], to: [-700, -4200, 0], speed: 4, phase: 0.5 }, { from: [2300, -300, 0], to: [300, -2600, 0], speed: 4, phase: 0.3 }]),
    traffic(ferry, [[-1700, 300, -330, 60, 0.2], [-1700, 60, -420, -160, 0.7], [-1650, 900, -270, 720, 0.45], [700, -1500, 380, -1010, 0.4], [-2300, -2100, -120, -1130, 0.6], [1500, -1400, 860, -1010, 0.1]].map(([a, b, c, d, p]) => ({ from: [a, b, 0], to: [c, d, 0], speed: 5, phase: p, back: true }))),
  );
  const people = strollers(320, (r) => { const [u, v] = [r(-76, 76), r(-92, 92)]; return (Math.abs(u) < 60 && Math.abs(v) < 74) ? null : [...R(u, v), BASE]; }, { seed: 7, era: "hat", tones: DRESS.dark, stride: 14, z: BASE, shade: null });
  const street = [];
  for (const [e, wide_] of [[88, 3], [-88, 3], [-108, 5], [-130, 4], [-140, 4]]) for (let i = 0; i < 11; i++) for (const d of [-1, 1]) { const [p, q] = [R(e + wide_ * d, -d * 420), R(e + wide_ * d, d * 420)]; street.push({ from: [...p, BASE], to: [...q, BASE], speed: 2.6 * rnd(0.8, 1.2), phase: rnd(), tint: [[0.5, 0.4, 0.25], [0.32, 0.2, 0.12], [0.42, 0.42, 0.38]][i % 3] }); }
  const carts = traffic(cart(), street, { shade: null });
  const green = trees(Array.from({ length: 34 }, (_, i) => { const s = i % 2 ? 1 : -1; const [x, y] = R(s * 71, -86 + (172 * Math.floor(i / 2)) / 16); return [x, y, BASE, rnd(6, 8.5)]; }), { fine: true, seed: 4 });
  scene.add(people, carts, green);
  const smokes = Array.from({ length: 60 }, () => { const o = list[Math.floor(rnd() * list.length)]; const p = o.rings[0][0]; return [p[0], p[1], BASE + o.height + 2, rnd(14, 26), rnd(0.35, 0.8)]; });
  const vapour = puffs(smokes.flatMap((s) => [s, s, s, s, s].map((p) => [p[0] + rnd(-1, 1), p[1] + rnd(-1, 1), ...p.slice(2)])), { rise: 90, speed: 0.04, drift: [0.8, 0.5], strength: 0.42, color: "uCloudLit * 0.8 + uHorizon * 0.3" });
  scene.add(vapour);
  water.hide = [vapour, people, carts, green, drawn];
  const bulbs = new Builder();
  for (const e of [-1, 1]) for (let i = 0; i < 12; i++) bulbs.lathe([[0, -0.3], [0.3, 0], [0, 0.3]], [...R(e * 78, -88 + 16 * i), BASE + 5], 6);
  scene.add(bulbs.mesh(beacon([1.0, 0.72, 0.42], { night: 5, day: 0.4 }), { cast: false }));

  // --- names ----------------------------------------------------------------------------------------------------------

  const names = new T.Group();
  for (const [s, y, z, tall] of [["Rayed star", 14, H - 9, 7], ["Homage to America", 0, 272, 6.5], ["Theatre", 0, THEATRE + 13, 5.5], ["Exhibition", 0, EXHIBIT + 9, 5.5], ["Five dining halls", 0, D0 + 35, 6], ["Entrance", 0, 14, 5.5], ["Rooms", -40, 60, 5.5], ["Rooms", 40, 60, 5.5]]) {
    const o = label([s], { tall });
    o.position.set(...at(-14, y, z));
    names.add(o);
  }
  scene.add(names);
  slice(stage, scene, plane, (o) => !(o === outer || o === lights || innards.includes(o)));

  // --- the flight --------------------------------------------------------------------------------------------------------

  const S = (x, y) => R(x, y);
  const k = (t, [x, y], z, [a, b], c, fov) => [t, x, y, z, a, b, c, fov];
  const shots = [
    [
      k(0, [-2790, -2632], 76, [0, -200], 130, 40),
      k(3, [-2300, -2560], 84, [0, -240], 130, 40),
      k(7, [-1150, -2050], 74, [40, -200], 120, 42),
      k(14, [-620, -1010], 90, [30, -60], 170, 50),
      k(21, [-560, -330], 120, [0, 0], 190, 54),
      k(27, S(-300, -170), 70, [0, 0], 120, 54),
    ],
    [
      k(27, S(-98, -150), 8, S(-24, -50), 34, 58),
      k(33, S(-78, -106), 14, S(-24, -52), 32, 60),
      k(38, S(-92, -48), 52, S(-20, -44), 62, 60),
      k(41, S(-104, -20), 92, S(-10, -10), 120, 60),
      k(48, S(-88, 78), 236, S(0, 6), 196, 58),
      k(54, S(-190, 120), 300, S(0, 0), 210, 54),
    ],
    [
      k(54, S(-250, -36), 190, S(0, 0), 178, 54),
      k(58, S(-205, -14), 150, S(0, 0), 140, 52),
      k(63, S(-96, -4), 66, S(0, 0), 66, 52),
      k(68, S(-84, 0), 140, S(0, 0), 132, 54),
      k(73, S(-60, -4), 214, S(0, 0), 204, 56),
      k(78, S(-20, -15), 170, S(0, 0), 196, 62),
      k(82, S(-15, 14), 163, S(1, 0), 200, 68),
    ],
    [
      k(82, S(-430, -260), 150, S(0, 0), 170, 50),
      k(89, S(-400, 60), 170, S(0, 0), 175, 50),
      k(95, S(-440, 330), 210, S(0, 0), 180, 50),
    ],
    [
      k(95, S(-120, 60), 372, S(0, 0), 346, 50),
      k(101, S(-420, -120), 330, S(20, -40), 230, 50),
      k(110, S(-1010, -640), 210, S(40, -60), 150, 44),
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    credit: `City: ${plan.credit}`,
    near: (t) => (t > 26 && t < 48 ? 0.4 : t > 60 && t < 82 ? 0.3 : 1.5),
    orbit: { target: [0, 0, 150], radius: [120, 3200], start: [700, -2.5, 0.2], low: -6, fov: 46 },
    hours: [[0, 9.2], [27, 10.8], [40.9, 12.6], [53.9, 14], [54.1, 15.2], [81.9, 16.2], [82.1, 16.4], [94.9, 17.6], [95.1, 19.1], [102, 19.65], [110, 20.1]],
    declination: 19,
    haze: [[0, 8200], [27, 9000], [110, 8000]],
    exposure: [[0, 1.2], [94.9, 1.25], [95.1, 1.45], [110, 2.3]],
    each({ t, free }) {
      const open = free ? 0 : smooth(54.6, 58.4, t) * (t < 82 ? 1 : 0);
      plane.constant = 100 * (1 - open);
      for (const o of innards) o.visible = open > 0;
      uGone.value = free ? 0 : t > 82 && t < 95 ? smooth(84, 88, t) : 0;
      const g = uGone.value;
      outer.visible = lights.visible = stars.visible = g < 1;
      outer.castShadow = stars.castShadow = g < 0.5;
      drawn.visible = g > 0.02;
      names.visible = open > 0.9 && t < 77;
      for (const [i, o] of names.children.entries()) o.material.opacity = ramp([[58.4 + 0.2 * i, 0], [59.2 + 0.2 * i, 1], [i === 1 ? 68 : 70.5, 1], [i === 1 ? 69 : 71.5, 0]], t);
      const close = !free && ((t > 26 && t < 41) || (t > 60 && t < 82));
      sky.focus.set(0, 0, close && t < 41 ? 30 : 120);
      sky.reach = free ? 700 : t < 27 || t >= 82 ? 640 : close ? 150 : 260;
      return { shadows: !free && ((t > 54 && t < 59) || (t > 84 && t < 89)) };
    },
  });
}
