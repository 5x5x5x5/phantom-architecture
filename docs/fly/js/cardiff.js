// The Cardiff Bay Opera House: a raised band of rooms round a court, open at the corner.
//
// x runs along the front from the back corner of the site and y towards the back, so the
// town and the sun are turned to suit. The town is as it is now, less what has been built
// on the site and beside it since.

import { Air, air } from "./air.js";
import { Builder, TAU, cross, dice, sub, unit } from "./build.js";
import { city, land, read, walls } from "./city.js";
import { CLAD, DRESS, LAMP, T, beacon, boat, car, flight, flock, ground, group, hills, houses, person, rooms as skin, shade, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Cardiff, September 1994", text: "A trust set up to build an opera house on the old docks announced that Zaha Hadid had won its competition. There had been 268 entries. She had finished two buildings, a small fire station and a block of flats, both in Germany." },
  { t: 12, title: "Front and back", text: "An opera house is mostly rooms that the audience never sees, for rehearsing, making and storing. The usual thing is to hide them behind the auditorium, so that the building has a front and a back." },
  { t: 23, title: "A necklace turned inside out", text: "Hadid laid them out in a band round the edge of the site and lifted it off the ground. The larger rooms hang from the band into the court. Her office called them jewels." },
  { t: 37, title: "The gap", text: "The band is broken at the corner nearest the water. Through the opening one sees the auditorium standing in the court, all angles and glass." },
  { t: 48, title: "Without a ticket", text: "The ground slopes up through the gap as well. Anyone could walk into the middle of the building and stand on the roof of the foyer." },
  { t: 61, title: "About 1,900 seats", text: "The hall was to hold that many. Hadid painted the inside in 1995, and our hall follows her painting, down to the red platform on the stage. The ochre walls were to move, to suit the sound to opera or musicals. The sizes are guessed." },
  { t: 74, title: "Chosen twice", text: "The trustees asked her to submit again, along with Norman Foster and Manfredi Nicoletti. Foster declined. She won again. We have not drawn the others." },
  { t: 84, title: "22 December 1995", text: "The Millennium Commission, which gave out the lottery’s money, refused. It said the costs could not be met, and that the city was not behind it. A rugby stadium in the centre of Cardiff got its grant." },
  { t: 96, title: "What stands there", text: "The Wales Millennium Centre, by a local firm, opened in 2004, with a bronze-coloured shell and slate walls. It is liked and well used. Cardiff cannot be said to have gone without." },
  { t: 106, title: "A matter of dates", text: "Hers was to be ready for the millennium, a few years behind Bilbao. She built the idea many times afterwards, when the thing was no longer a risk, and no longer quite so surprising." },
];

const TURN = (41 * Math.PI) / 180; // the plan is turned this far from north
const { STRIP, FULL, PANEL, PLAIN } = CLAD;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Walls between two rings of corners, anticlockwise. aux: metres along, storeys up, height of a storey, cladding. */
function loft(b, low, high, { floors = 3, clad = () => PLAIN, lid = true, under = true, edges = null, skip = () => false } = {}) {
  const n = low.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    edges?.push([low[i], low[j]], [high[i], high[j]], [low[i], high[i]]);
    if (skip(i)) continue;
    const L = Math.hypot(...sub(low[j], low[i]));
    const m = Math.max(1, Math.round(L / 14));
    for (let k = 0; k < m; k++) {
      const [s, e] = [k / m, (k + 1) / m];
      const [p, q, r, o] = [mix(low[i], low[j], s), mix(low[i], low[j], e), mix(high[i], high[j], e), mix(high[i], high[j], s)];
      const a = (u, v, z) => [u * L, v * floors, z / floors, clad(i)];
      const [h0, h1] = [Math.hypot(...sub(o, p)), Math.hypot(...sub(r, q))];
      b.quad(p, q, r, o, [a(s, 0, h0), a(e, 0, h1), a(e, 1, h1), a(s, 1, h0)]);
    }
  }
  const flat = Array(4).fill([0, 0, -1, 9]);
  if (lid) b.quad(...high, flat);
  if (under) b.quad(...[...low].reverse(), flat);
}

/** The usual house and the unusual one are made of the same pieces, which go from one place to the other. */
const uNow = { value: 0 };
const uPlain = { value: 0 };
const PIECE = /* glsl */ `attribute vec4 slot, home, size; attribute vec2 when; uniform float uNow;
  mat3 spun(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }`;
const MOVE = /* glsl */ `{ float k = clamp((uNow - when.x) / when.y, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
  vec3 off = position - home.xyz; vec3 there = slot.xyz + spun(-slot.w * (1.0 - k)) * off * mix(size.xyz, vec3(1.0), k); vec3 here = home.xyz + spun(-slot.w * (1.0 - k)) * off * mix(size.xyz, vec3(1.0), k);
  transformed = mix(there, here, k); transformed.z += sin(3.14159 * k) * home.w; }`;
