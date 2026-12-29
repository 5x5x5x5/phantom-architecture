// The Fun Palace: a frame, two cranes, and rooms that come and go.
//
// x runs along the building, which is north; y is west. What hangs in the frame
// is worked out beforehand, move by move, so that nothing is ever carried
// through anything else.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { city, land, read, walls } from "./city.js";
import { BARE, DRESS, LAMP, T, Works, beacon, boat, flight, flock, ground, group, hills, person, puffs, ramp, shade, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Mill Meads, 1964", text: "A piece of waste ground by the river Lea in east London, between a gasworks and a Victorian pumping station for sewage. Joan Littlewood ran a theatre a mile up the road." },
  { t: 12, title: "No outside", text: "She asked Cedric Price for something that was not a theatre. His answer has no front, no foyer and no walls: five lines of steel towers, {length} m from end to end and {height} m high." },
  { t: 24, title: "Two cranes", text: "Rails run along the tops of the towers, and two cranes run on the rails. They can set down a floor, a hall or a stair wherever it is wanted, and take it away again when nobody is using it." },
  { t: 36, title: "Come in from any side", text: "The ground is left open. There is nobody at a door to ask what you have come for, because there isn’t a door." },
  { t: 48, title: "Something to do", text: "Littlewood’s list was long. People could learn to handle tools, or paint, or babies. They could dance, talk, try starting a riot, or lie back and stare at the sky." },
  { t: 60, title: "Moving parts", text: "The walkways swing on pivots to meet whichever floor is nearest. The roof is a set of blinds that fold back." },
  { t: 72, title: "It learns", text: "Gordon Pask, a cybernetician, advised on how the building might notice what its users were doing and suggest something else. That was the part that made people uneasy." },
  { t: 84, title: "Ten years", text: "It was to be lit, loud and different every night, and to last ten years. After that it was meant to go." },
  { t: 96, title: "No answer", text: "Plans went in at the end of 1964. The council never replied, and the land was wanted for works on the drains. In March 1966 the promoters withdrew. It had not been refused." },
  { t: 108, title: "Between shows", text: "They were asking for a public building with the habits of a theatre between shows, when the set is struck, the stage is swept, and nothing is up yet." },
];

const FT = 0.3048;
const BAY = 60 * FT; // from tower to tower
const FOOT = 15 * FT; // a tower's side
const LINES = [-180, -120, 0, 120, 180].map((y) => y * FT);
const X0 = -7 * BAY;
const STEEL = [0.55, 0.56, 0.55];
const CRANE = [0.62, 0.20, 0.06];
const TONES = [[0.62, 0.14, 0.08], [0.07, 0.22, 0.42], [0.68, 0.50, 0.08], [0.10, 0.34, 0.24], [0.62, 0.60, 0.55], [0.55, 0.26, 0.10]];

/** A square lattice strut from p to q: four legs and a zigzag on every side. */
function truss(b, p, q, wide, deep, n, thick = 0.16) {
  const d = q.map((v, i) => v - p[i]);
  const l = Math.hypot(...d);
  const u = Math.abs(d[2]) > l * 0.9 ? [1, 0, 0] : [-d[1] / l, d[0] / l, 0];
  const v = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l];
  const at = (k, s, e) => p.map((c, i) => c + d[i] * k + u[i] * s * wide * 0.5 + v[i] * e * deep * 0.5);
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [s, e] of C) b.beam(at(0, s, e), at(1, s, e), thick * 1.5, thick * 1.5, undefined, false);
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
    const [a, c] = i % 2 ? [C[j], C[(j + 1) % 4]] : [C[(j + 1) % 4], C[j]];
    b.beam(at(i / n, ...a), at((i + 1) / n, ...c), thick, thick, undefined, false);
  }
}

// --- the programme: what is where, and when ------------------------------------------------------------

const KINDS = {
  hall: { long: 32, wide: 25, high: 12 },
  theatre: { long: 26, wide: 22, high: 11 },
  shop: { long: 17, wide: 24, high: 5 },
  floor: { long: 17, wide: 24, high: 3.4 },
  dance: { long: 20, wide: 24, high: 5.2 },
  screen: { long: 3, wide: 22, high: 13 },
  dome: { long: 24, wide: 24, high: 11.5 },
};
const UNDER = 32.6; // nothing goes higher than this: the girders are above

/** Moves for both cranes. Each room keeps to its own side of the middle line of towers. */
function programme(rooms, until, seed) {
  const rnd = dice(seed);
  const clear = (m, x, others) => others.every((o) => o.side !== m.side || Math.abs(o.at[0] - x) > (o.k.long + m.k.long) / 2 + 2.2);
  const cranes = [-1, 1].map((half) => ({ half, x: half * 70, y: 12 * half, s: 0, keys: [[0, half * 70, 12 * half, 31, -1]] }));
  for (const m of rooms) m.keys = [[0, ...m.at]];
  let guard = 0;
  while (cranes.some((c) => c.s < until) && guard++ < 4000) {
    const c = cranes[0].s <= cranes[1].s ? cranes[0] : cranes[1];
    const mine = rooms.map((m, i) => i).filter((i) => rooms[i].at[0] * c.half > 0 && c.last !== i);
    const i = mine[Math.floor(rnd() * mine.length)];
    const m = rooms[i];
    const rest = rooms.filter((o) => o !== m);
    const carry = UNDER - m.k.high; // where its floor rides
    let to = null;
    for (let k = 0; k < 40 && !to; k++) {
      const x = c.half * rnd(m.k.long / 2 + 4, 126 - m.k.long / 2);
      if (Math.abs(x - m.at[0]) < 14 || !clear(m, x, rest)) continue;
      const [a, b] = [Math.min(x, m.at[0]) - m.k.long / 2 - 1, Math.max(x, m.at[0]) + m.k.long / 2 + 1];
      if (rest.some((o) => o.side === m.side && o.at[0] + o.k.long / 2 > a && o.at[0] - o.k.long / 2 < b && o.at[2] + o.k.high > carry - 0.6)) continue;
      to = [x, m.at[1], m.low ?? [7, 7, 11, 15][Math.floor(rnd() * 4)]];
      if (to[2] + m.k.high > UNDER - 1) to[2] = 7;
    }
    if (!to) { c.s += 0.5; continue; }
    const step = (span, x, y, z, held) => { c.s += span; c.keys.push([c.s, x, y, z, held]); };
    const top = (z) => z + m.k.high;
    step(1.4 + Math.abs(m.at[0] - c.x) / 28, m.at[0], m.at[1], UNDER, -1);
    step(0.5 + (UNDER - top(m.at[2])) / 14, m.at[0], m.at[1], top(m.at[2]), -1);
    step(0.5, m.at[0], m.at[1], top(m.at[2]), i);
    m.keys.push([c.s, ...m.at]);
    step(0.6 + (UNDER - top(m.at[2])) / 7, m.at[0], m.at[1], UNDER, i);
    m.keys.push([c.s, m.at[0], m.at[1], carry]);
    step(1.2 + Math.abs(to[0] - m.at[0]) / 15, to[0], to[1], UNDER, i);
    m.keys.push([c.s, to[0], to[1], carry]);
    step(0.6 + (UNDER - top(to[2])) / 7, to[0], to[1], top(to[2]), i);
    m.keys.push([c.s, ...to]);
    step(0.5, to[0], to[1], top(to[2]), -1);
    step(0.4 + (UNDER - top(to[2])) / 14, to[0], to[1], UNDER, -1);
    m.at = to;
    [c.x, c.y] = to;
    c.last = i;
  }
  return cranes;
}

/** Where something is on its list of keys, easing in and out of each. */
function along(keys, s) {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= s) i++;
  const [a, b] = [keys[i], keys[Math.min(i + 1, keys.length - 1)]];
  const k = b[0] > a[0] ? Math.min(Math.max((s - a[0]) / (b[0] - a[0]), 0), 1) : 0;
  const e = k * k * (3 - 2 * k);
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * e);
}