function pieces(b, tags) {
  const g = b.geometry();
  for (const [name, n] of [["slot", 4], ["home", 4], ["size", 4], ["when", 2]]) g.setAttribute(name, new T.Float32BufferAttribute(tags.flatMap((t) => t[name]), n));
  const fit = (m) => {
    const [was, key] = [m.onBeforeCompile, m.customProgramCacheKey?.() ?? ""];
    m.onBeforeCompile = (s, r) => {
      was?.call(m, s, r);
      s.uniforms.uNow = uNow;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${PIECE}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${MOVE}`);
    };
    m.customProgramCacheKey = () => `${key}pieces`;
    return m;
  };
  const m = new T.Mesh(g, fit(stuff({ key: "pieces", rough: 0.05, uniforms: { uPlain }, head: "uniform float uPlain;", color: "c = mix(c, vec3(0.60, 0.585, 0.55), uPlain); { vec2 e = min(vAux.xy, vAux.zw - vAux.xy); c *= 1.0 - 0.30 * (1.0 - edge(min(e.x, e.y) - 0.12, px)) * ss(0.6, 0.1, px); }" })));
  m.customDepthMaterial = fit(new T.MeshDepthMaterial());
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

const ROOM = [2200, 2200, -500]; // the room where the entries hang, out of everyone's way
const ENTRIES = 268;

export async function make({ facts, load, stage }) {
  const f = facts["cardiff-opera"];
  const { band, hall, tower, jewels, tipped } = f.shape;
  const plan = await load("cardiff.json");
  stage.camera.far = 16000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.20, 0.20, 0.18], shadow: 300, map: 3072 });
  const UP = new T.Vector3(0, 0, 1);
  const set = sky.set.bind(sky);
  sky.set = (sun, o) => set(sun.applyAxisAngle(UP, TURN), o);
  const rnd = dice(1995);
  const place = (...items) => { const g = group(...items); scene.add(g); return g; };
  const water = new Water({ size: 15000, height: -2.6, deep: [0.030, 0.040, 0.034], swell: 0.55, wide: 0.5 });
  scene.add(water.mesh);

  // --- the docks -----------------------------------------------------------------------------------------------------

  const OVAL = [72, -193];
  const north = [-Math.sin(TURN), Math.cos(TURN)];
  const oval = `vec2 o_ = w - vec2(${OVAL}); o_ = vec2(dot(o_, vec2(${north.map((v) => v.toFixed(4))})), dot(o_, vec2(${[-north[1], north[0]].map((v) => v.toFixed(4))}))); float ov = (length(o_ / vec2(74.0, 31.0)) - 1.0) * 40.0;`;
  const paving = /* glsl */ `
    float n1 = fbm(w * 0.021), n2 = fbm(w * 0.3);
    vec3 stone = flags(w, px, 1.2) * vec3(0.86, 0.87, 0.88); vec3 tar = vec3(0.115, 0.115, 0.118) * (0.8 + 0.4 * n2); vec3 grass = meadow(w, px, d) * vec3(0.72, 0.86, 0.8);
    float away = length(w - vec2(60.0, -130.0));
    c = mix(stone, tar, ss(150.0, 190.0, away) * ss(0.42, 0.50, n1)); c = mix(c, grass, ss(170.0, 260.0, away) * ss(0.55, 0.60, fbm(w * 0.013 + 7.0)));
    ${oval} c = mix(c, grass, edge(-ov, px)); c = mix(c, vec3(0.30, 0.285, 0.26) * (0.9 + 0.2 * n2), edge(2.2 - abs(ov), px)); c *= 1.0 - 0.35 * edge(0.12 - abs(abs(ov) - 1.0), px);
    if (vWorld.z < -0.2) c = vec3(0.20, 0.18, 0.15) * (0.7 + 0.5 * n2) * mix(0.45, 1.0, ss(-2.6, -1.4, vWorld.z));
    if (vWorld.z > 0.4) c = vec3(0.34, 0.32, 0.29) * (0.85 + 0.3 * n2);`;
  const soil = ground({ key: "docks", land: ["flags", "meadow"], size: 1, color: paving }).material;
  const shore = land(plan, soil, { top: 0, foot: -5 });
  const farland = ground({
    key: "wales", land: ["flags", "meadow", "fields"], size: 13000, z: -0.4,
    hole: `length(w - vec2(60.0, -120.0)) < 1246.0 || dot(w, vec2(${north.map((v) => v.toFixed(3))})) < -760.0 - 500.0 * vnoise(w * 0.0008)`,
    color: /* glsl */ `vec2 q_ = mat2(0.45, 0.89, -0.89, 0.45) * w; vec2 b_ = vec2(q_.x / 124.0, q_.y / 44.0), e_ = abs(fract(b_) - 0.5) * vec2(124.0, 44.0); float h_ = hash1(floor(q_ / vec2(6.0, 44.0))), yard = vnoise(w * 0.31);
      vec3 roof_ = mix(vec3(0.15, 0.15, 0.16), vec3(0.20, 0.15, 0.125), step(0.7, hash1(floor(b_)))) * (0.85 + 0.25 * h_); roof_ = mix(mix(vec3(0.11, 0.13, 0.06), vec3(0.20, 0.185, 0.16), yard), roof_, step(8.0, e_.y) * step(e_.y, 17.0)); roof_ = mix(roof_, vec3(0.12, 0.12, 0.125), max(step(19.0, e_.y), step(57.0, e_.x)));
      vec3 grass = mix(meadow(w, px, d), fields(w, px, d), 0.6) * vec3(0.75, 0.9, 0.8); float town = ss(7500.0, 4200.0, d + 2600.0 * fbm(w * 0.0006)); c = mix(grass, mix(roof_, vec3(0.19, 0.18, 0.165), ss(3.0, 18.0, px)), town * ss(0.64, 0.56, fbm(w * 0.0022)));
      c += vec3(1.0, 0.6, 0.27) * uNight * town * (0.03 + 0.5 * step(0.93, h_) * ss(20.0, 4.0, px));`,
  });
  const range = hills({ from: 6500, to: 10500, high: 330, seed: 8, color: [0.115, 0.145, 0.075], z: -6, gap: (a) => { const w = Math.atan2(Math.sin(a - TURN + Math.PI / 2), Math.cos(a - TURN + Math.PI / 2)); return Math.abs(w) < 0.75 ? 0.16 : 0.16 + 0.84 * smooth(0.75, 1.5, Math.abs(w)); } });
  const pairs = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);
  const paint = new Builder(); // lawns and roads
  paint.color = [0.125, 0.165, 0.06];
  for (const [o, ...h] of plan.parks) paint.flat(pairs(o), h.map(pairs), (q) => [...q, 0.05], [0, 0, 1], () => [0, 0, -1, 0]);
  paint.color = [0.105, 0.105, 0.11];
  for (const [o, ...h] of plan.roads) paint.flat(pairs(o), h.map(pairs), (q) => [...q, 0.09], [0, 0, 1], () => [0, 0, -1, 0]);
  const roads = paint.mesh(stuff({ key: "roads", rough: 0.3 }), { cast: false });
  const WALLS = [[0.36, 0.17, 0.105], [0.42, 0.24, 0.15], [0.50, 0.44, 0.34], [0.55, 0.52, 0.46], [0.33, 0.20, 0.14], [0.46, 0.33, 0.21], [0.60, 0.57, 0.50], [0.30, 0.28, 0.26]];
  const town = city(read(plan), walls({ paint: WALLS, facade: [3.1, 3.4, 0.42, 0.5], litShare: 0.3, roof: [0.125, 0.125, 0.135], cap: "if (fract(vAux.z * 57.0) < 0.25) c = mix(vec3(0.24, 0.13, 0.09), vec3(0.18, 0.13, 0.10), n);" }), { base: 0, tile: 420, pitch: 0.8 });
  const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const banks = plan.land.map((p) => p.map(pairs));
  const solids = read(plan).map((s) => s.rings[0]);
  const lanes = plan.roads.map((p) => p.map(pairs));
  const on = (x, y, set_) => set_.some(([o, ...h]) => inside(x, y, o) && !h.some((q) => inside(x, y, q)));
  const dry = (x, y) => on(x, y, banks);
  const clear = (x, y, room = 3) => [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].every(([a, c]) => dry(x + a, y + c) && !solids.some((r) => inside(x + a, y + c, r)));
  const ownGround = (x, y) => x > -14 && x < 150 && y > -145 && y < 18;
  const grove = [];
  for (let i = 0; i < 9000 && grove.length < 420; i++) { const a = rnd(0, TAU); const r = rnd(150, 900); const [x, y] = [66 + r * Math.cos(a), -130 + r * Math.sin(a)]; if (clear(x, y, 5) && !on(x, y, lanes) && !ownGround(x, y) && Math.hypot(x - OVAL[0], y - OVAL[1]) > 95) grove.push([x, y, rnd(5, 11), 0]); }
  const wood = trees(grove, { tones: [[0.10, 0.145, 0.045], [0.13, 0.165, 0.055], [0.085, 0.12, 0.04]] });
  const terraces = []; // Cardiff between the docks and the castle
  for (let i = 0; i < 900; i++) {
    const [r, a] = [rnd(1290, 3300), rnd(1.7, 4.1)];
    const [x, y] = i % 2 ? [60 + r * Math.cos(a), -120 + r * Math.sin(a)] : [-1500 + 460 * rnd(-1, 1), 165 + 620 * rnd(-1, 1)];
    if (Math.hypot(x + 1918, y - 165) < 210 || Math.hypot(x - 60, y + 120) < 1270) continue;
    if (x * north[0] + y * north[1] < -500) continue;
    const t = -1.104;
    for (let k = 0; k < 3; k++) terraces.push([x + k * 27 * -Math.sin(t), y + k * 27 * Math.cos(t), 0, t, rnd(45, 90), 9, rnd(6, 8.5), shade(WALLS[Math.floor(rnd() * 8)], rnd(0.8, 1.05)), shade([0.15, 0.15, 0.165], rnd(0.8, 1.15))]);
  }
  const suburb = new Builder();
  houses(suburb, terraces, { pitch: 0.75 });
  const rows = suburb.mesh(stuff({ key: "rows", rough: 0.2, window: [4.2, 3, 1.4, 1.5], lit: 0.3 }), { cast: false });
  const finial = new Builder();
  const pierhead = new Builder(); // the dock company's office of 1897, in terracotta
  {
    const [cx, cy, a] = [144.5, -185, Math.atan2(-0.755, 0.656)];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
    const [red, slate, pale] = [[0.29, 0.105, 0.068], [0.12, 0.125, 0.14], [0.44, 0.24, 0.155]];
    const gabled = (u, v, l, w, h, rise) => {
      const P = (x, y, z) => [...at(u + x, v + y), z];
      pierhead.color = red; pierhead.box([...at(u, v), 0], [l, w, h], a);
      pierhead.color = pale; for (const z of [0.2, 5.4, h - 0.6]) pierhead.box([...at(u, v), z], [l + 0.4, w + 0.4, 0.45], a);
      pierhead.color = slate;
      pierhead.quad(P(-l / 2, -w / 2 - 0.4, h), P(l / 2, -w / 2 - 0.4, h), P(l / 2, 0, h + rise), P(-l / 2, 0, h + rise), Array(4).fill([0, 0, -1, 0]));
      pierhead.quad(P(l / 2, w / 2 + 0.4, h), P(-l / 2, w / 2 + 0.4, h), P(-l / 2, 0, h + rise), P(l / 2, 0, h + rise), Array(4).fill([0, 0, -1, 0]));
      pierhead.color = red;
      pierhead.tri(P(l / 2, -w / 2, h), P(l / 2, w / 2, h), P(l / 2, 0, h + rise)); pierhead.tri(P(-l / 2, w / 2, h), P(-l / 2, -w / 2, h), P(-l / 2, 0, h + rise));
    };
    gabled(-2, -5, 32, 10, 11, 6); gabled(-2, 5, 32, 10, 11, 6); gabled(-6, 0, 9, 21, 12, 5);
    pierhead.color = red;
    pierhead.box([...at(15, 0), 0], [6.2, 6.2, 24], a);
    pierhead.color = pale; for (const z of [11, 17.4, 23.6]) pierhead.box([...at(15, 0), z], [6.9, 6.9, 0.6], a);
    finial.color = red; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { finial.lathe([[0.8, 22], [0.8, 27], [0, 30]], [...at(15 + x * 3, y * 3), 0], 6); }
    finial.color = slate; finial.lathe([[3.2, 24.2], [0.4, 30.5], [0.1, 34]], [...at(15, 0), 0], 4);
    finial.color = [0.80, 0.78, 0.70]; for (const [x, y, w, d] of [[3.15, 0, 0.1, 3], [-3.15, 0, 0.1, 3], [0, 3.15, 3, 0.1], [0, -3.15, 3, 0.1]]) finial.box([...at(15 + x, y), 18.7], [w, d, 3], a);
    finial.color = red; for (let i = 0; i < 5; i++) finial.box([...at(-14 + i * 6, i % 2 ? 5 : -5), 14], [1.6, 2.6, 7], a);
  }
  const office = group(pierhead.mesh(stuff({ key: "pierhead", rough: 0.15, window: [2.6, 5.2, 1.1, 2.8], lit: 0.28, lamp: [1.3, 0.8, 0.36], grime: 0.1 })), finial.mesh(stuff({ key: "finial", rough: 0.15 })));
  const HULLS = [[0.55, 0.54, 0.50], [0.10, 0.17, 0.30], [0.45, 0.10, 0.07], [0.12, 0.26, 0.20]];
  const afloat = [];
  for (let i = 0; i < 900 && afloat.length < 34; i++) { const [x, y] = [rnd(90, 760), rnd(-760, -215)]; const a = rnd(0, TAU); const l = rnd(50, 150); const q = [x + l * Math.cos(a), y + l * Math.sin(a)]; if ([0, 0.25, 0.5, 0.75, 1].some((k) => dry(x + (q[0] - x) * k + 8, y + (q[1] - y) * k) || dry(x + (q[0] - x) * k - 8, y + (q[1] - y) * k))) continue; afloat.push({ from: [x, y, -2.6], to: [...q, -2.6], speed: rnd(0.8, 2), back: true, phase: rnd(), size: rnd(0.8, 1.35), tint: HULLS[Math.floor(rnd() * 4)] }); }
  const sails = traffic(boat({ long: 11, hull: [1, 1, 1], cloth: [0.74, 0.72, 0.66] }), afloat);
  const cars = traffic(car(), Array.from({ length: 16 }, (_, i) => ({ from: [i % 2 ? 143 : 146.5, i % 2 ? -52 : 330, 0.1], to: [i % 2 ? 143 : 146.5, i % 2 ? 330 : -52, 0.1], speed: rnd(8, 12), phase: rnd(), tint: DRESS.bright[Math.floor(rnd() * 8)] })), { shade: 0.1, lit: [3, 2.4, 1.4] });
  const people = strollers(330, (r) => { const [x, y] = [r(-20, 200), r(-262, -128)]; return clear(x, y, 6) && Math.hypot(x - 144, y + 185) > 24 && !(x < 20 && y > -145) ? [x, y, 0.02] : null; }, { seed: 5, tones: [...DRESS.bright, ...DRESS.dark], stride: 16, still: 0.3 });
  const post = new Builder(); // lamps along the quay and round the oval
  const bulb = new Builder();
  const lampAt = (x, y, h = 6) => { post.color = [0.10, 0.11, 0.12]; post.beam([x, y, 0], [x, y, h], 0.14, 0.14); bulb.lathe([[0, -0.2], [0.24, 0], [0, 0.2]], [x, y, h + 0.15], 6); };
  for (let i = 0; i < 26; i++) { const a = (TAU * i) / 26; const [u, v] = [80 * Math.cos(a), 37 * Math.sin(a)]; const [x, y] = [OVAL[0] + north[0] * u - north[1] * v, OVAL[1] + north[1] * u + north[0] * v]; if (clear(x, y, 2) && y < -140) lampAt(x, y); }
  const lamps = group(post.mesh(stuff({ key: "posts" })), bulb.mesh(beacon([3.2, 2.3, 1.3], { night: 1, day: 0.14 }), { cast: false }));
  const docks = place(shore, farland, range, roads, town, wood, rows, office, sails, cars, people, lamps);

  // --- the opera house ----------------------------------------------------------------------------------------------------------------

  const edges = [];
  const PALE = [0.62, 0.61, 0.575];
  const ZINC = [0.47, 0.465, 0.45];
  const h = new Builder();
  const ring = ([pts, low, high]) => { const [l, u] = [low, high].map((z) => pts.map((p, i) => [...p, z[i]])); return area(pts) < 0 ? [l.reverse(), u.reverse()] : [l, u]; };
  h.color = PALE;
  loft(h, ...ring(band.back), { floors: 4, clad: () => STRIP, edges });
  loft(h, ...ring(band.west), { floors: 3, clad: (i) => (i === 3 ? STRIP : FULL), edges, skip: (i) => i === 2 });
  loft(h, ...ring(band.front), { floors: 3, clad: () => FULL, edges });
  const [prowLow, prowHigh] = ring(band.prow); // tip, street, back, court
  loft(h, prowLow, prowHigh, { floors: 4, clad: () => FULL, edges, skip: (i) => i === 2 });
  h.color = [0.70, 0.69, 0.66]; // copings
  for (const [, u] of ["back", "west", "front", "prow"].map((k) => ring(band[k]))) u.forEach((p, i) => h.beam([p[0], p[1], p[2] + 0.25], [u[(i + 1) % 4][0], u[(i + 1) % 4][1], u[(i + 1) % 4][2] + 0.25], 0.5, 0.5));
  h.color = [0.78, 0.77, 0.74]; // the trusses that carry the long wing
  const flank = (i, out) => {
    const [a, c, d, e] = [prowLow[i], prowLow[(i + 1) % 4], prowHigh[(i + 1) % 4], prowHigh[i]];
    const move = (p) => [p[0] + out, p[1], p[2]];
    const n = 9;
    for (let k = 0; k < n; k++) { const [p, q] = [k % 2 ? mix(e, d, k / n) : mix(a, c, k / n), k % 2 ? mix(a, c, (k + 1) / n) : mix(e, d, (k + 1) / n)]; h.beam(move(p), move(q), 0.55, 0.4, [0, 0, 1], false); }
    for (const [p, q] of [[a, c], [e, d]]) h.beam(move(p), move(q), 0.7, 0.4, [0, 0, 1], false);
  };
  flank(3, -0.22); flank(1, 0.22);
  h.color = [0.45, 0.445, 0.43]; // cores and raking legs
  h.box([23, -(98 + (33 / 135) * 23) + 8, 0], [9, 8, 10.6]);
  h.box([121, -62, 0], [12, 20, 11.2]);
  h.color = [0.72, 0.71, 0.69];
  for (const x of [6, 40]) for (const d of [-5, 0, 5]) { const y = (v) => -(98 + (33 / 135) * v) + 7; h.tube([[x, y(x), 0], [x + d, y(x + d), 10.6]], 0.42, 10); }
  for (const [x, y] of [[4, -60], [16, -60], [4, -78], [16, -78]]) h.tube([[x, y, 0], [x, y, 9]], 0.42, 10);
  // the large rooms: a dark case with one glass end turned to the opening
  jewels.forEach(([pts, z0, z1, tip], n) => {
    const [cx, cy] = [0, 1].map((i) => pts.reduce((s, p) => s + p[i] / 4, 0));
    let low = pts.map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8, z0]);
    let high = pts.map(([x, y], i) => [x, y, z1 + (i === 1 ? tip : 0)]);
    if (area(pts) < 0) [low, high] = [low.reverse(), high.reverse()];
    h.color = [[0.30, 0.14, 0.085], [0.34, 0.22, 0.085], [0.13, 0.20, 0.25], [0.26, 0.12, 0.09]][n];
    const face = [0, 1, 2, 3].reduce((best, i) => { const m = mix(low[i], low[(i + 1) % 4], 0.5); const d = Math.hypot(m[0] - 80, m[1] + 135); return d < best[1] ? [i, d] : best; }, [0, 1e9])[0];
    loft(h, low, high, { floors: 2, clad: (i) => (i === face ? FULL : PANEL), edges });
  });
  // the auditorium and the fly tower
  h.color = ZINC;
  loft(h, hall[0], hall[1], { floors: 4, clad: () => PANEL, edges, skip: (i) => i === 0, under: false });
  h.color = [0.23, 0.245, 0.26];
  { const [[x, y], w, d, z] = tower; const r = [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]]; loft(h, r.map((p) => [...p, 0]), r.map((p) => [...p, z]), { floors: 9, clad: () => PANEL, edges }); h.color = [0.40, 0.41, 0.42]; for (let i = 0; i < 4; i++) h.beam([...r[i], z + 0.2], [...r[(i + 1) % 4], z + 0.2], 0.6, 0.6); }
  // the front of the hall is glass, with the foyers behind it
  const [gl, gh] = [hall[0].slice(0, 2), hall[1].slice(0, 2)];
  const onGlass = (u, v) => mix(mix(gl[0], gl[1], u), mix(gh[0], gh[1], u), v);
  h.color = [0.52, 0.53, 0.53];
  for (let i = 0; i <= 11; i++) h.beam(onGlass(i / 11, 0), onGlass(i / 11, 1), 0.16, 0.42, [1, 0, 0], false);
  for (let i = 0; i <= 11; i++) h.beam(onGlass(0, i / 11), onGlass(1, i / 11), 0.16, 0.36, [0, 0, 1], false);
  const flat4 = (z) => [[62.6 - (z - 4) * 0.12, -91 - (z - 4) * 0.28], [96 + (z - 4) * 0.07, -83.2 - (z - 4) * 0.28]];
  const lobby = [];
  const inner = new Builder();
  for (const [z, back] of [[4.3, 0], [10.6, 1.5], [17, 3], [23.4, 4.5]]) {
    const [p, q] = flat4(z);
    const o = [[p[0] + 0.9, p[1] + (z > 5 ? 2.2 : 0)], [q[0] - 0.9, q[1] + (z > 5 ? 2.2 : 0)], [97, -71 - back], [64, -78 - back]];
    inner.color = [0.40, 0.29, 0.19];
    inner.prism(o, z - 0.35, z, { floor: true });
    if (z > 5) { inner.color = [0.70, 0.68, 0.63]; inner.beam([...o[0], z + 1.05], [...o[1], z + 1.05], 0.1, 0.1); for (let i = 0; i <= 14; i++) { const e = mix(o[0], o[1], i / 14); inner.beam([...e, z], [...e, z + 1.05], 0.05, 0.05); } }
    for (let i = 0; i < 22; i++) { const [u, v] = [rnd(0.05, 0.95), rnd(0.06, 0.8)]; const e = mix(mix(o[0], o[1], u), mix(o[3], o[2], u), v); lobby.push({ from: [...e, z], to: rnd() < 0.5 ? [...e, z] : [e[0] + rnd(-5, 5), e[1], z], turn: undefined, back: true, speed: rnd(0.6, 1), phase: rnd(), tint: DRESS.bright[Math.floor(rnd() * 8)] }); }
  }
  { // the outside of the auditorium, leaning like the glass, in red timber
    inner.color = [0.42, 0.13, 0.065];
    const P = [[64, -79, 4], [73, -81.5, 4], [84, -76, 4], [97, -72, 4]];
    const Q = [[63.6, -88, 27.5], [72, -91, 30.6], [85, -86, 34.6], [98, -84, 39.6]];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) inner.quad(mix(P[i], Q[i], k / 4), mix(P[i + 1], Q[i + 1], k / 4), mix(P[i + 1], Q[i + 1], (k + 1) / 4), mix(P[i], Q[i], (k + 1) / 4));
    inner.color = [0.62, 0.60, 0.56]; // stairs across it
    for (const [a, c] of [[[66, -84.5, 4.3], [82, -83.5, 10.6]], [[94, -80, 10.6], [76, -86.5, 17]], [[68, -88, 17], [88, -87, 23.4]]]) for (let k = 0; k < 20; k++) { const [e, g] = [mix(a, c, k / 20), mix(a, c, (k + 1) / 20)]; inner.box([(e[0] + g[0]) / 2, (e[1] + g[1]) / 2, e[2] - 0.2], [Math.abs(g[0] - e[0]) + 0.1, 2.4, 0.55]); }
  }
  const foyer = inner.mesh(stuff({ key: "foyer", rough: 0.12, side: T.DoubleSide, glow: "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * (0.16 + 1.25 * uNight);" }));
  const glass = new Builder();
  glass.color = [0.20, 0.25, 0.27];
  for (let i = 0; i < 11; i++) for (let k = 0; k < 11; k++) glass.quad(onGlass(i / 11, k / 11), onGlass((i + 1) / 11, k / 11), onGlass((i + 1) / 11, (k + 1) / 11), onGlass(i / 11, (k + 1) / 11));
  const pane = glass.mesh(stuff({ key: "pane", gloss: 0.95, rough: 0, transparent: true, opacity: 0.30, depthWrite: false }), { cast: false });
  const lobbies = traffic(person(), lobby, { bob: 0.03, glow: "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * (0.12 + 0.9 * uNight);" });

  // the ground that tips up through the gap, on to the roof of the foyer
  const [T4, RISE] = tipped;
  const slope = (u, v) => [...mix(mix(T4[0], T4[1], u), mix(T4[3], T4[2], u), v), 0.05 + RISE * v];
  const apron = new Builder();
  apron.color = [0.50, 0.49, 0.46];
  for (let i = 0; i < 12; i++) for (let k = 0; k < 14; k++) apron.quad(slope(i / 12, k / 14), slope((i + 1) / 12, k / 14), slope((i + 1) / 12, (k + 1) / 14), slope(i / 12, (k + 1) / 14), Array(4).fill([0, 0, -1, 0]));
  const apronMesh = apron.mesh(stuff({ key: "apron", rough: 0.16, color: /* glsl */ `
    { vec2 g = vLocal.xy * mat2(0.95, 0.31, -0.31, 0.95); float slab = hash1(floor(g / vec2(1.6, 4.8))); c *= 0.93 + 0.12 * mix(slab, 0.5, ss(0.6, 2.4, px)); c *= 1.0 - 0.32 * max(line(g.x, 1.6, 0.018, px), line(g.y, 4.8, 0.018, px)); }`, glow: /* glsl */ `
    { vec2 g = vLocal.xy * mat2(0.95, 0.31, -0.31, 0.95); float pr = max(length(fwidth(vWorld)), 1e-3); outgoingLight += vec3(2.2, 1.7, 1.0) * line(g.x, 9.6, 0.05, pr) * uNight * 0.8; outgoingLight += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * 0.22 * uNight; }` }), { cast: true });
  const kerb = new Builder(); // its glass sides, with the foyer inside, and the rail
  for (const [u, out] of [[0, -1], [1, 1]]) {
    const n = 24;
    for (let k = 0; k < n; k++) {
      const [p, q] = [slope(u, k / n), slope(u, (k + 1) / n)];
      const [d, e] = [[p[0], p[1], 0], [q[0], q[1], 0]];
      const L = 100 / n;
      const four = u ? [d, e, q, p] : [e, d, p, q];
      kerb.color = PALE;
      const [a, c] = u ? [k, k + 1] : [k + 1, k];
      kerb.quad(...four, [[a * L * (u ? 1 : -1), 0.11, 4.6, FULL], [c * L * (u ? 1 : -1), 0.11, 4.6, FULL], [c * L * (u ? 1 : -1), 0.12 + (u ? q : p)[2] / 5.4, 4.6, FULL], [a * L * (u ? 1 : -1), 0.12 + (u ? p : q)[2] / 5.4, 4.6, FULL]]);
      if (k < 2) continue;
      kerb.color = [0.50, 0.51, 0.51];
      kerb.beam([p[0] - out * 0.3, p[1], p[2]], [p[0] - out * 0.3, p[1], p[2] + 1.1], 0.07, 0.07);
      kerb.beam([p[0] - out * 0.3, p[1], p[2] + 1.1], [q[0] - out * 0.3, q[1], q[2] + 1.1], 0.09, 0.09);
      kerb.beam([p[0] - out * 0.3, p[1], p[2] + 0.55], [q[0] - out * 0.3, q[1], q[2] + 0.55], 0.03, 0.03);
    }
  }
  const barred = (x, y) => (x > 57 && x < 101 && y > -97 && y < -20) || (x > 113 && y > -74 && y < -50);
  const climbing = [];
  for (let i = 0; i < 2000 && climbing.length < 130; i++) {
    const [u, v] = [rnd(0.03, 0.97), rnd(0.01, 0.97)];
    const [u1, v1] = rnd() < 0.3 ? [u, v] : [Math.min(Math.max(u + rnd(-0.12, 0.12), 0.03), 0.97), Math.min(Math.max(v + rnd(-0.3, 0.3), 0.01), 0.97)];
    const [p, q] = [slope(u, v), slope(u1, v1)];
    if ([0, 0.25, 0.5, 0.75, 1].some((k) => barred(...mix(p, q, k)))) continue;
    climbing.push({ from: p, to: q, back: true, speed: rnd(0.8, 1.3), phase: rnd(), turn: u === u1 ? rnd(0, TAU) : undefined, size: rnd(0.93, 1.05), tint: DRESS.bright[Math.floor(rnd() * 8)] });
  }
  const walkers = traffic(person(), climbing, { shade: 0, bob: 0.04 });
  const shell = skin("shell");
  const built = h.mesh(shell);
  const sides = kerb.mesh(shell);
  const house = place(built, sides, foyer, pane, lobbies);
  const plaza = place(apronMesh, walkers);

  // --- the same rooms, put in the usual place ---------------------------------------------------------------------------------------------------

  const USES = [[0.62, 0.22, 0.07], [0.62, 0.42, 0.10], [0.16, 0.36, 0.40], [0.45, 0.14, 0.12], [0.30, 0.38, 0.20], [0.55, 0.50, 0.40]]; // rehearsing, making, storing and so on
  const runs = [];
  const at4 = (pts, zl, zh) => pts.map((p, i) => [p, zl[i], zh[i]]);
  { const [a, c, d, e] = at4(...band.prow.slice(0, 3)); runs.push([[e, d], [a, c], 9]); } // inner and outer edge at the start, at the end, and how many
  runs.push([[[[134, -26], 0, 25], [[134, 0], 0, 25]], [[[0, -26], 0, 25], [[0, 0], 0, 25]], 11]);
  { const [a, c, d, e] = at4(...band.west.slice(0, 3)); runs.push([[d, e], [c, a], 6]); }
  { const [a, c, d, e] = at4(...band.front.slice(0, 3)); runs.push([[e, a], [d, c], 5]); }
  const slots = [];
  const layer = (x, y, w, d, turns) => { for (let z = 0; z < 4; z++) slots.push([x, y, 0.2 + z * 6.1 + 3, w, d, 6, turns]); };
  for (let r = 0; r < 7; r++) for (const c of [0, 1]) layer(107.4 + c * 10.4, -86.4 + r * 12.2, 10.2, 12, 0);
  for (let r = 0; r < 3; r++) layer(92 - r * 10, -12, 9.8, 15.6, 0);
  for (let r = 6; r >= 0; r--) for (const c of [1, 0]) layer(45.6 + c * 10.4, -86.4 + r * 12.2, 10.2, 12, 0);
  const bits = new Builder();
  const tags = [];
  const chunk = (low, high, tone, slot, when, hop) => {
    if (area(low) < 0) { low = [...low].reverse(); high = [...high].reverse(); }
    const c = [0, 1, 2].map((i) => [...low, ...high].reduce((s, p) => s + p[i] / 8, 0));
    const long = sub(low[1], low[0]);
    const turn = Math.atan2(long[1], long[0]);
    const span = [Math.hypot(...long), Math.hypot(...sub(low[2], low[1])), (high[0][2] + high[2][2] - low[0][2] - low[2][2]) / 2];
    const before = bits.p.length / 3;
    bits.color = tone;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const [w, t] = [Math.hypot(...sub(low[j], low[i])), Math.hypot(...sub(high[i], low[i]))]; bits.quad(low[i], low[j], high[j], high[i], [[0, 0, w, t], [w, 0, w, t], [w, t, w, t], [0, t, w, t]]); }
    for (const q of [high, [...low].reverse()]) bits.quad(...q, [[0, 0, span[0], span[1]], [span[0], 0, span[0], span[1]], [span[0], span[1], span[0], span[1]], [0, span[1], span[0], span[1]]]);
    const quarter = Math.abs(Math.sin(turn)) > 0.7; // laid across the slot rather than along it
    const spun = quarter ? turn - Math.PI / 2 : Math.abs(turn) > 2 ? turn - Math.PI : turn;
    const size = [slot[3] / (quarter ? span[1] : span[0]), slot[4] / (quarter ? span[0] : span[1]), slot[5] / span[2], 0];
    for (let i = bits.p.length / 3 - before; i > 0; i--) tags.push({ slot: [...slot.slice(0, 3), spun], home: [...c, hop], size, when });
  };
  let count = 0;
  for (const [[i0, o0], [i1, o1], n] of runs)
    for (let k = 0; k < n; k++) for (const w of [0, 1]) for (const v of [0, 1]) {
      const edge = (s, across, up) => { const [A, C] = [[...i0[0], i0[1], i0[2]], [...i1[0], i1[1], i1[2]]]; const [D, F] = [[...o0[0], o0[1], o0[2]], [...o1[0], o1[1], o1[2]]]; const q = mix(mix(A, C, s), mix(D, F, s), across); return [q[0], q[1], q[2] + (q[3] - q[2]) * up]; };
      const quad = (up) => [edge(k / n, w / 2, up), edge(k / n, (w + 1) / 2, up), edge((k + 1) / n, (w + 1) / 2, up), edge((k + 1) / n, w / 2, up)];
      const s = slots[count];
      chunk(quad(v / 2), quad((v + 1) / 2), shade(USES[Math.floor(count / 5) % 6], rnd(0.85, 1.1)), s, [23.4 + 6.2 * (count / 124) + rnd(0, 0.5), 2.6], rnd(8, 16));
      count++;
    }
  jewels.forEach(([pts, z0, z1, tip], n) => { // these start inside the pack
    const [cx, cy] = [0, 1].map((i) => pts.reduce((s, p) => s + p[i] / 4, 0));
    const low = pts.map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8, z0]);
    chunk(low, pts.map(([x, y], i) => [x, y, z1 + (i === 1 ? tip : 0)]), [0.70, 0.55, 0.16], [n < 2 ? 50.8 : 112.6, -44 - 20 * (n % 2), 15, 14, 14, 12], [30.4 + n * 0.5, 2.8], 9);
  });
  const kit = pieces(bits, tags);
  const front = new Builder(); // the face that such a house shows to the street
  front.color = PALE;
  const FR = [[40.4, -107], [123, -107], [123, -99.4], [40.4, -99.4]];
  loft(front, FR.map((p) => [...p, 0]), FR.map((p) => [...p, 21]), { floors: 3, clad: (i) => (i ? PLAIN : FULL) });
  front.color = [0.70, 0.69, 0.66]; front.box([81.7, -104.4, 21], [85, 9, 1]);
  for (let i = 0; i < 9; i++) front.tube([[44 + i * 9.4, -108.6, 0], [44 + i * 9.4, -108.6, 20]], 0.6, 12);
  front.box([81.7, -108.6, 20], [80, 2.4, 1.6]);
  const face = front.mesh(shell);
  const core = new Builder(); // hall and tower on their own
  core.color = [0.40, 0.41, 0.42];
  loft(core, hall[0].map(([x, y]) => [x, y, 0]), hall[1], { floors: 4, clad: () => PANEL });
  { const [[x, y], w, d, z] = tower; core.box([x, y, 0], [w, d, z]); }
  const bare = core.mesh(shell);
  const usual = place(kit, face, bare);

  // --- inside the hall ------------------------------------------------------------------------------------------------------------------------------

  const uHouse = { value: 1 };
  const LIT = /* glsl */ `
    { vec3 S = vec3(82.0, -43.0, 15.0) - vWorld; float d2 = dot(S, S); vec3 s_ = S * inversesqrt(d2); float onStage = ss(-49.6, -48.6, vWorld.y);
      vec3 li = vec3(1.0, 0.92, 0.80) * uHouse * (0.32 + 0.30 * max(worldN.z, 0.0) + 0.16 * fbm(vWorld.yz * 0.2)) + vec3(1.0, 0.86, 0.68) * (0.05 + 150.0 * (0.25 + max(dot(worldN, s_), 0.0)) / (d2 + 260.0)) * (1.0 - onStage) * 0.9;
      float spot = ss(3.4, 1.6, length(vWorld.xy - vec2(80.0, -43.5) - 0.1 * (vWorld.z - 8.0)));
      vec3 st = vec3(1.0, 0.82, 0.62) * (0.30 + 0.95 * max(dot(worldN, normalize(vec3(-0.35, -0.6, 0.72))), 0.0)) + vec3(0.35, 0.45, 1.0) * 0.35 * max(dot(worldN, normalize(vec3(0.8, 0.5, 0.4))), 0.0) + vec3(1.6, 1.45, 1.2) * spot * max(dot(worldN, normalize(vec3(0.0, -0.6, 0.8))), 0.0);
      outgoingLight = diffuseColor.rgb * mix(li, st, onStage); }`;
  const uh = { uHouse };
  const nave = new Builder();
  const [X0, X1, Y0, Y1] = [64.6, 96.4, -88.4, -49]; // the lining
  const [SL, SR, SZ, ST] = [73, 91, 8, 19.6]; // the opening of the stage
  // After Hadid's painting "Auditorium Interior" of 1995: dark blue behind everything, a pale ceiling
  // with loose panels hanging under it, two curved walls the colour of brass, a red front and a blue
  // one to the balconies, and a black frame round the stage.
  const NIGHT = [0.010, 0.020, 0.036];
  const lining = (x, y0, z0, x1_, y1_, z1, tone) => { nave.color = tone; nave.quad([x, y0, z0], [x1_, y1_, z0], [x1_, y1_, z1], [x, y0, z1]); };
  lining(X0, Y0, 3, X0, Y1, 34, NIGHT);
  lining(X1, Y0, 3, X1, Y1, 34, NIGHT);
  lining(X0, Y0, 3, X1, Y0, 34, NIGHT);
  nave.color = [0.80, 0.80, 0.77];
  nave.quad([X0, Y1, 27.5], [X1, Y1, 27.5], [X1, Y0, 33.5], [X0, Y0, 33.5]);
  // the panels: [middle, length, breadth, turn, height, tilt, grey]
  for (const [x, y, l, w, a, z, k, g] of [[70, -80, 15, 2.6, 0.75, 31, 0.3, 0.46], [73.5, -77, 11, 3, 0.55, 30.6, -0.3, 0.36], [69, -70, 13, 2.8, 0.9, 29.6, 0.5, 0.52], [85, -83, 17, 4, -0.1, 31.4, 0.4, 0.42], [90, -76, 12, 3.4, 0.3, 30.4, -0.4, 0.34], [81, -72, 16, 3.8, 0.15, 29.2, 0.5, 0.40], [76, -65, 14, 3, -0.2, 28.2, -0.3, 0.48], [89, -67, 14, 3.4, -0.15, 28.4, 0.4, 0.36], [83, -61.5, 18, 3.4, 0.08, 26.8, 0.6, 0.44], [73, -58, 12, 2.6, 0.25, 26.4, -0.4, 0.38], [90.5, -58.5, 11, 2.8, -0.3, 26, 0.5, 0.50], [80, -55.5, 17, 2.8, -0.06, 24.8, 0.7, 0.40], [88, -53, 14, 2.4, 0.12, 23.8, 0.8, 0.34], [76.5, -52.2, 13, 2.2, 0.02, 23.2, 0.8, 0.46]]) {
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const P = (u, v) => [x + (u * c - v * n) * 1, y + u * n + v * c, z + (v / w) * k + (u / l) * 0.5];
    nave.color = [g, g, g * 0.985];
    nave.quad(P(-l / 2, -w * 0.05), P(-l * 0.12, -w / 2), P(l * 0.5, -w * 0.28), P(l * 0.36, w * 0.5));
    nave.color = [g * 0.8, g * 0.8, g * 0.8];
    nave.tri(P(-l / 2, -w * 0.05), P(l * 0.36, w * 0.5), P(-l * 0.2, w * 0.36));
  }
  // the brass-coloured walls: feet on the floor, tops rising to a point beside the stage
  const sail = (line, foot, head_) => {
    const n = 18;
    const curve = new T.CatmullRomCurve3(line.map(([x, y]) => new T.Vector3(x, y, 0)));
    const q = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n));
    nave.color = [0.58, 0.345, 0.095];
    for (let i = 0; i < n; i++) nave.quad([q[i].x, q[i].y, foot(i / n)], [q[i + 1].x, q[i + 1].y, foot((i + 1) / n)], [q[i + 1].x, q[i + 1].y, head_((i + 1) / n)], [q[i].x, q[i].y, head_(i / n)], Array(4).fill([0, 0, -3, 0]));
    nave.color = [0.8, 0.78, 0.7];
    for (let i = 0; i < n; i++) nave.beam([q[i].x, q[i].y, head_(i / n)], [q[i + 1].x, q[i + 1].y, head_((i + 1) / n)], 0.22, 0.1, undefined, false);
  };
  sail([[65.6, -88], [65.7, -76], [67.2, -64], [70.6, -54.6]], () => 3, (u) => 26.8 - 4.2 * u + 3.4 * Math.max(0, u - 0.7) / 0.3);
  sail([[95.4, -84], [95.4, -70], [94.6, -60], [92.6, -52.6]], () => 3, (u) => 15 + 13.5 * Math.pow(u, 1.5));
  // the frame of the stage
  const slab_ = (x0, x1_, z0, z1, y0, y1_, tone) => { nave.color = tone; nave.box([(x0 + x1_) / 2, (y0 + y1_) / 2, z0], [x1_ - x0, Math.abs(y1_ - y0), z1 - z0]); };
  for (const [a, c, z0, z1] of [[X0, SL - 4.5, 3, 34], [SR + 3.5, X1, 3, 34]]) slab_(a, c, z0, z1, Y1 - 0.2, Y1 + 0.2, NIGHT);
  for (const [a, c, z0, z1] of [[SL - 4.5, SL, 3, 27], [SR, SR + 3.5, 3, 27], [SL, SR, ST, 27], [SL, SR, 3, SZ - 0.4]]) slab_(a, c, z0, z1, Y1 - 0.4, Y1 + 0.4, [0.085, 0.09, 0.105]);
  for (const [a, c, z0, z1] of [[SL - 1.6, SL, SZ, ST + 1.6], [SR, SR + 1.6, SZ, ST + 1.6], [SL, SR, ST, ST + 1.6]]) slab_(a, c, z0, z1, Y1 - 1.6, Y1, [0.006, 0.006, 0.008]);
  const [px, py] = [80.5, -24]; // what the rows curve round
  const seats = [];
  const seat = (x, y, z, from = [px, py]) => { if (x > X0 + 1 && x < X1 - 1 && y > Y0 + 0.8) seats.push([x, y, z, Math.atan2(from[1] - y, from[0] - x), 1]); };
  nave.color = [0.17, 0.17, 0.175];
  for (let i = 0; i < 25; i++) { // the stalls
    const [r, z] = [32.4 + i * 1.02, 6.4 + 0.10 * i + 0.0075 * i * i];
    const arc = (q, a) => [px + q * Math.sin(a), py - q * Math.cos(a)];
    for (let k = -8; k < 8; k++) { const [a, c] = [(k * 0.62) / 8, ((k + 1) * 0.62) / 8]; nave.quad([...arc(r - 0.5, a), z], [...arc(r + 0.52, a), z], [...arc(r + 0.52, c), z], [...arc(r - 0.5, c), z]); nave.quad([...arc(r - 0.5, c), z], [...arc(r - 0.5, c), z - 0.6], [...arc(r - 0.5, a), z - 0.6], [...arc(r - 0.5, a), z]); }
    const n = Math.floor((r * 1.1) / 0.56);
    for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n - 0.5) * 1.1; if (Math.abs(Math.abs(a * r) - 6.4) < 0.62) continue; seat(...arc(r, a), z); }
  }
  /** A balcony: rows set back one behind another from a bent front edge. */
  const tier = (edge_, back, rise, slots_, tone) => {
    const out = edge_.map((p, i) => { const [a, c] = [edge_[Math.max(i - 1, 0)], edge_[Math.min(i + 1, edge_.length - 1)]]; const d = unit([c[0] - a[0], c[1] - a[1], 0]); return [d[1], -d[0]]; });
    const row = (k) => edge_.map(([x, y, z], i) => [x + out[i][0] * k * 0.95, y + out[i][1] * k * 0.95, z + Math.max(k, 0) * rise]);
    for (let k = 0; k < back; k++) {
      const [a, c] = [row(k), row(k + 1)];
      for (let i = 0; i + 1 < edge_.length; i++) {
        const lift = (p, z) => [p[0], p[1], z];
        nave.color = [0.17, 0.17, 0.175];
        nave.quad(a[i], [c[i][0], c[i][1], a[i][2]], [c[i + 1][0], c[i + 1][1], a[i + 1][2]], a[i + 1]);
        nave.quad(lift(c[i], a[i][2]), c[i], c[i + 1], lift(c[i + 1], a[i + 1][2]));
        const L = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]);
        const m = Math.floor(L / 0.57);
        for (let s = 0; s < m; s++) { const p = mix(mix(a[i], a[i + 1], (s + 0.5) / m), mix(c[i], c[i + 1], (s + 0.5) / m), 0.55); if (k >= 0 && (s % 17 !== 8)) seat(p[0], p[1], mix(a[i], a[i + 1], (s + 0.5) / m)[2], [80, -44]); }
      }
    }
    for (let i = 0; i + 1 < edge_.length; i++) {
      const [p, q] = [edge_[i], edge_[i + 1]];
      const [o, u] = [out[i], out[i + 1]];
      const F = (e, n, d, z) => [e[0] + n[0] * d, e[1] + n[1] * d, e[2] + z];
      nave.color = tone;
      nave.quad(F(p, o, 0, -0.35), F(q, u, 0, -0.35), F(q, u, 0, 0.92), F(p, o, 0, 0.92));
      nave.color = shade(tone, 0.8);
      nave.quad(F(p, o, 0.16, 0), F(q, u, 0.16, 0), F(q, u, 0.16, 0.92), F(p, o, 0.16, 0.92));
      nave.color = tone.map((v) => 0.35 + 0.65 * v);
      nave.quad(F(p, o, 0, 0.92), F(q, u, 0, 0.92), F(q, u, 0.16, 0.92), F(p, o, 0.16, 0.92));
      nave.color = [0.30, 0.30, 0.30];
      nave.quad(F(p, o, 0, -0.35), F(q, u, 0, -0.35), F(q, u, slots_, -0.35 + slots_ * 0.1), F(p, o, slots_, -0.35 + slots_ * 0.1));
    }
    const [e, n_] = [edge_[0], out[0]]; // the side of it, where it ends in a point
    nave.color = tone;
    nave.quad([e[0], e[1], e[2] - 0.35], [e[0] + n_[0] * 1.2, e[1] + n_[1] * 1.2, e[2] - 0.35], [e[0] + n_[0] * 1.2, e[1] + n_[1] * 1.2, e[2] + 0.92], [e[0], e[1], e[2] + 0.92]);
  };
  const [RED, BLUE, GREEN] = [[0.60, 0.075, 0.025], [0.02, 0.14, 0.42], [0.03, 0.34, 0.23]];
  tier([[70.6, -56.4, 15.8], [71.8, -60.8, 14.2], [70.6, -69, 14.3], [73.2, -73.6, 14.6], [86.4, -77, 15.2], [90.4, -70.5, 14.8], [92.2, -56.6, 15]], 9, 0.42, 11, BLUE);
  tier([[68.2, -59, 22.4], [69.8, -63.6, 20.4], [68.4, -72.6, 20.6], [71, -77.4, 21], [86, -80.8, 21.6], [91.6, -75, 21], [93.4, -61, 21.4]], 8, 0.55, 10, RED);
  tier([[92.0, -62.5, 17.6], [93.2, -54.2, 18.6]], 2, 0.4, 3, GREEN);
  // the stage, with the tilted red platform and the coloured lights of the painting
  nave.color = [0.30, 0.30, 0.31];
  nave.box([82, -36.5, SZ - 0.4], [30, 26, 0.4]);
  nave.color = [0.012, 0.012, 0.014];
  for (const x of [68, 96]) nave.box([x, -36, SZ], [0.4, 25, 20]);
  nave.box([82, -36, 24], [30, 25, 0.3]);
  const RAKE = (x, y) => SZ + 0.25 + Math.max(0, (y + 45) * 0.12);
  const plate = (tone, pts, up = 0) => { const q = pts.map(([x, y]) => [x, y, RAKE(x, y) + up]); nave.color = tone; nave.quad(...q); nave.color = shade(tone, 0.6); q.forEach((a, i) => { const c = q[(i + 1) % 4]; nave.quad([a[0], a[1], a[2] - 0.3], [c[0], c[1], c[2] - 0.3], c, a); }); };
  plate([0.72, 0.10, 0.02], [[76.6, -43.6], [84.6, -46.2], [87.4, -37.4], [78.2, -34.2]]);
  plate([0.62, 0.40, 0.08], [[84, -40.6], [90, -41.8], [91, -34], [82, -32]], 0.05);
  plate([0.36, 0.045, 0.02], [[79, -40], [84.4, -39], [83, -31.4], [77.8, -33]], 0.1);
  // the pit, a white lens between the stage and the stalls
  nave.color = [0.05, 0.05, 0.055];
  nave.box([80.5, -69, 3], [34, 41, 0.3]);
  nave.color = [0.66, 0.66, 0.64];
  const lens = [[72, -49.6], [75.4, -54.2], [81.6, -56], [88, -54.4], [91.6, -49.6]];
  for (let i = 0; i + 1 < lens.length; i++) {
    const [a, c] = [lens[i], lens[i + 1]];
    nave.quad([...a, 4.4], [...c, 4.4], [c[0], -49.4, 4.4], [a[0], -49.4, 4.4]);
    nave.quad([...a, 4.4], [...c, 4.4], [...c, 7.3], [...a, 7.3]);
    nave.beam([...a, 7.3], [...c, 7.3], 0.25, 0.12, undefined, false);
  }
  const back = new T.Mesh(new T.PlaneGeometry(34, 22).rotateX(Math.PI / 2).translate(82, -24.4, 18), shader({
    side: T.DoubleSide,
    vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWorld;
      float cone(vec2 p, float x, float lean, float wide){ float h = 21.0 - p.y; return ss(0.12, -0.12, abs(p.x - x - lean * h) - wide * h) * step(0.0, h); }
      void main(){ vec2 p = vWorld.xz; vec3 c = vec3(0.20, 0.20, 0.21) * (0.7 + 0.5 * fbm(p * 0.12)) + vec3(0.10) * ss(74.0, 79.0, p.x);
        c = mix(c, vec3(1.15, 0.14, 0.03), cone(p, 78.6, -0.06, 0.16) * 0.92);
        c = mix(c, vec3(1.5, 1.45, 1.35), cone(p, 82.6, 0.02, 0.13) * 0.85);
        c = mix(c, vec3(1.35, 1.3, 1.22), cone(p, 87.0, 0.03, 0.15) * 0.8);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  const naveMesh = nave.mesh(stuff({ key: "nave", rough: 0.16, grain: 0.6, side: T.DoubleSide, uniforms: uh, head: "uniform float uHouse;", color: "if (vAux.z < -2.5) { float m = fbm(vWorld.xz * vec2(0.22, 0.3) + vWorld.y * 0.17), n = fbm(vWorld.yz * vec2(0.9, 0.6)); c *= mix(0.42, 1.2, ss(0.25, 0.7, m)) * (0.85 + 0.3 * n); }", glow: LIT }), { cast: false });
  const chair = new Builder();
  chair.color = [0.13, 0.13, 0.14];
  chair.box([0, 0, 0.05], [0.46, 0.5, 0.40]); chair.box([-0.27, 0, 0.1], [0.12, 0.5, 0.92]);
  const sitter = new Builder();
  sitter.color = [1, 1, 1];
  sitter.lathe([[0.2, 0.42], [0.23, 0.86], [0.17, 1.02], [0.06, 1.08]], [-0.06, 0, 0], 7);
  sitter.box([0.2, 0, 0.42], [0.42, 0.34, 0.16]);
  sitter.color = [0.55, 0.38, 0.28]; sitter.lathe([[0.055, 1.05], [0.10, 1.2], [0.07, 1.31], [0, 1.33]], [-0.04, 0, 0], 7);
  sitter.color = [0.09, 0.065, 0.045]; sitter.lathe([[0.11, 1.17], [0.115, 1.26], [0.07, 1.35], [0, 1.37]], [-0.075, 0, 0], 7);
  const dim = (key) => stuff({ key, rough: 0.05, uniforms: uh, head: "uniform float uHouse;", glow: LIT });
  const FROCK = [[0.055, 0.055, 0.065], [0.08, 0.075, 0.075], [0.10, 0.11, 0.16], [0.26, 0.07, 0.06], [0.13, 0.17, 0.17], [0.36, 0.34, 0.30], [0.055, 0.05, 0.06], [0.20, 0.18, 0.19]];
  const chairs = flock(chair.geometry(), dim("chairs"), seats);
  const taken = seats.filter(() => rnd() < 0.94).map((s) => [...s.slice(0, 4), rnd(0.94, 1.06)]);
  const audience = flock(sitter.geometry(), dim("sat"), taken, () => shade(FROCK[Math.floor(rnd() * 8)], rnd(0.8, 1.2)));
  chairs.castShadow = audience.castShadow = false;
  const cast = traffic(person("robe"), [
    ...[[79, -38, 0.3], [80.6, -36.2, -1.2], [81.8, -41, 0.9], [83.6, -37.6, -2], [85.6, -39, -1.4], [82.4, -34.4, 0.1], [87.6, -37.6, 2.6], [88.6, -35.6, -1.8], [78.6, -41.4, 0.5], [85, -43.6, -2.4]].map(([x, y, t], i) => ({ from: [x, y, RAKE(x, y) + (y > -40 ? 0.1 : 0)], turn: t - 1.2, tint: shade([[0.55, 0.54, 0.52], [0.30, 0.30, 0.32], [0.62, 0.50, 0.30]][i % 3], rnd(0.8, 1.15)), size: 1.04 })),
    { from: [80, -43.5, RAKE(80, -43.5)], turn: -Math.PI / 2, tint: [0.72, 0.68, 0.60], size: 1.05 }, { from: [86.6, -45.6, SZ], turn: -2.2, tint: [0.60, 0.05, 0.03], size: 1.06 },
  ], { glow: LIT.replaceAll("uHouse", "1.0") });
  const band_ = flock(sitter.geometry(), dim("sat"), Array.from({ length: 58 }, (_, i) => [82 + ((i % 20) - 9.5) * (0.62 + 0.14 * Math.floor(i / 20)) + rnd(-0.1, 0.1), -53.6 + Math.floor(i / 20) * 1.4, 4.4, i < 20 ? Math.PI / 2 : rnd(-2.6, -0.5), 1]), () => [0.045, 0.045, 0.05]);
  // spotlights from the fronts of the balconies, crossing over the stalls
  const rays = [[[70.4, -57, 16], [80.5, -42.5, 8.6], 1.7, [1.0, 0.80, 0.10]], [[69, -61.5, 21.6], [80, -41, 9], 1.5, [1, 0.97, 0.9]], [[70.4, -67, 14.6], [82, -43, 8.6], 1.2, [1, 0.97, 0.9]], [[92.4, -58, 15.6], [84, -42, 8.6], 1.7, [1.0, 0.78, 0.10]], [[93, -63, 21.8], [83, -40, 9], 1.4, [1.0, 0.34, 0.12]]].map(([a, c, r, tone]) => {
    const d = new T.Vector3(...sub(c, a));
    const m = new T.Mesh(new T.CylinderGeometry(r, 0.12, d.length(), 28, 1, true).translate(0, d.length() / 2, 0), shader({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...uh, uTone: { value: new T.Vector3(...tone) } },
      vertexShader: "varying vec3 vWorld, vN; varying float vOn; void main(){ vOn = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "uniform vec3 uTone; uniform float uHouse; varying vec3 vWorld, vN; varying float vOn; void main(){ vec3 look = normalize(vWorld - cameraPosition); float e = pow(abs(dot(look, normalize(vN))), 1.3); gl_FragColor = vec4(uTone * e * (0.30 - 0.18 * uHouse) * mix(1.5, 0.55, vOn) * ss(1.0, 5.0, distance(vWorld, cameraPosition)), 1.0); }",
    }));
    m.position.set(...a);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    m.frustumCulled = false;
    return m;
  });
  const auditorium = place(naveMesh, back, chairs, audience, cast, band_, ...rays);

  // --- the room with the entries --------------------------------------------------------------------------------------------------------------------------

  const [RX, RY, RZ] = ROOM;
  const room = new Builder();
  room.color = [0.70, 0.69, 0.66];
  const [HW, HD, HH] = [15, 8, 5.2];
  for (const [p, q] of [[[-HW, HD], [-HW, -HD]], [[HW, HD], [-HW, HD]], [[HW, -HD], [HW, HD]], [[-HW, -HD], [HW, -HD]]]) room.quad([RX + p[0], RY + p[1], RZ], [RX + p[0], RY + p[1], RZ + HH], [RX + q[0], RY + q[1], RZ + HH], [RX + q[0], RY + q[1], RZ], Array(4).fill([0, 0, -1, 0]));
  room.color = [0.30, 0.20, 0.12];
  room.quad([RX - HW, RY - HD, RZ], [RX + HW, RY - HD, RZ], [RX + HW, RY + HD, RZ], [RX - HW, RY + HD, RZ], Array(4).fill([0, 0, -1, 1]));
  const sheet = new Builder();
  sheet.color = [0.80, 0.79, 0.75];
  let hung = 0;
  const pin = (x, y, z, t) => { const [c, s] = [Math.cos(t), Math.sin(t)]; const [w, hh] = [0.62, 0.86]; const P = (u, v) => [RX + x + c * u, RY + y + s * u, RZ + z + v]; const k = hung++; sheet.quad(P(-w / 2, 0), P(w / 2, 0), P(w / 2, hh), P(-w / 2, hh), [[0, 0, k, 0], [w, 0, k, 0], [w, hh, k, 0], [0, hh, k, 0]]); };
  for (let i = 0; i < 40; i++) for (let r = 0; r < 4; r++) if (hung < 152) pin(-13.8 + i * 0.727, HD - 0.03, 0.75 + r * 1.02, 0);
  for (let i = 0; i < 15; i++) for (let r = 0; r < 4; r++) { if (hung < ENTRIES) pin(-HW + 0.03, 6 - i * 0.8, 0.75 + r * 1.02, Math.PI / 2); if (hung < ENTRIES) pin(HW - 0.03, -5.4 + i * 0.8, 0.75 + r * 1.02, -Math.PI / 2); }
  const boards = sheet.mesh(stuff({ key: "boards", rough: 0.02, side: T.DoubleSide, color: /* glsl */ `
    { vec2 p = vAux.xy / vec2(0.62, 0.86); float id = floor(vAux.z + 0.5), pw = px / 0.7; vec3 ink = vec3(0.10, 0.10, 0.12); float h0 = hash1(vec2(id, 1.7)), h1 = hash1(vec2(id, 4.1)), h2 = hash1(vec2(id, 8.3));
      vec3 wash = h0 < 0.2 ? vec3(0.10, 0.12, 0.18) : h0 < 0.35 ? vec3(0.55, 0.45, 0.30) : h0 < 0.45 ? vec3(0.42, 0.10, 0.07) : vec3(0.74, 0.73, 0.69); c = wash; if (h0 < 0.2 || (h0 > 0.35 && h0 < 0.45)) ink = vec3(0.75, 0.75, 0.72);
      /* a view above and a plan below, or the other way round */
      float split = 0.42 + 0.2 * h1; vec2 q = p.y > split ? vec2(p.x, (p.y - split) / (1.0 - split)) : vec2(p.x, p.y / split); bool view = (p.y > split) == (h2 > 0.4);
      float in_ = step(0.07, q.x) * step(q.x, 0.93) * step(0.08, q.y) * step(q.y, 0.92); vec3 a = c;
      if (view) { float roof_ = 0.32 + 0.4 * h2 * abs(sin(q.x * (2.0 + 5.0 * h1) + h0 * 9.0)) * step(0.16, q.x) * step(q.x, 0.86); a = mix(a, mix(vec3(0.45, 0.56, 0.68), a, 0.45), 1.0); a = mix(a, mix(ink, wash, 0.25 + 0.4 * h1) * (0.8 + 0.4 * step(0.5, fract(q.x * (9.0 + 12.0 * h1)))), step(q.y, roof_) * step(0.2, q.y)); a = mix(a, wash * 0.6, step(q.y, 0.2)); }
      else { vec2 g = q - 0.5; float ca = cos(h1 * 3.0), sa = sin(h1 * 3.0); g = mat2(ca, sa, -sa, ca) * g; float box_ = max(abs(g.x) - 0.32, abs(g.y) - 0.18 - 0.1 * h2), disc_ = length(g - 0.08 * (h2 - 0.5)) - 0.13; float l = min(abs(box_), h2 > 0.5 ? abs(disc_) : abs(max(abs(g.x - 0.05) - 0.1, abs(g.y) - 0.1))); a = mix(a, ink, clamp((0.008 - l) / pw + 0.5, 0.0, 1.0) * 0.9); a = mix(a, mix(ink, wash, 0.4), step(box_, 0.0) * line(g.x, 0.09, 0.004, pw) * 0.7); }
      c = mix(c, a, in_); c *= 0.9 + 0.1 * step(0.012, min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y))); }` }), { cast: false });
  const stand = new Builder();
  const table = (x, y, w, d) => { stand.color = [0.74, 0.73, 0.70]; stand.box([RX + x, RY + y, RZ], [w, d, 0.92]); };
  table(0, 0, 2.5, 2.3); table(-5.4, 0.4, 2.1, 2.1); table(5.4, 0.4, 2.1, 2.1);
  stand.color = [0.66, 0.65, 0.61]; stand.box([RX, RY, RZ + 0.92], [2.1, 2.0, 0.035]);
  for (const [cx, lumps] of [[-5.4, [[-0.25, 0.1, 0.35, 0.3, 0.5], [0.35, -0.2, 0.3, 0.22, 0.28]]], [5.4, [[0.05, 0.05, 0.62, 0.42, 0.2], [0.1, 0.05, 0.16, 0.16, 0.6], [-0.4, -0.35, 0.16, 0.18, 0.34]]]]) { // the two under cloths
    const n = 44;
    const W2 = 1.16;
    const P = (i, j) => { const [u, v] = [-W2 + (2 * W2 * i) / n, -W2 + (2 * W2 * j) / n]; let z = 0; for (const [a, c, p, q, hh] of lumps) { const d = Math.max(Math.abs(u - a) - p, Math.abs(v - c) - q, 0); z = Math.max(z, hh - d * 1.5 - 0.25 * d * Math.sin(9 * Math.atan2(v - c, u - a))); } const over = Math.max(Math.abs(u), Math.abs(v)) - 1.05; z += 0.012 * Math.sin(u * 17 + v * 9) * Math.min(z * 4, 1); return [RX + cx + Math.max(Math.min(u, 1.06), -1.06), RY + 0.4 + Math.max(Math.min(v, 1.06), -1.06), RZ + 0.935 + z - Math.max(over, 0) * 4]; };
    stand.color = [0.42, 0.43, 0.45];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; const nn = (a, c) => { const [e, g] = [P(a + 1, c), P(a - 1, c)]; const [s, t] = [P(a, c + 1), P(a, c - 1)]; const v = cross(sub(e, g), sub(s, t)); return Math.hypot(...v) < 1e-9 ? [0, 0, 1] : unit(v); }; stand.quad(...q, undefined, [nn(i, j), nn(i + 1, j), nn(i + 1, j + 1), nn(i, j + 1)]); }
  }
  const walled = room.mesh(stuff({ key: "roomwall", rough: 0.04, color: "if (vAux.w > 0.5) { vec2 g = vLocal.xy / vec2(1.8, 0.14); g.x += 0.37 * floor(g.y); c *= (0.86 + 0.28 * hash1(floor(g))) * (1.0 - 0.4 * line(vLocal.y, 0.14, 0.003, px)); }" }));
  const plinths = stand.mesh(stuff({ key: "stands", rough: 0.04, grain: 2 }));
  const card = (tone) => stuff({ key: "card", rough: 0.02, color: `c = vec3(${tone}); if (vAux.z > 0.0 && vAux.w > 0.5 && vAux.w < 3.5) { float f = fract(vAux.y); c *= 0.62 + 0.38 * step(f, 0.12); }` });
  const S = 1 / 78;
  const maquette = [[built, "0.74, 0.73, 0.70"], [sides, "0.74, 0.73, 0.70"], [apronMesh, "0.62, 0.61, 0.58"]].map(([m, tone]) => { const c = new T.Mesh(m.geometry, card(tone)); c.scale.setScalar(S); c.position.set(RX - 67 * S, RY + 66 * S, RZ + 0.955); c.castShadow = c.receiveShadow = true; return c; });
  const jury = traffic(person(), [[-2.1, 0.9, -0.3], [-1.3, 1.9, -0.9], [0.4, 1.9, -1.6], [2.0, 1.1, -2.7], [2.2, -0.4, 2.9], [-7.6, 2.2, 1.7], [8.2, 3.8, 1.5], [9.1, 3.6, 1.8]].map(([x, y, a], i) => ({ from: [RX + x, RY + y, RZ], turn: a, tint: [...DRESS.dark, ...DRESS.bright][(i * 5) % 14], size: 1 })), { shade: RZ });
  const chamber = place(walled, boards, plinths, ...maquette, jury);

  // --- the refusal --------------------------------------------------------------------------------------------------------------------------------------------

  const ghost = new Builder();
  const span = [...edges];
  for (let i = 1; i < 12; i++) { const x = (58 * i) / 12; const y = -(98 + (33 / 135) * x); span.push([[x, y, 10.5], [x, y, 24]]); }
  for (let k = 1; k < 4; k++) for (let i = 0; i < 4; i++) span.push([mix(prowLow[i], prowHigh[i], k / 4), mix(prowLow[(i + 1) % 4], prowHigh[(i + 1) % 4], k / 4)]);
  for (let i = 1; i < 8; i++) span.push([onGlass(i / 8, 0), onGlass(i / 8, 1)], [onGlass(0, i / 8), onGlass(1, i / 8)]);
  span.sort((a, c) => a[0][0] + a[1][0] - a[0][1] * 0.4 - (c[0][0] + c[1][0] - c[0][1] * 0.4));
  for (const [p, q] of span) ghost.beam(p, q, 0.34, 0.34, undefined, false);
  const lines = ghost.mesh(beacon([1.0, 0.92, 0.76], { night: 1.5, day: 1.15 }), { cast: false });
  lines.frustumCulled = false;
  const fence = new Builder(); // a hoarding round what was left
  const PLOT = [[-6, -112], [58, -130], [104, -142], [138, -134], [138, 6], [-6, 6]];
  PLOT.forEach((p, i) => { const q = PLOT[(i + 1) % 6]; fence.color = [0.10, 0.17, 0.24]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); fence.box([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], [L, 0.08, 2.4], Math.atan2(q[1] - p[1], q[0] - p[0])); });
  fence.color = [0.17, 0.15, 0.12];
  fence.flat(PLOT, [], (q) => [...q, 0.1], [0, 0, 1], () => [0, 0, -1, 5]);
  for (let i = 0; i < 26; i++) { fence.color = shade([0.20, 0.17, 0.13], rnd(0.8, 1.2)); fence.lathe([[rnd(2, 5), 0], [rnd(1, 2), rnd(0.8, 1.6)], [0, rnd(1.4, 2.4)]], [rnd(6, 126), rnd(-104, -8), 0], 8); }
  const plot = fence.mesh(stuff({ key: "plot", rough: 0.5, color: "if (vAux.w > 4.5) { float n = fbm(vLocal.xy * 0.07); c = mix(c, vec3(0.15, 0.165, 0.075), ss(0.42, 0.55, n)); c = mix(c, vec3(0.055, 0.06, 0.065), ss(0.60, 0.64, fbm(vLocal.xy * 0.05 + 9.0))); }" }));
  const refused = place(lines, plot);
  const GROUND = [-1918, 165]; // the stadium, in the middle of Cardiff
  const bowl = new Builder();
  {
    const N = 40;
    const R = (k, a, c, z) => { const t = (TAU * k) / N; const e = 2.6; const [x, y] = [Math.sign(Math.cos(t)) * a * Math.abs(Math.cos(t)) ** (2 / e), Math.sign(Math.sin(t)) * c * Math.abs(Math.sin(t)) ** (2 / e)]; return [GROUND[0] + x, GROUND[1] + y, z]; };
    for (let k = 0; k < N; k++) {
      bowl.color = [0.50, 0.51, 0.52]; bowl.quad(R(k, 82, 104, 0), R(k + 1, 82, 104, 0), R(k + 1, 92, 114, 31), R(k, 92, 114, 31));
      bowl.color = [0.38, 0.08, 0.05]; bowl.quad(R(k, 84, 106, 30), R(k + 1, 84, 106, 30), R(k + 1, 40, 62, 2), R(k, 40, 62, 2));
      bowl.color = [0.62, 0.63, 0.63]; bowl.quad(R(k, 95, 117, 32), R(k + 1, 95, 117, 32), R(k + 1, 52, 74, 37), R(k, 52, 74, 37));
      bowl.quad(R(k + 1, 95, 117, 31), R(k, 95, 117, 31), R(k, 52, 74, 36), R(k + 1, 52, 74, 36));
      if (k % 2 === 0) { bowl.color = [0.66, 0.67, 0.67]; bowl.beam(R(k, 92, 114, 31), R(k, 54, 76, 42), 1.1, 1.1); }
    }
    bowl.color = [0.10, 0.21, 0.05]; bowl.box([GROUND[0], GROUND[1], 0.5], [76, 122, 0.4]);
    bowl.color = [0.80, 0.80, 0.78];
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [p, q] = [[GROUND[0] + a * 78, GROUND[1] + c * 100, 0], [GROUND[0] + a * 108, GROUND[1] + c * 132, 90]]; bowl.beam(p, q, 3.4, 3.4); for (const [e, g] of [[40, 60], [60, 20], [10, 78]]) bowl.beam(q, [GROUND[0] + a * e, GROUND[1] + c * g, 40], 0.7, 0.7); }
  }
  const stadium = place(bowl.mesh(stuff({ key: "stadium", rough: 0.08, side: T.DoubleSide, glow: "outgoingLight += diffuseColor.rgb * 0.75 * uNight;" })));

  // --- the building that is there now --------------------------------------------------------------------------------------------------------------------------

  const now = new Builder();
  const A = unit([-0.742, -0.67, 0]); // the way it faces
  const Bx = [-A[1], A[0]];
  const nose = [23, -86]; // the middle of its front
  const W = (s, v, z) => [nose[0] - A[0] * s - Bx[0] * v, nose[1] - A[1] * s - Bx[1] * v, z];
  const wing = (r, z, tone) => { now.color = tone; const o = area(r) < 0 ? [...r].reverse() : r; let u = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const a = (x, y) => [x, y, 1, 7]; now.quad([...p, 0], [...q, 0], [...q, z], [...p, z], [a(u, 0), a(u + L, 0), a(u + L, z), a(u, z)]); u += L; }); now.color = [0.21, 0.215, 0.225]; now.flat(o, [], (q) => [...q, z], [0, 0, 1], () => [0, 0, -1, 0]); };
  plan.centre.slice(1).forEach(([r, name], i) => wing(pairs(r), [17, 16, 18, 13][i] ?? 14, name ? [0.40, 0.27, 0.16] : [0.26, 0.255, 0.27]));
  { // the shell: arches that grow towards the front and lean over it
    const arch = (s, k) => { const t = Math.PI * k; const e = Math.min(s / 84, 1); const w = 26.5 * (1 - 0.35 * e ** 3); const z = 27 + 8 * Math.sin(Math.PI * Math.min(e * 1.5, 1)) - 14 * smooth(0.5, 1, e); return [w * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.82, z * Math.sin(t) ** 0.8]; };
    const [ns, nk] = [22, 28];
    const pt = (i, k) => { const s = (84 * i) / ns; const [v, z] = arch(s, k / nk); return W(s - Math.max(0, 1 - i / 7) * z * 0.34, v, z); };
    now.color = [0.36, 0.215, 0.095];
    for (let i = 0; i < ns; i++) for (let k = 0; k < nk; k++) { const aux = (a, c) => [a * 3.8, c * 2.9, 1, 8]; now.quad(pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k), [aux(i, k), aux(i, k + 1), aux(i + 1, k + 1), aux(i + 1, k)]); }
    now.color = [0.30, 0.18, 0.08]; // the front, set back under the lip
    const F = (k, d) => { const [v, z] = arch(0, k / nk); return W(-z * 0.34 + d, v * 0.985, z * 0.985); };
    for (let k = 0; k < nk / 2; k++) now.quad(F(nk - k, 3), F(k, 3), F(k + 1, 3), F(nk - k - 1, 3), Array(4).fill([0, 0, 1, 8]));
    for (let k = 0; k < nk; k++) now.quad(F(k, 0), F(k, 3), F(k + 1, 3), F(k + 1, 0), Array(4).fill([0, 0, 1, 8]));
    now.color = [0.50, 0.45, 0.36]; now.box([...W(-1.5, 0).slice(0, 2), 5], [6, 42, 0.5], Math.atan2(A[1], A[0])); // a canopy over the doors
    now.color = [0.10, 0.09, 0.07]; for (let i = 0; i < 12; i++) { const v = 19.4 - i * 3.5; now.quad(W(1.6, v, 0.1), W(1.6, v - 3, 0.1), W(0.2, v - 3, 4.6), W(0.2, v, 4.6), Array(4).fill(LAMP)); }
  }
  const centre = now.mesh(stuff({ key: "centre", rough: 0.1, side: T.DoubleSide, color: /* glsl */ `
    { float k = floor(vAux.w + 0.5);
      if (k > 6.5 && k < 7.5) { float row = floor(vAux.y / 0.8 + 0.6 * vnoise(vec2(vAux.x * 0.05, vAux.y * 0.2))); float t = hash1(vec2(row, 3.0)); vec3 slate = t < 0.25 ? vec3(0.20, 0.17, 0.215) : t < 0.5 ? vec3(0.185, 0.205, 0.195) : t < 0.75 ? vec3(0.255, 0.25, 0.255) : vec3(0.15, 0.15, 0.165);
        c = mix(slate, c, step(0.35, c.r)) * (0.85 + 0.3 * hash1(vec2(floor(vAux.x / 0.9 + 7.0 * t), row)));
        float slot = edge(fract(vAux.x / 7.0) - 0.62, px / 7.0) * step(0.55, hash1(vec2(floor(vAux.x / 7.0), floor(vAux.y / 4.0)))) * step(abs(fract(vAux.y / 4.0) - 0.5), 0.2); pane = slot; lit = slot * step(0.5, hash1(vec2(floor(vAux.x / 7.0), 9.0))); c = mix(c, vec3(0.03), slot); }
      if (k > 7.5) { c *= 0.88 + 0.22 * hash1(floor(vAux.xy / vec2(3.8, 2.9))); c *= 1.0 - 0.35 * max(line(vAux.x, 3.8, 0.03, px), line(vAux.y, 2.9, 0.03, px)); } }`, glow: "if (vAux.w > 7.5) { vec3 rr = reflect(look, worldN); rr.z = abs(rr.z); outgoingLight += skyAt(rr) * diffuseColor.rgb * 1.1; outgoingLight += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * 0.35 * uNight * step(vWorld.z, 34.0); }" }));
  const words = document.createElement("canvas"); // the inscription, by Gwyneth Lewis
  [words.width, words.height] = [1024, 640];
  { const g = words.getContext("2d"); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = "700 104px 'Helvetica Neue', Arial, sans-serif"; const put = (s, x, y, w) => { const k = Math.min(1, w / g.measureText(s).width); g.save(); g.translate(x, y); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); }; ["CREU GWIR", "FEL GWYDR", "O FFWRNAIS", "AWEN"].forEach((s, i) => put(s, 14, 86 + i * 150, 480)); ["IN THESE", "STONES", "HORIZONS", "SING"].forEach((s, i) => put(s, 556, 86 + i * 150, 440)); }
  const map = new T.CanvasTexture(words);
  map.anisotropy = 8;
  const script = new Builder();
  { const Z = (v, z) => { const [x, y, q] = W(-z * 0.34 + 2.4, v, z); return [x, y, q]; }; script.quad(Z(17, 8), Z(-17, 8), Z(-17, 21.5), Z(17, 21.5), [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]]); }
  const inscription = new T.Mesh(script.geometry(), shader({ uniforms: { map: { value: map } }, transparent: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: "attribute vec4 aux; varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = aux.xy; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform sampler2D map; varying vec2 vUv; varying vec3 vWorld; void main(){ float a = texture2D(map, vUv).a; if (a < 0.02) discard; vec3 c = mix(vec3(0.05, 0.05, 0.045) + uHorizon * 0.12, vec3(2.4, 1.65, 0.85), clamp(uNight * 1.2 + 0.25, 0.0, 1.0)); gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), a); }" }));
  const goers = strollers(120, (r) => { const p = W(r(-60, -4), r(-34, 34), 0); return clear(p[0], p[1], 2) ? [p[0], p[1], 0.03] : null; }, { seed: 31, tones: [...DRESS.bright, ...DRESS.dark], stride: 12, still: 0.35, z: 0.03 });
  const today = place(centre, inscription, goers);

  // --- the way round -----------------------------------------------------------------------------------------------------------------------------------------------

  const shots = [
    [[0, 330, -520, 96, 66, -70, 12, 38], [6, 258, -430, 66, 68, -74, 12, 38], [12, 196, -345, 40, 70, -78, 13, 41]],
    [[12, -46, -236, 104, 78, -56, 8, 42], [23, 38, -252, 112, 76, -56, 6, 42], [31, 120, -246, 116, 72, -62, 6, 42], [37, 176, -216, 104, 70, -66, 6, 42]],
    [[37, 158, -292, 12, 82, -86, 15, 42], [42.5, 119, -218, 7.5, 82, -88, 15, 50], [48, 96, -162, 4.6, 80, -88, 15.5, 58]],
    [[48, 84, -141, 2.0, 62, -98, 9, 64], [52, 63, -119, 2.4, 42, -70, 10, 66], [55.4, 48, -88, 3.7, 34, -46, 11, 68], [58, 41, -62, 4.9, 66, -90, 13, 68], [61, 43, -45, 5.6, 64, -128, 9, 66]],
    [[61, 86.5, -31.5, 11.6, 79, -70, 14, 56], [67.4, 77, -40.6, 10.8, 81, -74, 16, 62]],
    [[67.4, 69.2, -84.6, 28.2, 83, -52, 11, 66], [74, 75, -70, 21.8, 82, -42, 11, 54]],
    [[74, RX - 11.4, RY - 5.6, RZ + 2.6, RX - 6, RY + 7, RZ + 1.7, 58], [79, RX - 3.4, RY - 4.6, RZ + 2.5, RX - 0.2, RY + 1.6, RZ + 1.2, 52], [84, RX + 0.9, RY - 2.35, RZ + 1.95, RX + 0.05, RY + 0.1, RZ + 1.06, 44]],
    [[84, 76, -244, 24, 66, -66, 13, 48], [90, 16, -216, 36, 68, -66, 9, 48]],
    [[90, -960, -60, 116, -1918, 165, 26, 26], [96, -1130, -40, 104, -1918, 165, 30, 24]],
    [[96, 44, -196, 30, 34, -76, 11, 46], [101, 20, -178, 15, 32, -78, 12, 48], [106, -4, -148, 5, 28, -80, 13, 54]],
    [[106, 98, -174, 4.4, 80, -88, 15, 56], [111, 108, -226, 18, 76, -84, 15, 48], [116, 118, -276, 62, 74, -78, 12, 42], [121, 126, -292, 116, 72, -76, 6, 41]],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => ((t >= 48 && t < 74) || (t >= 74 && t < 84) ? 0.12 : t >= 90 && t < 96 ? 20 : 1),
    orbit: { target: [70, -70, 12], radius: [110, 1200], start: [330, -0.95, 0.34], low: 3, fov: 44 },
    hours: [[0, 9.6], [12, 10.2], [12.1, 10.4], [37, 11.2], [37.1, 13.4], [48, 14.2], [48.1, 15.4], [61, 16.1], [61.1, 23], [74, 23], [74.1, 12.3], [84, 12.6], [84.1, 15.5], [90, 16.05], [90.1, 13.6], [96, 14.2], [96.1, 18.1], [106, 18.6], [106.1, 19.0], [121, 19.55]],
    declination: [[0, 6], [74, 6], [83.9, 14], [84.1, -23.4], [96, -23.4], [96.1, 8], [121, 6]],
    haze: [[0, 7000], [84, 7000], [84.1, 6500], [90, 6500], [90.1, 15000], [96, 15000], [96.1, 7500]],
    exposure: [[0, 1.15], [48, 1.15], [48.1, 1.35], [61, 1.35], [61.1, 1.5], [74, 1.5], [74.1, 1.1], [84, 1.1], [84.1, 1.4], [90, 1.75], [90.1, 1.3], [96, 1.3], [96.1, 1.25], [106, 1.4], [106.1, 1.6], [121, 2.2]],
    light: { tint: 1.3 },
    each({ t, free }) {
      const during = (a, c) => !free && t >= a && t < c;
      const diagram = during(12, 37);
      const indoors = during(61, 74);
      const picking = during(74, 84);
      const winter = during(84, 90);
      docks.visible = !indoors && !picking;
      water.mesh.visible = docks.visible;
      house.visible = free || t < 12 || (t >= 37 && t < 61) || t >= 106;
      plaza.visible = house.visible || (diagram && t > 32.6);
      walkers.visible = !diagram;
      plaza.scale.z = diagram ? Math.max(smooth(32.8, 35, t), 0.01) : 1;
      usual.visible = diagram;
      face.scale.z = Math.max(1 - smooth(23, 24.6, t), 0.001);
      face.visible = t < 24.6;
      uNow.value = t;
      uPlain.value = smooth(33.6, 36, t);
      auditorium.visible = indoors;
      uHouse.value = t < 67.4 ? 1 : 0.3;
      chamber.visible = picking;
      refused.visible = during(84, 96);
      lines.visible = winter;
      lines.geometry.setDrawRange(0, Math.floor(span.length * (1 - smooth(86.2, 89.4, t))) * 24);
      stadium.visible = during(90, 96);
      stadium.scale.z = Math.max(smooth(90.2, 94.4, t), 0.01);
      rows.visible = !diagram;
      today.visible = during(96, 106);
      sails.visible = docks.visible;
      people.visible = docks.visible && !during(84, 96);
      shell.userData.lit.value = t >= 106 && !free ? 0.8 : 0.62;
      air.uCloud.value = during(84, 90) ? 0.75 : 0.5;
      const [focus, reach] = picking ? [[RX, RY, RZ], 20] : during(48, 61) ? [[60, -80, 8], 120] : during(90, 96) ? [[-1918, 165, 30], 260] : during(96, 106) ? [[30, -80, 10], 130] : t < 12 || free ? [[90, -110, 10], 330] : [[70, -90, 10], 210];
      sky.focus.set(...focus);
      sky.reach = reach;
      sky.sun.shadow.normalBias = Math.min(0.8, reach * 0.0022);
      return { shadows: diagram || during(90, 96) };
    },
  });
}