export async function make({ facts, load }) {
  const f = facts["fun-palace"];
  const { length: LONG, width: WIDE, height: H } = f.size;
  const plan = await load("lea.json");
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.20, 0.20, 0.17], shadow: 200, map: 3072 });
  const set = sky.set.bind(sky);
  const UP = new T.Vector3(0, 0, 1);
  sky.set = (sun, o) => set(sun.applyAxisAngle(UP, -Math.PI / 2), o);
  const rnd = dice(1964);
  const pine = [0.42, 0.33, 0.22];

  // --- the frame -----------------------------------------------------------------------------------------------

  const tower = new Builder();
  tower.color = STEEL;
  truss(tower, [0, 0, 0], [0, 0, H], FOOT, FOOT, 7, 0.19);
  for (let i = 1; i <= 7; i++) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; const [a, c] = [q[k], q[(k + 1) % 4]].map(([x, y]) => [(x * FOOT) / 2, (y * FOOT) / 2, (H * i) / 7]); tower.beam(a, c, 0.2, 0.2, undefined, false); }
  const sites = [];
  LINES.forEach((y, j) => { for (let i = 0; i < 15; i++) if (j !== 2 || i % 2 === 0) sites.push([X0 + i * BAY, y, 0, 0, 1]); });
  const paint = (key, o = {}) => stuff({ key, rough: 0.09, gloss: 0.05, ...o });
  const towers = flock(tower.geometry(), paint("frame"), sites);
  const frame = new Builder();
  frame.color = STEEL;
  for (const y of LINES) {
    truss(frame, [X0 - FOOT / 2, y, H - 1.5], [-X0 + FOOT / 2, y, H - 1.5], 1.6, 3, 56, 0.17);
    frame.color = shade(STEEL, 0.7);
    for (const e of [-0.7, 0.7]) frame.box([0, y + e, H], [LONG, 0.14, 0.22]);
    frame.color = STEEL;
  }
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) truss(frame, [e * -X0, LINES[i] + FOOT / 2, H - 1.5], [e * -X0, LINES[i + 1] - FOOT / 2, H - 1.5], 1.2, 2.4, 10, 0.15);
  // side aisles: small decks and cabins, one above another
  const cabins = new Builder();
  const railing = (b, [x0, y0], [x1, y1], z, tone = [0.60, 0.60, 0.58]) => {
    b.color = tone;
    const l = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(l / 2.2));
    for (const h of [0.55, 1.05]) b.beam([x0, y0, z + h], [x1, y1, z + h], 0.05, 0.05, undefined, false);
    for (let i = 0; i <= n; i++) b.beam([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z], [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z + 1.05], 0.05, 0.05, undefined, false);
  };
  const deck = (b, [x, y, z], [dx, dy], { rail = true, tone = pine } = {}) => {
    b.color = [0.30, 0.31, 0.31];
    b.box([x, y, z - 0.55], [dx, dy, 0.4]);
    b.color = tone;
    b.box([x, y, z - 0.15], [dx - 0.1, dy - 0.1, 0.15]);
    if (rail) for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) railing(b, [x + (p[0] * dx) / 2, y + (p[1] * dy) / 2], [x + (q[0] * dx) / 2, y + (q[1] * dy) / 2], z);
  };
  const upstairs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) {
    const [x, y] = [X0 + (i + 0.5) * BAY, (s * (LINES[4] + LINES[3])) / 2];
    for (const z of [8, 16, 24]) {
      if (rnd() > 0.45) continue;
      deck(cabins, [x, y, z], [BAY - FOOT - 1, BAY - FOOT]);
      for (let k = 0; k < 2; k++) upstairs.push([x + rnd(-5, 5), y + s * rnd(1, 5), z]);
      if (rnd() < 0.6) {
        const tone = TONES[Math.floor(rnd() * 6)];
        cabins.color = tone;
        cabins.box([x + rnd(-1.5, 1.5), y - s * 1.6, z], [8.4, 6, 3.3]);
        cabins.color = shade(tone, 0.7);
        cabins.box([x, y - s * 1.6, z + 3.3], [8.8, 6.4, 0.25]);
      }
    }
  }
  const small = cabins.mesh(paint("cabins", { window: [2.1, 8, 1.5, 1.7, 1.55 - 4 + 0.3], lit: 0.75, lamp: [2.6, 1.75, 0.9] }));
  const balcony = strollers(upstairs.length, (() => { let i = 0; return () => upstairs[i++] ?? null; })(), { seed: 5, tones: [...DRESS.bright, ...DRESS.dark], stride: 3, still: 0.5, shade: null });
  // lifts in some of the towers
  const cage = new Builder();
  cage.color = [0.75, 0.6, 0.2];
  cage.box([0, 0, 0], [2.6, 2.6, 0.2]); cage.box([0, 0, 2.6], [2.6, 2.6, 0.2]);
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cage.beam([a * 1.25, c * 1.25, 0], [a * 1.25, c * 1.25, 2.7], 0.12, 0.12);
  const lifts = traffic(cage.geometry(), sites.filter((_, i) => i % 5 === 2).map(([x, y]) => ({ from: [x, y, 0.2], to: [x, y, 25], back: true, speed: 2.2, phase: rnd() })), { lit: [1.6, 1.1, 0.5] });
  const bones = group(towers, frame.mesh(paint("frame2")), small, balcony, lifts);
  scene.add(bones);

  // --- the rooms ---------------------------------------------------------------------------------------------------------

  const folk = person();
  const put = (b, [x, y, z], turn, tone, lie = false) => { // someone who stays put, built into the room
    const n = b.p.length / 3;
    const [P, N, C] = ["position", "normal", "color"].map((k) => folk.attributes[k].array);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < P.length; i += 3) {
      let [p, m] = [[P[i], P[i + 1], P[i + 2]], [N[i], N[i + 1], N[i + 2]]];
      if (lie) [p, m] = [[p[2] - 0.85, p[1], 0.25 - p[0]], [m[2], m[1], -m[0]]];
      b.p.push(x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]);
      b.n.push(m[0] * c - m[1] * s, m[0] * s + m[1] * c, m[2]);
      b.c.push(...(Math.min(C[i], C[i + 1], C[i + 2]) > 0.97 ? tone : [C[i], C[i + 1], C[i + 2]]));
      b.a.push(...BARE);
    }
    for (const i of folk.index.array) b.i.push(i + n);
  };
  const cloth = () => [...DRESS.bright, ...DRESS.dark][Math.floor(rnd() * (DRESS.bright.length + DRESS.dark.length))];
  const PICTURE = /* glsl */ `vec3 film(vec2 q, float n){ /* a projector's worth of nothing in particular */
    float cut = floor(uClock / 2.6 + n * 7.0), h = hash1(vec2(cut, n)); vec2 p = q * 2.0 - 1.0; p.x *= 1.7; float a = uClock * (h - 0.5) * 1.4 + h * 6.0;
    vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; float v = h < 0.3 ? step(0.0, sin(length(p) * 9.0 - uClock * 3.0)) : h < 0.55 ? step(0.0, sin(r.x * 8.0)) : h < 0.8 ? ss(0.55, 0.5, length(p - vec2(0.7 * sin(uClock + h * 9.0), 0.0))) : step(0.5, vnoise(p * 3.0 + uClock));
    vec3 a_ = 0.5 + 0.5 * cos(6.28 * (h + vec3(0.0, 0.33, 0.67))), b_ = 0.5 + 0.5 * cos(6.28 * (h + 0.35 + vec3(0.1, 0.4, 0.6))); return mix(a_ * a_, b_ * b_, v); }`;
  const roomMaterial = stuff({
    key: "rooms", rough: 0.07, gloss: 0.03, head: PICTURE, side: T.DoubleSide,
    color: "if (vAux.z > 6.5 && vAux.z < 7.5) c = film(vAux.xy, vAux.w) * 0.5 + 0.06;",
    glow: "if (vAux.z > 6.5 && vAux.z < 7.5) outgoingLight += film(vAux.xy, vAux.w) * 2.1 * (0.12 + 0.88 * uNight); if (vAux.z > 7.5 && vAux.z < 8.5) outgoingLight += diffuseColor.rgb * 1.5 * uNight;",
  });
  const picture = (n) => [[0, 0, 7, n], [1, 0, 7, n], [1, 1, 7, n], [0, 1, 7, n]];
  const hung = (b, k, legs = true) => { // the cross-beams it hangs from ride with it
    if (!legs) return;
    b.color = [0.30, 0.31, 0.31];
    for (const e of [-1, 1]) for (const s of [-1, 1]) b.box([(e * k.long) / 2 - e * 0.4, (s * k.wide) / 2 - s * 0.4, k.high - 0.3], [0.5, 0.5, 0.5]);
  };
  const make_ = {
    hall(b, k, tone, n) { // a raked house, open towards its stage
      deck(b, [0, 0, 0], [k.long, k.wide], { rail: false });
      const [x, y] = [k.long / 2, k.wide / 2];
      b.color = tone;
      b.box([-x + 0.2, 0, 0], [0.4, k.wide, k.high]);
      for (const s of [-1, 1]) { b.color = tone; b.box([-2, s * (y - 0.2), 0], [k.long - 4, 0.4, k.high]); b.color = shade(tone, 0.5); for (let i = 0; i < 9; i++) b.box([-x + 3 + i * 3, s * y, 0], [0.3, 0.3, k.high]); }
      b.color = [0.28, 0.28, 0.28];
      for (let i = 0; i <= 8; i++) b.box([-x + 2 + i * 3.5, 0, k.high - 0.5], [0.3, k.wide, 0.5]);
      for (let r = 0; r < 9; r++) { b.color = [0.20, 0.17, 0.15]; b.box([-x + 3 + r * 1.7, 0, 0], [1.7, k.wide - 3, (8 - r) * 0.55 + 0.1]); for (let i = 0; i < 17; i++) if (rnd() < 0.6) put(b, [-x + 3 + r * 1.7, -9.6 + i * 1.2, (8 - r) * 0.55 - 0.32], 0, cloth()); }
      b.color = [0.36, 0.27, 0.17]; b.box([x - 6, 0, 0], [9, k.wide - 6, 0.9]);
      b.color = [1, 1, 1]; b.quad([x - 1, 8, 1.6], [x - 1, -8, 1.6], [x - 1, -8, 9.4], [x - 1, 8, 9.4], picture(n));
      for (let i = 0; i < 4; i++) put(b, [x - 6 + rnd(-2, 2), -5 + i * 3.2, 0.9], Math.PI + rnd(-0.6, 0.6), TONES[i]);
    },
    theatre(b, k, tone, n) { // in the round, under lights
      deck(b, [0, 0, 0], [k.long, k.wide]);
      b.color = shade(tone, 0.9);
      b.lathe([[4.2, 0], [4.2, 0.5], [0, 0.5]], [0, 0, 0], 32);
      for (let r = 0; r < 4; r++) { b.color = shade([0.40, 0.31, 0.22], 1 - r * 0.08); const a = 5.4 + r * 1.25; b.lathe([[a + 1.25, 0], [a + 1.25, 0.35 + r * 0.45], [a, 0.35 + r * 0.45], [a, 0]], [0, 0, 0], 40, { from: 0.35, to: TAU - 0.35 }); for (let i = 0; i < 26 + r * 5; i++) { const t = 0.42 + ((TAU - 0.84) * i) / (25 + r * 5); if (rnd() < 0.7) put(b, [(a + 0.5) * Math.cos(t), (a + 0.5) * Math.sin(t), r * 0.45 - 0.08], t + Math.PI, cloth()); } }
      b.color = [0.25, 0.25, 0.25];
      truss(b, [-k.long / 2, 0, k.high - 1], [k.long / 2, 0, k.high - 1], 0.7, 0.7, 24, 0.07);
      truss(b, [0, -k.wide / 2, k.high - 1], [0, k.wide / 2, k.high - 1], 0.7, 0.7, 20, 0.07);
      b.color = [1, 0.9, 0.7];
      for (let i = 0; i < 12; i++) { const t = (TAU * i) / 12; b.box([3 * Math.cos(t), 3 * Math.sin(t), k.high - 1.9], [0.45, 0.45, 0.5]); const m = b.a.length; for (let j = m - 24 * 4; j < m; j += 4) b.a[j + 2] = 8; }
      for (let i = 0; i < 4; i++) put(b, [1.8 * Math.cos(i * 1.7), 1.8 * Math.sin(i * 1.7), 0.5], i * 1.7 + Math.PI, TONES[(i + n) % 6]);
    },
    shop(b, k, tone) { // benches, lathes and an engine to take to pieces
      deck(b, [0, 0, 0], [k.long, k.wide]);
      b.color = tone;
      b.box([-k.long / 2 + 2.2, 0, 0], [3.6, 9, 3.2]);
      b.color = shade(tone, 0.6); b.box([-k.long / 2 + 2.2, 0, 3.2], [4, 9.4, 0.2]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const [x, y] = [-1.6 + i * 3.9, -8 + j * 8];
        b.color = [0.44, 0.32, 0.19]; b.box([x, y, 0.8], [1.3, 5, 0.12]);
        b.color = [0.30, 0.22, 0.14]; for (const e of [-1, 1]) b.box([x, y + e * 2.2, 0], [1.1, 0.14, 0.8]);
        for (let q = 0; q < 4; q++) { b.color = [[0.12, 0.30, 0.22], [0.35, 0.36, 0.37], [0.52, 0.12, 0.07], [0.62, 0.47, 0.2]][Math.floor(rnd() * 4)]; b.box([x + rnd(-0.35, 0.35), y + rnd(-2, 2), 0.92], [rnd(0.2, 0.6), rnd(0.2, 0.9), rnd(0.15, 0.6)]); }
        for (let q = 0; q < 3; q++) { const e = rnd() < 0.5 ? -1 : 1; put(b, [x + e * 1, y + rnd(-2, 2), 0], e > 0 ? Math.PI : 0, cloth()); }
      }
    },
    floor(b, k, tone, n) { // painting at one end, lying back at the other
      deck(b, [0, 0, 0], [k.long, k.wide]);
      for (let i = 0; i < 7; i++) {
        const [x, y] = [-k.long / 2 + 2 + (i % 4) * 4.2, -k.wide / 2 + 2.6 + Math.floor(i / 4) * 4.4];
        b.color = [0.34, 0.24, 0.14];
        for (const e of [-1, 1]) b.beam([x + e * 0.5, y + 0.3, 0], [x, y, 2], 0.05, 0.05);
        b.color = [0.70, 0.68, 0.62]; b.box([x, y + 0.12, 0.75], [1.5, 0.05, 1.1]);
        for (let q = 0; q < 5; q++) { b.color = TONES[Math.floor(rnd() * 6)]; b.box([x + rnd(-0.5, 0.5), y + 0.16, 0.85 + rnd(0, 0.6)], [rnd(0.1, 0.5), 0.04, rnd(0.1, 0.35)]); }
        put(b, [x + rnd(-0.3, 0.3), y + 1.1, 0], -Math.PI / 2, cloth());
      }
      for (let i = 0; i < 12; i++) {
        const [x, y] = [-k.long / 2 + 2.2 + (i % 4) * 4.2, 1 + Math.floor(i / 4) * 3.6];
        const t = TONES[(i + n) % 6];
        b.color = t; b.box([x, y, 0.28], [2.1, 0.75, 0.1]);
        b.color = [0.5, 0.5, 0.5]; for (const e of [-1, 1]) b.box([x + e * 0.8, y, 0], [0.06, 0.7, 0.28]);
        if (rnd() < 0.8) put(b, [x, y, 0.42], rnd() < 0.5 ? 0 : Math.PI, cloth(), true);
      }
    },
    dance(b, k, tone, n) { // a band and a floor
      deck(b, [0, 0, 0], [k.long, k.wide], { tone: [0.46, 0.31, 0.18] });
      b.color = tone; b.box([0, k.wide / 2 - 2.6, 0], [12, 4.4, 0.8]);
      b.color = [1, 1, 1]; b.quad([6, k.wide / 2 - 0.5, 1], [-6, k.wide / 2 - 0.5, 1], [-6, k.wide / 2 - 0.5, 5], [6, k.wide / 2 - 0.5, 5], picture(n));
      for (let i = 0; i < 5; i++) put(b, [-4.4 + i * 2.2, k.wide / 2 - 2.6, 0.8], -Math.PI / 2, [0.62, 0.05, 0.05]);
      b.color = [0.62, 0.5, 0.2]; for (let i = 0; i < 3; i++) b.lathe([[0.45, 0], [0.45, 0.5], [0, 0.52]], [-1 + i * 1, k.wide / 2 - 3.9, 0.8], 12);
      for (let i = 0; i < 26; i++) { b.color = [[1, 0.5, 0.2], [1, 0.85, 0.4], [0.4, 0.7, 1], [1, 0.3, 0.4]][i % 4]; b.box([-9.5 + (i % 13) * 1.58, i < 13 ? -11.8 : 11.8, 2.6 + 0.35 * Math.cos(i)], [0.16, 0.16, 0.2]); const m = b.a.length; for (let j = m - 24 * 4; j < m; j += 4) b.a[j + 2] = 8; }
      b.color = [0.35, 0.35, 0.35];
      for (const e of [-1, 1]) for (const s of [-1, 0, 1]) b.beam([s * 9.6, e * 11.8, 0], [s * 9.6, e * 11.8, 3.2], 0.08, 0.08);
    },
    screen(b, k, tone, n) {
      b.color = [0.25, 0.25, 0.26];
      truss(b, [0, -k.wide / 2, k.high - 0.5], [0, k.wide / 2, k.high - 0.5], 0.8, 0.8, 22, 0.08);
      truss(b, [0, -k.wide / 2, 0.4], [0, k.wide / 2, 0.4], 0.8, 0.8, 22, 0.08);
      for (const e of [-1, 1]) b.beam([0, e * 10.8, 0], [0, e * 10.8, k.high], 0.3, 0.3);
      b.color = [1, 1, 1];
      for (const e of [-1, 1]) b.quad([e * 0.15, e * -10.4, 1.2], [e * 0.15, e * 10.4, 1.2], [e * 0.15, e * 10.4, k.high - 1.2], [e * 0.15, e * -10.4, k.high - 1.2], picture(n));
    },
    dome(b, k, tone) { // blown up, with a fan
      deck(b, [0, 0, 0], [k.long, k.wide]);
      const [N, M] = [32, 10];
      const at = (i, j) => { const [a, h] = [(TAU * i) / N, (Math.PI / 2) * (j / M)]; const w = 1 + 0.025 * Math.abs(Math.cos(a * 8)); return [10.6 * Math.cos(a) * Math.cos(h) ** 0.8 * w, 10.6 * Math.sin(a) * Math.cos(h) ** 0.8 * w, 0.1 + 9.8 * Math.sin(h)]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { b.color = i % 4 < 2 ? [0.74, 0.73, 0.69] : shade(tone, 1.15); if (i % N < 2 && j < 3) continue; b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), Array(4).fill([0, 0, 8, 0])); }
    },
  };
  const M = LINES[3] / 2;
  const rooms = [
    ["hall", -88, 1, 7], ["dance", -50, 1, 11], ["floor", -18, 1, 7],
    ["theatre", -100, -1, 7], ["screen", -72, -1, 12], ["shop", -50, -1, 7], ["dome", -20, -1, 9],
    ["theatre", 24, 1, 11], ["shop", 54, 1, 7], ["dome", 84, 1, 7], ["floor", 112, 1, 11],
    ["floor", 16, -1, 7], ["screen", 32, -1, 12], ["dance", 54, -1, 7], ["hall", 96, -1, 11],
  ].map(([kind, x, side, z], i) => {
    const k = KINDS[kind];
    const b = new Builder();
    make_[kind](b, k, TONES[i % 6], i);
    hung(b, k);
    const m = b.mesh(roomMaterial);
    if (kind === "hall" && x > 0) m.rotation.z = Math.PI;
    const dancers = kind === "dance" ? traffic(person(), Array.from({ length: 30 }, () => { const [p, q] = [rnd(-8.6, 8.6), rnd(-10.4, 5.4)]; const a = rnd(0, TAU); return { from: [p, q, 0], to: [p + 0.7 * Math.cos(a), q + 0.7 * Math.sin(a), 0], back: true, speed: 1.1, phase: rnd(), turn: rnd(0, TAU), tint: cloth() }; }), { bob: 0.16, shade: null }) : null;
    const g = dancers ? group(m, dancers) : m;
    scene.add(g);
    return { kind, k, side, at: [x, side * M, z], mesh: g };
  });
  const cranes = programme(rooms, 190, 11);
  const ropes = new T.InstancedMesh(new T.BoxGeometry(0.09, 0.09, 1).translate(0, 0, 0.5), new T.MeshLambertMaterial({ color: 0x1c1c1c }), 90);
  const beams = new T.InstancedMesh((() => { const b = new Builder(); b.color = [0.40, 0.41, 0.41]; truss(b, [0, -M + 1, 0], [0, M - 1, 0], 0.5, 1.1, 18, 0.12); return b.geometry(); })(), paint("beams"), 30);
  for (const m of [ropes, beams]) { m.castShadow = true; m.frustumCulled = false; }
  scene.add(ropes, beams);

  // --- the cranes ------------------------------------------------------------------------------------------------------------------

  const gantry = new Builder();
  const REACH = (415 * FT) / 2;
  gantry.color = CRANE;
  for (const s of [-1, 1]) truss(gantry, [s * 2.6, -REACH, H + 3.4], [s * 2.6, REACH, H + 3.4], 1.1, 3.4, 60, 0.2);
  for (const e of [-1, 1]) for (const s of [-1, 1]) gantry.beam([-2.6, e * REACH, H + 3.4 + s * 1.7], [2.6, e * REACH, H + 3.4 + s * 1.7], 0.3, 0.3);
  for (const y of LINES) for (const s of [-1, 1]) { gantry.color = shade(CRANE, 0.8); gantry.box([s * 2.6, y, H + 0.55], [4.2, 1.8, 1.1]); gantry.color = [0.12, 0.12, 0.12]; for (const e of [-1.3, 1.3]) gantry.box([s * 2.6 + e, y, H + 0.2], [0.9, 1.5, 0.7]); }
  gantry.color = [0.62, 0.60, 0.52];
  gantry.box([0, -REACH + 6, H + 1.4], [3.2, 3.4, 2.6]);
  gantry.color = [0.05, 0.06, 0.07]; gantry.box([0, -REACH + 6, H + 2.3], [3.3, 3.5, 1.1]);
  const trolley = new Builder();
  trolley.color = [0.66, 0.50, 0.10];
  trolley.box([0, 0, H + 5], [6.6, 4.4, 0.5]);
  trolley.color = CRANE; trolley.box([0, 0, H + 5.5], [3.6, 3, 2]);
  trolley.color = [0.10, 0.10, 0.10]; for (const e of [-1, 1]) trolley.box([0, e * 1.6, H + 4.3], [3, 0.6, 0.9]);
  const hook = new Builder();
  hook.color = [0.66, 0.50, 0.10];
  hook.box([0, 0, 0.5], [1.6, 1, 0.9]);
  hook.color = CRANE;
  hook.beam([-4, -4, 0.2], [4, 4, 0.2], 0.35, 0.4); hook.beam([-4, 4, 0.2], [4, -4, 0.2], 0.35, 0.4);
  const cranePaint = paint("crane", { gloss: 0.08 });
  const rigs = cranes.map(() => { const [g, t, h] = [gantry, trolley, hook].map((b) => b.mesh(cranePaint)); scene.add(g, t, h); return { g, t, h }; });

  // --- blinds, and walkways that swing ------------------------------------------------------------------------------------------------------

  const fold = 18;
  const sail = new Builder();
  sail.color = [0.72, 0.70, 0.62];
  for (let i = 0; i < fold; i++) { const n = [0, 0, 1]; sail.quad([i, -15.2, i % 2], [i + 1, -15.2, (i + 1) % 2], [i + 1, 15.2, (i + 1) % 2], [i, 15.2, i % 2], undefined, [n, n, n, n]); }
  const blindMaterial = stuff({ key: "blind", rough: 0.05, side: T.DoubleSide, glow: "outgoingLight += diffuseColor.rgb * uCloudLit * 0.12;", });
  const blinds = [];
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const m = sail.mesh(blindMaterial);
    scene.add(m);
    blinds.push({ m, x: X0 + i * 2 * BAY + FOOT / 2 + 0.4, side, wide: 2 * BAY - FOOT - 0.8, open: i % 2 });
  }
  const R = 80 * FT;
  const arm = new Builder(); // a stair that moves, one end on a pivot and the other on wheels
  const TOP = 5.9;
  arm.color = [0.50, 0.51, 0.50];
  for (const s of [-1, 1]) { arm.beam([0, s * 1.1, 0.4], [R - 3, s * 1.1, TOP - 0.3], 0.24, 0.9); arm.beam([R - 3, s * 1.1, TOP - 0.3], [R, s * 1.1, TOP - 0.3], 0.24, 0.7); }
  for (let i = 0; i < 52; i++) { const k = (i + 0.5) / 52; arm.color = i % 2 ? [0.20, 0.20, 0.21] : [0.30, 0.30, 0.31]; arm.box([(R - 3) * k, 0, 0.35 + (TOP - 0.65) * k], [0.42, 1.9, 0.2]); }
  arm.color = [0.34, 0.34, 0.33]; arm.box([R - 1.5, 0, TOP - 0.35], [3, 2, 0.2]);
  for (const s of [-1, 1]) { arm.color = CRANE; arm.beam([0, s * 1.15, 1.5], [R - 3, s * 1.15, TOP + 0.8], 0.09, 0.16); arm.beam([R - 3, s * 1.15, TOP + 0.8], [R, s * 1.15, TOP + 0.8], 0.09, 0.16); for (let i = 0; i <= 14; i++) { const k = i / 14; const z = 0.4 + (TOP - 0.7) * k; arm.beam([(R - 3) * k, s * 1.15, z], [(R - 3) * k, s * 1.15, z + 1.1], 0.06, 0.06); } }
  arm.color = [0.50, 0.51, 0.50];
  for (const s of [-1, 1]) { arm.beam([R - 3.4, s * 1.1, TOP - 0.6], [R - 2.4, s * 2.2, 0.5], 0.22, 0.22); arm.beam([R - 1.4, s * 1.1, TOP - 0.6], [R - 2.4, s * 2.2, 0.5], 0.22, 0.22); arm.color = [0.1, 0.1, 0.1]; arm.box([R - 2.4, s * 2.2, 0.02], [0.3, 1, 0.9]); arm.color = [0.50, 0.51, 0.50]; }
  arm.color = CRANE; arm.lathe([[2.5, 0], [2.5, 0.35], [0, 0.4]], [0, 0, 0], 28);
  const armPaint = paint("arm");
  const riders = traffic(person(), Array.from({ length: 16 }, (_, i) => ({ from: [0.4, i % 2 ? 0.45 : -0.45, 0.55], to: [R - 3, i % 2 ? 0.45 : -0.45, TOP - 0.1], speed: 1.1, phase: (i + rnd() * 0.5) / 16, tint: cloth() })), { shade: null });
  const pivots = [[-100, -20, 0.6], [-34, 12, 3.6], [26, -30, 1], [70, 6, 2.8], [112, 14, 3.5]].map(([x, y, a]) => { const up = riders.clone(); const g = group(arm.mesh(armPaint), up); g.position.set(x, y, 0.02); scene.add(g); return { g, up, x, y, a }; });
  // each swings to whatever low floor is in reach
  const SPAN = 200;
  for (const p of pivots) {
    p.keys = [];
    let [was, a] = [null, p.a];
    for (let s = 0; s <= SPAN; s += 1) {
      const best = rooms.map((m, i) => ({ i, at: along(m.keys, s) })).filter(({ at, i }) => at[2] < 7.6 && Math.hypot(Math.max(Math.abs(at[0] - p.x) - rooms[i].k.long / 2 + 1.5, 0), Math.max(Math.abs(at[1] - p.y) - 10, 0)) < R - 1.5 && Math.hypot(at[0] - p.x, at[1] - p.y) > 14).sort((q, r) => (r.i === was) - (q.i === was) || Math.hypot(q.at[0] - p.x, q.at[1] - p.y) - Math.hypot(r.at[0] - p.x, r.at[1] - p.y))[0];
      if (best) { was = best.i; const t = Math.atan2(best.at[1] - p.y, best.at[0] - p.x); a += Math.atan2(Math.sin(t - a), Math.cos(t - a)) * 0.34; }
      p.keys.push([s, a]);
    }
  }

  // --- the ground ------------------------------------------------------------------------------------------------------------------------------------

  const water = new Water({ size: 9000, height: -3, deep: [0.040, 0.046, 0.034], swell: 0.05, wide: 0.1 });
  scene.add(water.mesh);
  const uSite = { value: 1 };
  const PIVOTS = pivots.map((p) => `min(abs(length(w - vec2(${p.x.toFixed(1)}, ${p.y.toFixed(1)})) - ${(R - 2.4).toFixed(2)}) - 0.16, 1e3)`).reduce((a, b) => `min(${a}, ${b})`);
  const soil = ground({
    key: "lea", land: ["meadow", "flags"], size: 1, uniforms: { uSite },
    head: "uniform float uSite;",
    color: /* glsl */ `
      float n1 = fbm(w * 0.021), n2 = fbm(w * 0.11 + 7.0), r = length(w);
      vec3 weeds = mix(vec3(0.105, 0.115, 0.045), vec3(0.20, 0.175, 0.09), ss(0.35, 0.65, n1)); weeds *= 0.72 + 0.56 * n2;
      vec3 cinder = vec3(0.155, 0.14, 0.125) * (0.75 + 0.5 * n2); c = mix(weeds, cinder, ss(0.52, 0.60, fbm(w * 0.013 + 3.0)));
      float path = abs(w.y - 66.0 - 7.0 * sin(w.x * 0.02)) ; c = mix(vec3(0.24, 0.21, 0.165), c, ss(1.2, 2.2, path + n2));
      c = mix(c, vec3(0.145, 0.14, 0.135) * (0.8 + 0.4 * n2), ss(330.0, 520.0, r) * 0.8);
      if (vWorld.z < -0.4) c = mix(vec3(0.10, 0.085, 0.06), c, ss(-3.0, -0.4, vWorld.z));
      if (abs(w.x) < ${(LONG / 2 + 3).toFixed(1)} && abs(w.y) < ${(WIDE / 2 + 3).toFixed(1)} && uSite > 0.5) {
        c = flags(w, px, 3.05) * vec3(0.86, 0.85, 0.83); c = mix(c, vec3(0.50, 0.17, 0.06), clamp(-(${PIVOTS}) / max(px, 0.02) + 0.5, 0.0, 1.0) * 0.85);
        c *= 0.86 + 0.28 * fbm(w * 0.09); }`,
  }).material;
  const flats = land(plan, soil, { top: 0, foot: -4 });
  scene.add(flats, hills({ from: 5000, to: 9000, high: 90, seed: 5, color: [0.13, 0.14, 0.09], z: -3 }));
  const BRICK = [[0.33, 0.215, 0.14], [0.36, 0.27, 0.17], [0.28, 0.16, 0.11], [0.39, 0.30, 0.20], [0.30, 0.23, 0.165], [0.35, 0.18, 0.115], [0.42, 0.36, 0.27], [0.26, 0.19, 0.14]];
  const facade = walls({ paint: BRICK, facade: [2.4, 3, 0.36, 0.55], litShare: 0.25, roof: [0.115, 0.115, 0.125], cap: "if (fract(vAux.z * 57.0) < 0.3) c = mix(vec3(0.27, 0.14, 0.09), vec3(0.20, 0.13, 0.10), n) * (0.8 + 0.4 * fract(vAux.z * 13.0));" });
  const smokes = [];
  const town = city(read(plan).filter(({ rings: [[[x, y]]] }) => !(x > 140 && x < 290 && y > -45 && y < 80)), facade, {
    base: 0, tile: 700, pitch: 0.75,
    extra(b, { rings, lean }, top) { // chimney stacks along the terraces
      if (lean < 1) return;
      const r = rings[0];
      let best = [0, 0, 0];
      r.forEach((p, i) => { const q = r[(i + 1) % r.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best[0]) best = [l, p, q]; });
      const [l, p, q] = best;
      const [ux, uy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      for (let d = 5; d < l - 3; d += 9.5) { const [x, y] = [p[0] + ux * d - uy * (lean + 0.6), p[1] + uy * d + ux * (lean + 0.6)]; b.box([x, y, top - 1.4], [0.7, 1.7, 2.6], Math.atan2(uy, ux)); if (rnd() < 0.05) smokes.push([x, y, top + 1, rnd(9, 16), rnd(0.25, 0.5)]); }
    },
  });
  const bytes = Uint8Array.from(atob(plan.sheds), (c) => c.charCodeAt(0));
  const v = new Int16Array(bytes.buffer);
  const shed = new Builder(); // north lights
  shed.color = [1, 1, 1];
  for (let i = 0; i < 6; i++) { const [x0, x1] = [-0.5 + i / 6, -0.5 + (i + 1) / 6]; const P = (x, y, z) => [x, y, z]; for (const e of [-1, 1]) { const q = [P(x0, e / 2, 0), P(x1, e / 2, 0), P(x1, e / 2, 0.72), P(x0, e / 2, 1)]; shed.quad(...(e < 0 ? q : q.reverse())); } shed.color = [0.35, 0.36, 0.38]; shed.quad(P(x0, -0.5, 1), P(x1, -0.5, 0.72), P(x1, 0.5, 0.72), P(x0, 0.5, 1)); if (i < 5) { shed.color = [0.12, 0.15, 0.17]; shed.quad(P(x1, -0.5, 0.72), P(x1, 0.5, 0.72), P(x1, 0.5, 1), P(x1, -0.5, 1)); } shed.color = [1, 1, 1]; }
  shed.quad([0.5, -0.5, 0], [0.5, 0.5, 0], [0.5, 0.5, 0.72], [0.5, -0.5, 0.72]); shed.quad([-0.5, 0.5, 0], [-0.5, -0.5, 0], [-0.5, -0.5, 1], [-0.5, 0.5, 1]);
  const sheds = new T.InstancedMesh(shed.geometry(), stuff({ key: "sheds", rough: 0.3, snow: "0.0" }), v.length / 7);
  const o = new T.Object3D();
  const hue = new T.Color();
  for (let i = 0; i < v.length; i += 7) { o.position.set(v[i] / 4, v[i + 1] / 4, 0); o.rotation.set(0, 0, v[i + 5] / 1e4); o.scale.set(v[i + 2] / 4, v[i + 3] / 4, v[i + 4] / 4); o.updateMatrix(); sheds.setMatrixAt(i / 7, o.matrix); sheds.setColorAt(i / 7, hue.setRGB(...shade([...BRICK, [0.30, 0.31, 0.31], [0.22, 0.25, 0.23]][Math.floor(rnd() * 10)], rnd(0.8, 1.1)))); }
  o.rotation.set(0, 0, 0);
  sheds.castShadow = sheds.receiveShadow = true;
  scene.add(town, sheds);
  // gasholders, each at its own height in its frame
  const gas = new Builder();
  plan.holders.forEach(([x, y, r], i) => {
    const up = [0.8, 0.35, 0.62, 0.9, 0.5, 0.25, 0.7][i % 7];
    const n = 22;
    gas.color = [0.24, 0.27, 0.25];
    gas.lathe([[r - 1.6, 0], [r - 1.6, 24 * up], [r - 6, 24 * up + 1.6], [0, 24 * up + 3.2]], [x, y, 0], 44);
    gas.color = [0.20, 0.23, 0.22]; gas.lathe([[r - 1.35, 24 * up * 0.5 - 0.3], [r - 1.35, 24 * up * 0.5 + 0.3]], [x, y, 0], 44);
    gas.color = [0.38, 0.40, 0.38];
    for (let k = 0; k < n; k++) {
      const P = (q, z) => [x + r * Math.cos((TAU * q) / n), y + r * Math.sin((TAU * q) / n), z];
      gas.beam(P(k, 0), P(k, 27), 0.7, 0.7);
      for (const z of [9, 18, 27]) gas.beam(P(k, z), P(k + 1, z), 0.45, 0.7);
      for (const z of [0, 9, 18]) { gas.beam(P(k, z), P(k + 1, z + 9), 0.13, 0.13); gas.beam(P(k + 1, z), P(k, z + 9), 0.13, 0.13); }
    }
  });
  scene.add(gas.mesh(stuff({ key: "gas", rough: 0.2, grime: 0.15 })));
  // the pumping station of 1868: a Greek cross with a lantern over the middle
  const pump = new Builder();
  {
    const [cx, cy] = [215, -96];
    const [stock, stone, slate] = [[0.42, 0.33, 0.20], [0.55, 0.51, 0.43], [0.13, 0.135, 0.15]];
    const W = 15, L = 22;
    for (let k = 0; k < 4; k++) {
      const [ux, uy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
      const at = (u, w, z) => [cx + ux * u - uy * w, cy + uy * u + ux * w, z];
      const size = (u, w, h) => (k % 2 ? [w, u, h] : [u, w, h]);
      pump.color = stock; pump.box(at(W / 2 + L / 2 - 2, 0, 0), size(L - 4 + 8, W, 13));
      pump.color = stone;
      for (const z of [0, 5.8, 12.4]) pump.box(at(W / 2 + L / 2 - 2, 0, z), size(L + 4.6, W + 0.6, 0.6));
      pump.color = slate;
      const Q = (u, w, z) => at(u, w, 13 + z);
      const [u0, u1] = [0, W / 2 + L + 0.3];
      pump.quad(Q(u0, -W / 2 - 0.4, 0), Q(u1, -W / 2 - 0.4, 0), Q(u1 - 4, 0, 7), Q(u0, 0, 7));
      pump.quad(Q(u1, W / 2 + 0.4, 0), Q(u0, W / 2 + 0.4, 0), Q(u0, 0, 7), Q(u1 - 4, 0, 7));
      pump.tri(Q(u1, -W / 2 - 0.4, 0), Q(u1, W / 2 + 0.4, 0), Q(u1 - 4, 0, 7));
      pump.color = [0.05, 0.05, 0.05];
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const [z, h] of [[1.4, 3.6], [7, 3.8]]) { pump.color = [0.045, 0.05, 0.055]; pump.box(at(W / 2 + 2.4 + i * 3.5, s * (W / 2 + 0.02), z), size(1.4, 0.2, h)); pump.color = stone; pump.box(at(W / 2 + 2.4 + i * 3.5, s * (W / 2 + 0.05), z + h), size(2, 0.3, 0.5)); }
      for (const w of [-4.4, 0, 4.4]) for (const [z, h] of [[1.4, 3.6], [7, 3.8]]) { pump.color = [0.045, 0.05, 0.055]; pump.box(at(W / 2 + L, w, z), size(0.24, 1.6, h)); }
      pump.color = stock; // a stair turret in each corner
      const [tx, ty] = [cx + (ux - uy) * (W / 2 + 2.2), cy + (uy + ux) * (W / 2 + 2.2)];
      pump.lathe([[2.4, 0], [2.4, 17]], [tx, ty, 0], 8); pump.color = slate; pump.lathe([[2.9, 17], [0, 22]], [tx, ty, 0], 8);
    }
    pump.color = stone; pump.lathe([[7.6, 13], [7.6, 19], [8.2, 19.2], [8.2, 20]], [cx, cy, 0], 8);
    pump.color = [0.16, 0.17, 0.17]; pump.lathe([[6.4, 20], [6.4, 26.5], [7, 26.7], [7, 27.4]], [cx, cy, 0], 8);
    pump.color = slate; pump.lathe([[7, 27.4], [6.8, 30], [4.6, 33], [1.6, 34.6], [1.4, 37], [1.8, 37.3], [0, 40]], [cx, cy, 0], 16);
  }
  const station = pump.mesh(stuff({ key: "station", rough: 0.18, course: [0.9, 0.34, 0.12], grime: 0.2 }));
  scene.add(station);
  // power station, far down the river, and the trees
  const far = new Builder();
  far.color = [0.42, 0.41, 0.38];
  for (let i = 0; i < 6; i++) far.lathe([[27, 0], [20, 30], [16, 58], [17, 72], [15.6, 72], [15, 60]], [-1560 - (i % 3) * 75, -330 - Math.floor(i / 3) * 90, 0], 28);
  far.color = [0.30, 0.20, 0.14]; far.box([-1500, -160, 0], [180, 60, 34]);
  for (let i = 0; i < 3; i++) far.lathe([[4.5, 34], [3.4, 92]], [-1440 - i * 45, -160, 0], 14);
  const stacks = [[-640, 560, 58], [560, 240, 48], [-760, -260, 52], [340, 620, 62], [900, -200, 55], [-250, 640, 40]];
  for (const [x, y, h] of stacks) { far.color = [0.34, 0.20, 0.13]; far.lathe([[2.6, 0], [1.6, h - 2], [2, h - 1.6], [2, h]], [x, y, 0], 12); }
  scene.add(far.mesh(stuff({ key: "far", rough: 0.2 })));
  const smoke = puffs([...stacks.flatMap(([x, y, h]) => Array.from({ length: 9 }, () => [x + rnd(-1, 1), y + rnd(-1, 1), h, rnd(20, 34), rnd(0.35, 0.6)])), ...[0, 1, 2].flatMap((i) => Array.from({ length: 9 }, () => [-1440 - i * 45 + rnd(-1, 1), -160, 92, rnd(30, 52), 0.6]))], { color: "mix(vec3(0.24, 0.225, 0.21), vec3(0.42, 0.40, 0.38), vSeed) * (uCloudLit + 0.08)", rise: 130, speed: 0.05, drift: [0.7, -1.2] });
  const steam = puffs(Array.from({ length: 42 }, (_, i) => [-1560 - (i % 3) * 75 + rnd(-7, 7), -330 - (Math.floor(i / 3) % 2) * 90 + rnd(-7, 7), 70, rnd(50, 80), rnd(0.4, 0.75)]), { color: "uCloudLit * 0.95 + uHorizon * 0.2", rise: 150, speed: 0.045, drift: [0.7, -1.2] });
  const reek = puffs(smokes, { color: "vec3(0.34, 0.33, 0.32) * (uCloudLit + 0.1)", rise: 24, speed: 0.09, drift: [0.7, -1.2] });
  scene.add(smoke, steam, reek);
  const bush = [];
  for (let i = 0; i < 2600 && bush.length < 420; i++) { const [x, y] = [rnd(-300, 330), rnd(-190, 200)]; if ((Math.abs(x) < 152 && Math.abs(y) < 66) || (x > 0 && Math.abs(y - 32) < 9) || Math.hypot(x - 215, y + 96) < 44) continue; bush.push([x, y]); }
  const dryland = (() => { const ring = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]); const all = plan.land.map((p) => p.map(ring)); const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; }; return (x, y) => all.some(([out, ...holes]) => inside(x, y, out) && !holes.some((h) => inside(x, y, h))); })();
  const scrub = trees(bush.filter(([x, y]) => dryland(x, y) && dryland(x + 4, y) && dryland(x, y - 4)).map(([x, y]) => [x, y, rnd() < 0.75 ? rnd(1.2, 3) : rnd(5, 10), 0]), { fine: true, tones: [[0.12, 0.15, 0.05], [0.16, 0.16, 0.06], [0.09, 0.12, 0.045]] });
  const more = [];
  for (let i = 0; i < 5000 && more.length < 900; i++) { const a = rnd(0, TAU); const d = rnd(260, 1500); const [x, y] = [d * Math.cos(a), d * Math.sin(a)]; if (dryland(x, y)) more.push([x, y, rnd(6, 13), 0]); }
  scene.add(scrub, trees(more, { kind: "far", tones: [[0.10, 0.125, 0.05], [0.12, 0.14, 0.05]] }));
  const barge = traffic(boat({ long: 24, sail: false, hull: [0.10, 0.09, 0.08] }), [{ from: [-560, 335, -3], to: [-330, 268, -3], back: true, speed: 1.4, phase: 0.2 }, { from: [-150, 74, -3], to: [-10, 82, -3], back: true, speed: 1.1, phase: 0.6 }, { from: [200, 290, -3], to: [500, 385, -3], back: true, speed: 1.4, phase: 0.1 }], { shade: null });
  scene.add(barge);

  // people, who come from every side
  const visitors = strollers(620, (r) => { const [x, y] = [r(-140, 140), r(-62, 62)]; return pivots.some((p) => Math.hypot(x - p.x, y - p.y) < 3.4) ? null : [x, y, 0.02]; }, { seed: 12, tones: [...DRESS.bright, ...DRESS.dark, ...DRESS.dark], stride: 24, still: 0.25, z: 0.02 });
  const coming = traffic(person(), Array.from({ length: 170 }, (_, i) => { const s = [[-150, rnd(-50, 50), -190, rnd(-30, 45)], [rnd(-120, 120), -60, rnd(-60, 180), -128], [150, rnd(-50, 50), 300, rnd(-20, 70)], [rnd(-60, 130), 60, rnd(0, 170), 68]][i % 4]; const inn = rnd() < 0.7; const [p, q] = [[s[2], s[3], 0.02], [s[0], s[1], 0.02]]; return { from: inn ? p : q, to: inn ? q : p, speed: rnd(1, 1.5), phase: rnd(), tint: cloth() }; }), { shade: 0.02, bob: 0.05 });
  const crowd = group(visitors, coming);
  scene.add(crowd);

  // --- lamps --------------------------------------------------------------------------------------------------------------------------------------------

  const glim = new Builder();
  for (const [x, y] of sites) { glim.box([x, y, H - 4], [0.7, 0.7, 0.35]); if (rnd() < 0.6) glim.box([x + 2.4, y, 9.5], [0.35, 0.35, 0.35]); }
  for (const y of LINES) for (let x = X0; x <= -X0; x += BAY / 2) glim.box([x, y, H + 0.4], [0.22, 0.22, 0.22]);
  const lamps = glim.mesh(beacon([3.6, 2.7, 1.5], { night: 1, day: 0.12 }), { cast: false });
  scene.add(lamps);
  const pools = new T.PointLight(0xffc98a, 0, 90, 1.5);
  const pools2 = [-90, -30, 30, 90].map((x) => { const l = pools.clone(); l.position.set(x, 0, 20); scene.add(l); return l; });
  const haloed = puffs(sites.filter((_, i) => i % 3 === 0).map(([x, y]) => [x, y, H - 5, 16, 0.16]), { color: "vec3(1.0, 0.68, 0.34) * 0.5", strength: 0 });
  scene.add(haloed);

  // --- what came instead ---------------------------------------------------------------------------------------------------------------------------------------

  const pegs = new Builder(); // the plan, pegged out with string
  for (const [x, y] of sites) { pegs.color = [0.55, 0.42, 0.26]; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pegs.box([x + (a * FOOT) / 2, y + (c * FOOT) / 2, 0], [0.09, 0.09, 0.8]); pegs.color = [0.72, 0.70, 0.64]; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) pegs.beam([x + (q[k][0] * FOOT) / 2, y + (q[k][1] * FOOT) / 2, 0.7], [x + (q[(k + 1) % 4][0] * FOOT) / 2, y + (q[(k + 1) % 4][1] * FOOT) / 2, 0.7], 0.035, 0.035, undefined, false); }
  for (const y of LINES) pegs.beam([X0, y, 0.6], [-X0, y, 0.6], 0.03, 0.03, undefined, false);
  const drain = new Works(); // and then the trench
  const PIPE = Array.from({ length: 30 }, (_, i) => [-112 + i * 7.6, -26 + 9 * Math.sin(i * 0.16)]);
  PIPE.forEach(([x, y], i) => {
    const a = i < 29 ? Math.atan2(PIPE[i + 1][1] - y, PIPE[i + 1][0] - x) : 0;
    drain.add(i * 0.2, 0.7, (b) => {
      b.color = [0.155, 0.12, 0.08];
      for (let k = 0; k < 5; k++) b.lathe([[rnd(2.4, 3.8), -0.1], [rnd(1.2, 2), 1.5], [0, rnd(2, 2.9)]], [x + rnd(-3, 3) - Math.sin(a) * 7.6, y + Math.cos(a) * 7.6 + rnd(-1, 1), 0], 7);
      b.color = [0.055, 0.045, 0.035]; b.box([x, y, 0.02], [7.7, 5.6, 0.06], a);
    });
    if (i > 1) drain.add(i * 0.2 + 1, 0.6, (b) => { b.color = [0.42, 0.40, 0.37]; const P = [Math.cos(a), Math.sin(a)]; for (let q = 0; q < 2; q++) b.tube([[x - P[0] * (3.6 - q * 3.7), y - P[1] * (3.6 - q * 3.7), 0.5], [x + P[0] * (q * 3.7 - 0.2), y + P[1] * (q * 3.7 - 0.2), 0.5]], 1.45, 16); }, { fall: 6 });
  });
  const spare = new Builder();
  for (let i = 0; i < 22; i++) { spare.color = shade([0.42, 0.40, 0.37], rnd(0.9, 1.08)); const [x, y] = [-60 + (i % 11) * 4.4, -46 - Math.floor(i / 11) * 5.5]; spare.tube([[x, y - 1.8, 1.45], [x, y + 1.8, 1.45]], 1.45, 16); }
  spare.color = [0.62, 0.46, 0.08]; // an excavator
  spare.box([112, -22, 1.2], [5, 3, 2]); spare.box([112, -22, 3.2], [2.4, 2.4, 1.6]);
  spare.color = [0.1, 0.1, 0.1]; for (const e of [-1, 1]) spare.box([112, -22 + e * 1.5, 0], [5.6, 0.7, 1.2]);
  spare.color = [0.62, 0.46, 0.08]; spare.beam([113.5, -22, 3], [119, -22, 8], 0.5, 0.7); spare.beam([119, -22, 8], [122.4, -22, 2.6], 0.4, 0.5); spare.box([122.6, -22, 1.4], [1.5, 1.4, 1.4]);
  spare.color = [0.20, 0.28, 0.22]; for (let i = 0; i < 2; i++) spare.box([20 + i * 13, -52, 0.4], [10, 3, 2.8]);
  const navvies = strollers(26, (r) => { const i = Math.floor(r(2, 26)); return [PIPE[i][0] + r(-3, 3), PIPE[i][1] - r(4, 9), 0.02]; }, { seed: 4, tones: DRESS.dark, stride: 5, still: 0.5, z: 0.02 });
  const instead = group(pegs.mesh(stuff({ key: "pegs" })), drain.mesh(stuff({ key: "drain", rough: 0.3 })), spare.mesh(stuff({ key: "spare", rough: 0.15 })), navvies);
  scene.add(instead);

  // the last scene: swept, with one floor on its way
  const first = new Builder();
  deck(first, [0, 0, 0], [KINDS.floor.long, KINDS.floor.wide]);
  hung(first, KINDS.floor);
  const opening = first.mesh(roomMaterial);
  scene.add(opening);
  const sweepers = strollers(9, (r) => [r(-60, 90), r(-30, 30), 0.02], { seed: 31, tones: DRESS.dark, stride: 9, still: 0.2, z: 0.02 });
  scene.add(sweepers);

  water.hide = [crowd, riders, balcony, instead, sweepers];

  // --- the flight -----------------------------------------------------------------------------------------------------------------------------------------------

  const clock = [[0, 6], [24, 20], [36, 34], [48, 41], [60, 48], [72, 58], [84, 152], [96, 160]];
  const shots = [
    [
      [0, -560, 250, 74, -120, 0, 12, 50],
      [6, -430, 172, 60, 0, -20, 16, 50],
      [12, -290, 128, 62, 30, -20, 16, 52],
    ],
    [
      [12, 250, 330, 150, 0, 10, 14, 48],
      [18, 40, 330, 128, -6, 0, 14, 48],
      [24, -190, 230, 104, -20, 0, 16, 50],
    ],
    [
      [24, -128, 46, 58, -66, 8, 24, 58],
      [30, -112, 50, 52, -40, 10, 22, 60],
      [36, -96, 58, 46, -14, 8, 18, 60],
    ],
    [
      [36, 214, 34, 3.6, 110, 6, 13, 58],
      [42, 158, 30, 2.6, 80, 10, 13, 62],
      [48, 112, 27, 3, 40, 14, 11, 66],
    ],
    null, // set below, once it is known what is where
    [
      [60, 44, 2, 16, -20, 6, 30, 66],
      [66, 4, 0, 11, -60, 0, 27, 68],
      [72, -34, -2, 15, -100, 2, 20, 66],
    ],
    [
      [72, 178, 176, 116, 0, 0, 10, 46],
      [84, -150, 190, 104, 0, 0, 12, 46],
    ],
    [
      [84, -196, -58, 14, -60, -14, 18, 54],
      [90, -132, -84, 30, -20, -6, 16, 54],
      [96, -40, -128, 46, 6, 0, 16, 54],
    ],
    [
      [96, -170, -88, 26, 0, -14, 2, 54],
      [102, -90, -80, 18, 50, -18, 2, 54],
      [108, -10, -70, 20, 110, -40, 6, 54],
    ],
    [
      [108, 122, 19, 2.4, 0, 14, 15, 64],
      [114, 70, 17, 4, -50, 16, 18, 64],
      [122, 10, 13, 8, -84, 18, 17, 62],
    ],
  ];
  // stop five looks in on three rooms as they then are
  {
    const at = (kind, a, b) => { // one that stays where it is meanwhile
      const still = (m) => { const [p, q] = [along(m.keys, a), along(m.keys, b)]; return Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.01; };
      const of = rooms.filter((m) => m.kind === kind);
      return along((of.find(still) ?? of[0]).keys, a);
    };
    const [d, s, l] = [at("dance", 40.5, 43.6), at("shop", 43, 46), at("floor", 45, 48.2)];
    shots[4] = [
      [48, d[0] + 9, d[1] - 9.5, d[2] + 3.6, d[0] - 2, d[1] + 5, d[2] + 1.2, 62],
      [52, d[0] + 2, d[1] - 10.6, d[2] + 3, d[0] - 1, d[1] + 6, d[2] + 1.6, 62],
      [52.01, s[0] + 8, s[1] + 11, s[2] + 3.4, s[0] - 1, s[1] - 2, s[2] + 0.8, 62],
      [56, s[0] + 7.4, s[1] + 5, s[2] + 3, s[0] - 2, s[1] - 5, s[2] + 0.8, 62],
      [56.01, l[0] + 7.4, l[1] - 3, l[2] + 3.2, l[0] - 2, l[1] + 4, l[2] + 0.2, 62],
      [60, l[0] + 7, l[1] + 6, l[2] + 4.6, l[0] - 4, l[1] + 3, l[2] + 0.2, 62],
    ];
    const cut = (a, b) => shots[4].slice(a, b);
    shots.splice(4, 1, cut(0, 2), cut(2, 4), cut(4, 6));
  }

  const ropeAt = (i, x, y, z0, z1) => { o.position.set(x, y, z0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, Math.max(z1 - z0, 0.01)); o.updateMatrix(); ropes.setMatrixAt(i, o.matrix); };
  return flight({
    f, scene, sky, shots, water,
    fill: { length: LONG, height: H },
    near: (t) => (t > 24 && t < 72) || t > 108 ? 0.35 : 1.5,
    orbit: { target: [0, 0, 12], radius: [30, 900], start: [280, 2.2, 0.42], low: 2, fov: 50 },
    hours: [[0, 9.4], [24, 11], [24.1, 10.2], [36, 11], [36.1, 14.6], [48, 15.4], [48.1, 14], [60, 14.8], [60.1, 11.4], [72, 12.6], [72.1, 9], [84, 9 + 72], [84.1, 20.9], [96, 21.5], [96.1, 13.4], [108, 14.4], [108.1, 5.0], [122, 6.0]],
    declination: [[0, 14], [96, 14], [96.1, -4], [108, -4], [108.1, 14], [122, 14]],
    haze: [[0, 2600], [12, 2600], [96, 2600], [96.1, 1500], [108, 1500], [108.1, 1700], [122, 2000]],
    exposure: [[0, 1.2], [36, 1.25], [36.1, 1.5], [48, 1.5], [72, 1.4], [72.1, 1.25], [84, 1.3], [84.1, 2.1], [96, 2.1], [96.1, 1.15], [108, 1.15], [108.1, 1.9], [122, 1.5]],
    light: { tint: 1.3 },
    each({ t, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const s = free ? 20 + ((air.uClock.value * 0.8) % 150) : ramp(clock, t);
      const site = !at(0, 12) && !at(96, 108);
      const swept = at(108, 999);
      const night = air.uNight.value;
      uSite.value = site ? 1 : 0;
      bones.visible = ropes.visible = beams.visible = site;
      small.visible = balcony.visible = site && !swept;
      lifts.visible = site && !swept;
      lamps.visible = site;
      haloed.userData.show.value = site ? 0.9 * night : 0;
      for (const l of pools2) l.intensity = site ? 680 * night : 0;
      instead.visible = at(96, 108);
      drain.now.value = at(96, 108) ? (t - 97.5) * 0.9 : -9;
      crowd.visible = site && !swept && (free || t > 12);
      sweepers.visible = swept;
      opening.visible = swept;
      // rooms, and the cables they hang by
      let [n, k] = [0, 0];
      const cable = (x, y, z, room) => { // four to the cross-beams
        const [a, c] = [room.long / 2 - 0.4, room.wide / 2 - 0.4];
        for (const e of [-1, 1]) for (const g of [-1, 1]) ropeAt(n++, x + e * a, y + g * c, z + room.high, H - 3.2);
        for (const e of [-1, 1]) { o.position.set(x + e * a, y > 0 ? M : -M, H - 3); o.scale.set(1, 1, 1); o.updateMatrix(); beams.setMatrixAt(k++, o.matrix); }
      };
      for (const m of rooms) {
        m.mesh.visible = site && !swept;
        if (!m.mesh.visible) continue;
        const p = along(m.keys, s);
        m.mesh.position.set(...p);
        cable(...p, m.k);
      }
      const op = [-30 - 40 * smooth(109, 118, t), M, 27 - 13 * smooth(116, 122, t)];
      if (swept) { opening.position.set(...op); cable(...op, KINDS.floor); }
      const trolleys = [];
      cranes.forEach((c, i) => {
        const p = swept ? (i ? [96, -10, 31] : [op[0], op[1], op[2] + KINDS.floor.high]) : along(c.keys, s);
        const r = rigs[i];
        r.g.visible = r.t.visible = r.h.visible = site;
        r.g.position.x = p[0];
        r.t.position.set(p[0], p[1], 0);
        r.h.position.set(...p);
        trolleys.push(p);
        if (site) for (const e of [-1, 1]) for (const g of [-1, 1]) ropeAt(n++, p[0] + e * 0.6, p[1] + g * 0.4, p[2] + 1.2, H + 4.4);
      });
      ropes.count = n;
      beams.count = k;
      ropes.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true;
      for (const b of blinds) { // each folds back when a crane needs the gap, and most stand open in the sun
        const near = Math.min(...trolleys.map((p) => (Math.sign(p[1]) === b.side || Math.abs(p[1]) < 3 ? Math.max(Math.abs(p[0] - b.x - b.wide / 2) - b.wide / 2, 0) : 99)));
        const want = swept ? 0 : at(60, 72) ? 1 - smooth(62 + (b.x + 130) * 0.018, 65.5 + (b.x + 130) * 0.018, t) : b.open ? 0.12 : 0.9;
        const open = Math.min(want, smooth(4, 16, near));
        b.m.visible = site;
        const span = b.wide * (0.12 + 0.88 * open);
        b.m.position.set(b.x, b.side * M, H - 5.2);
        b.m.scale.set(span / fold, 1, Math.sqrt(Math.max((b.wide / fold) ** 2 * 1.35 - (span / fold) ** 2, 0.02)));
      }
      for (const p of pivots) { p.g.visible = site; p.up.visible = !swept; p.g.rotation.z = ramp(p.keys, swept ? 0 : s); }
      sky.focus.set(...(t > 48 && t < 60 ? [0, 0, 8] : at(0, 12) ? [-80, 0, 0] : [0, 0, 8]));
      sky.reach = at(0, 12) ? 330 : 165;
      return { shadows: site || at(96, 108) };
    },
  });
}
