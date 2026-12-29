// Dome over Manhattan: Fuller's hemisphere on the Midtown of 1960.

import { Air, air } from "./air.js";
import { Builder, TAU, cross, dice, unit } from "./build.js";
import { city, walls } from "./city.js";
import { DRESS, LAMP, T, car, flight, flock, ground, group, puffs, ramp, shader, shade, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { AVENUES, GRID, PAINT, buildings, midtown, piers, shores, steamer, towers } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Midtown, 1960", text: "Manhattan in the year Buckminster Fuller and Shoji Sadao published an aerial photograph of it with a transparent bubble over the middle." },
  { t: 11, title: "Two miles across", text: "From river to river, and from about 22nd Street to 62nd. Fuller put it at two miles wide and one mile high. That is a hemisphere, though the bubble in the picture is a good deal flatter." },
  { t: 26, title: "A mirror", text: "The skin was to be glass reinforced with wire and thinly plated with aluminium on the outside. From New Jersey it would have looked like a mirror." },
  { t: 37, title: "Clear from inside", text: "From the street it was meant to disappear. The Empire State Building, then the tallest in the world, reaches a quarter of the way up." },
  { t: 49, title: "Weather stops here", text: "Rain would run off into gutters and reservoirs. Snow would be melted by heating the shell. This is Central Park at about 62nd Street." },
  { t: 61, title: "The argument", text: "Every building loses heat through its own walls. Under the dome only the dome would. Fuller gave its surface as one eighty-fifth of theirs. By our count of the city’s survey it is about half." },
  { t: 74, title: "Air", text: "A volume this large makes its own weather. In 1960 the buildings below burned oil and coal and their own rubbish, and the streets were full of cars. All of that would have had to go somewhere." },
  { t: 85, title: "Nobody to ask", text: "The edge crosses streets, piers, two rivers and a park. No office in New York could have ordered it, paid for it or answered for it." },
  { t: 96, title: "The one that was built", text: "Fuller’s largest finished dome was the American pavilion at Montreal in 1967, {small} m across. We have set it down in Central Park. In 1976 its plastic skin burned away in minutes. The frame still stands." },
  { t: 109, title: "One at a time", text: "The point about surface was a good one. Cities now deal with it by district heating, thicker walls and better windows, which can be fitted one building at a time." },
];

/** The faces of a sphere of radius 1, each edge of an icosahedron cut in n. */
export function geodesic(n) {
  const a = Math.atan(0.5);
  const at = (h, i) => [Math.cos(h) * Math.cos((TAU * i) / 5), Math.cos(h) * Math.sin((TAU * i) / 5), Math.sin(h)];
  const [top, low] = [[0, 0, 1], [0, 0, -1]];
  const out = [];
  for (let i = 0; i < 5; i++) {
    const [p, q, r, s] = [at(a, i), at(a, i + 1), at(-a, i + 0.5), at(-a, i + 1.5)];
    for (const [A, B, C] of [[top, p, q], [p, r, q], [q, r, s], [r, low, s]]) {
      const v = (j, k) => unit([0, 1, 2].map((c) => (A[c] * (n - j - k) + B[c] * j + C[c] * k) / n));
      for (let j = 0; j < n; j++) for (let k = 0; k < n - j; k++) {
        out.push([[v(j, k), v(j + 1, k), v(j, k + 1)], [[j, k], [j + 1, k], [j, k + 1]]]);
        if (j + k < n - 1) out.push([[v(j + 1, k), v(j + 1, k + 1), v(j, k + 1)], [[j + 1, k], [j + 1, k + 1], [j, k + 1]]]);
      }
    }
  }
  return out;
}

const BASE = 2.5;
const HEAT = /* glsl */ `vec3 heat(float t){ t = clamp(t, 0.0, 1.0); vec3 c = mix(vec3(0.006, 0.004, 0.035), vec3(0.10, 0.004, 0.20), ss(0.0, 0.3, t)); c = mix(c, vec3(0.62, 0.07, 0.10), ss(0.25, 0.55, t)); c = mix(c, vec3(1.25, 0.45, 0.02), ss(0.5, 0.78, t)); return mix(c, vec3(1.9, 1.6, 0.8), ss(0.76, 1.0, t)); }`;

export async function make({ facts, load, stage }) {
  const f = facts["dome-over-manhattan"];
  const R = f.size.height;
  const plan = await load("midtown.json");
  stage.camera.far = 26000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.30, 0.28, 0.25], shadow: 1500, map: 3072 });
  const rnd = dice(1960);
  const P = midtown;
  const water = new Water({ size: 26000, height: 0, deep: [0.018, 0.034, 0.036], swell: 0.5 });
  scene.add(water.mesh);

  const uWinter = { value: 0 }; // snow, outside the dome
  const uHeat = { value: 0 }; // the city as a map of the heat it loses
  const uShut = { value: 0 }; // how far the dome has closed over it, 0 to 1
  const shared = { uWinter, uHeat, uShut };
  const HEAD = `uniform float uWinter, uHeat, uShut; ${HEAT} float hot_ = 0.12; float out_(vec3 p){ return step(${R.toFixed(1)}, length(p)); }`;
  // under the finished part of the dome a wall no longer loses anything to the sky
  const GLOW = `if (uHeat > 0.0) { float under = (1.0 - out_(vWorld)) * ss(0.0, 0.25, uShut * 1.25 - vWorld.z / 1600.0 - 0.25 * length(vWorld.xy) / ${R.toFixed(1)} * 0.0); reflectedLight.directDiffuse *= 1.0 - uHeat; reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, heat(mix(hot_, 0.13 + 0.10 * hot_, under)), uHeat); }`;

  // --- the city ---------------------------------------------------------------------------------------

  const skin = walls({
    paint: PAINT[1960], facade: [3.0, 3.7, 0.46, 0.55], litShare: 0.17, roof: [0.15, 0.14, 0.125], uniforms: shared, head: HEAD, light: GLOW,
    extra: "{ float lv = exp2(ceil(log2(max(max(w.x, w.y) * 1.6, 1.0)))); lit = mix(lit, lit * (hash1(floor(q / lv) + floor(vAux.z * 977.0)) > 0.8 ? 4.4 : 0.15), blur); } lit *= 1.0 - uHeat; hot_ = mix(0.40 + 0.24 * fract(vAux.z * 9.7) + 0.08 * ss(12.0, 0.0, vAux.y), 0.98, pane * 0.9);",
    cap: "{ float s_ = uWinter * out_(vWorld) * ss(0.24, 0.40, n + 0.2 * vFlat.z - 0.08); c = mix(c, vec3(0.74, 0.77, 0.82), s_); hot_ = 0.34 + 0.22 * fract(vAux.z * 23.0); }",
  });
  const near = (o) => { const d = o.rings[0].map((p) => Math.hypot(...p)); return Math.min(...d) < R + 9 && Math.max(...d) > R - 9; };
  const all = buildings(plan);
  const rim = all.filter(near);
  scene.add(city(all.filter((o) => !near(o)), skin, { base: BASE, tile: 700 }));
  const removed = city(rim, skin, { base: BASE, tile: 1600 });
  scene.add(removed);
  const four = new Builder();
  towers(four, BASE);
  const landmarks = four.mesh(stuff({ key: "towers", window: [2.9, 3.7, 1.3, 2.3], lit: 0.34, rough: 0.12, foot: BASE, uniforms: shared, head: HEAD, light: GLOW, color: "{ float lv = exp2(ceil(log2(max(px * 2.6, 1.0)))); lit = mix(lit, lit * (hash1(floor(q / lv) + N.xy * 7.0) > 0.7 ? 2.8 : 0.2), ss(1.0, 2.6, px)); } lit *= 1.0 - uHeat; hot_ = mix(0.5, 0.98, pane * 0.9);" }));
  scene.add(landmarks);

  // the rest of the city across the rivers, as plain blocks
  const rings = plan.land.map((r) => r.map((q) => Array.from({ length: q.length / 2 }, (_, i) => [q[2 * i], q[2 * i + 1]])));
  const inside = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
  const dry = (x, y) => rings.some(([o, ...h]) => inside(x, y, o) && !h.some((q) => inside(x, y, q)));
  const blocks = [];
  const west = [];
  for (let i = 0; i < 26000 && blocks.length + west.length < 7600; i++) {
    const [x, y] = [rnd(-7600, 5000), rnd(-9000, 4500)];
    if ((x > -2330 && x < 2500 && y > -2430 && y < 2200) || !dry(x, y)) continue;
    const [a, b] = [x * 0.8746 - y * 0.4848, x * 0.4848 + y * 0.8746];
    if (a > -490 && a < 320 && b > 1385) continue; // the park
    const isle = Math.abs(a - 60) < 1500 && y > 0;
    const south = y < -4200 && Math.hypot(x + 2400, y + 5400) < 900;
    (x < -3000 ? west : blocks).push([x, y, BASE, isle ? GRID : x < -3000 ? 0.35 : -0.6, rnd(26, 60), south ? rnd(40, 190) : isle ? rnd(18, 48) : rnd(8, 22)]);
  }
  const cube = new Builder();
  cube.color = [1, 1, 1];
  cube.box([0, 0, 0], [1, 0.62, 1]);
  const far = stuff({ key: "far", window: [3.2, 3.7, 1.3, 2.0], lit: 0.3, rough: 0.2, uniforms: shared, head: HEAD, light: GLOW, snow: "uWinter", color: "{ float lv = exp2(ceil(log2(max(px * 2.6, 1.0)))); lit = mix(lit, lit * (hash1(floor(q / lv) + N.xy * 7.0) > 0.7 ? 2.8 : 0.2), ss(1.0, 2.6, px)); } lit *= 1.0 - uHeat; hot_ = lies ? 0.4 : 0.62;" });
  for (const list of [blocks, west]) { const m = flock(cube.geometry(), far, list, () => shade(PAINT[1960][Math.floor(rnd() * 8)], rnd(0.7, 1))); m.castShadow = false; scene.add(m); }

  // --- the ground ------------------------------------------------------------------------------------------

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
    { float s_ = uWinter * step(${R.toFixed(1)}, length(w)) * ss(0.20, 0.42, fbm(w * 0.06) + 0.18); c = mix(c, vec3(0.74, 0.77, 0.83) * (0.94 + 0.08 * vnoise(w * 0.25)), s_); }
    hot_ = 0.10 + 0.05 * vnoise(w * 0.01);`;
  const soil = (extra) => ground({ key: `midtown${extra ? 1 : 0}`, land: ["flags"], size: extra ? 26000 : 1, z: 2.3, uniforms: shared, head: HEAD, color: paving, hole: extra }).material;
  const lit = (m) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${GLOW}`); }; const k = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${k}heat`; return m; };
  scene.add(shores(plan, lit(soil(null))));
  const beyond = new T.Mesh(new T.CircleGeometry(26000, 96), lit(soil("(w.x > -7725.0 && w.x < 5108.0 && w.y > -10083.0 && w.y < 4575.0) || abs(w.x + 60.0 - (w.y - 2200.0) * 0.42) < 620.0")));
  beyond.position.z = 2.3;
  scene.add(beyond);

  const quay = new Builder();
  const slips = [...piers(quay, [-2010, -560], [-1770, 280], { every: 88, long: 230, seed: 4 }), ...piers(quay, [-1740, 340], [-1340, 1000], { every: 118, long: 310, wide: 34, seed: 5 }), ...piers(quay, [-2060, -2200], [-2000, -900], { every: 92, long: 220, seed: 6 })];
  scene.add(quay.mesh(stuff({ key: "piers", rough: 0.25, uniforms: shared, head: HEAD, light: GLOW, snow: "uWinter * step(1609.0, length(vWorld))", color: "hot_ = 0.3;" })));
  const liner = steamer({ long: 260, stacks: 2, decks: 4, hull: [0.045, 0.05, 0.06], stack: [0.45, 0.10, 0.05] });
  const ship = flock(liner, stuff({ key: "ship", rough: 0.05, uniforms: shared, head: HEAD, light: GLOW, color: "hot_ = 0.45;" }), slips.filter((s, i) => (i < 9 ? i % 4 === 1 : i % 3 === 0)).slice(0, 7).map(([x, y, turn], i) => [x, y, 0.3, turn, i > 1 && i < 5 ? 1 : 0.62]));
  const tug = steamer({ long: 34, stacks: 1, decks: 1, hull: [0.18, 0.06, 0.04] });
  const tugs = traffic(tug, [[[-2700, -2600], [-2300, 0]], [[-2350, 500], [-2750, -1800]], [[-2150, 700], [-1500, 2200]], [[1250, -1500], [1900, -500]], [[2300, 200], [1500, -1200]], [[-3000, -1200], [-2620, 300]]].map(([p, q], i) => ({ from: [...p, 0.2], to: [...q, 0.2], speed: 4, phase: i * 0.23 + 0.1, size: i === 2 ? 2 : 1 })), { shade: null });
  scene.add(ship, tugs);

  // cars and people, near the places the camera goes
  const CABS = [[0.62, 0.40, 0.04], [0.62, 0.40, 0.04], [0.05, 0.05, 0.055], [0.10, 0.16, 0.24], [0.40, 0.09, 0.06], [0.50, 0.48, 0.43], [0.13, 0.22, 0.18]];
  const jam = [];
  for (const a of AVENUES) for (const v of [-7, -3.4, 3.4, 7]) for (let b = -2200; b < 1370; b += rnd(16, 60)) {
    if (a === 338 ? false : a === 26 ? b > -1200 && rnd() < 0.6 : rnd() < 0.75) continue;
    const s = v > 0 ? 1 : -1;
    const L = 420;
    const from = [...P(a + v, Math.max(-2300, Math.min(1370, b - s * L / 2))), BASE];
    const to = [...P(a + v, Math.max(-2300, Math.min(1370, b + s * L / 2))), BASE];
    jam.push({ from, to, speed: 9, phase: rnd(), tint: CABS[Math.floor(rnd() * CABS.length)] });
  }
  const cars = traffic(car({ long: 5.2 }), jam, { shade: BASE });
  const walkers = strollers(1300, (r) => { const k = r(); if (k < 0.62) return [...P(338 + (r() < 0.5 ? -1 : 1) * r(11.4, 14.6), r(-640, 10)), BASE]; if (k < 0.8) return [...P(26 + (r() < 0.5 ? -1 : 1) * r(11.4, 14.4), r(-1860, -1480)), BASE]; const q = P(r(-300, 200), r(1405, 1590)); return Math.hypot(...q) < R - 12 ? [...q, BASE] : null; }, { seed: 12, era: "hat", tones: [...DRESS.dark, ...DRESS.bright], stride: 14, still: 0.25 });
  scene.add(cars, walkers);
  const LEAF = [[0.095, 0.145, 0.04], [0.13, 0.17, 0.05], [0.08, 0.12, 0.035]];
  const [grove, wood] = [[], []];
  const M = P(-60, 1500); // where the Montreal dome is set down
  for (let i = 0; i < 5200; i++) {
    const [a, b] = [rnd(-470, 302), rnd(1398, 3300)];
    const p = P(a, b);
    const r = Math.hypot(...p);
    if (Math.abs(r - R) < 16 || Math.hypot(p[0] - M[0], p[1] - M[1]) < 62 || (r < R && rnd() < 0.55) || (Math.abs(a + 190) < 26 && b < 1520) || (Math.abs(a - 10) < 34 && b < 1800)) continue;
    if (r > R && r < R + 300 && Math.abs(a) < 60 && rnd() < 0.7) continue;
    (b < 1760 ? grove : wood).push([...p, rnd(9, 17), BASE]);
  }
  const white = { uniforms: { uWinter }, head: "uniform float uWinter;", snow: "uWinter * step(1609.0, length(vWorld)) * 1.3" };
  scene.add(trees(grove, { tones: LEAF, fine: true, ...white }), trees(wood, { kind: "far", tones: LEAF, ...white }));

  // --- the dome -------------------------------------------------------------------------------------------------

  const N = 30;
  const EDGE = (R * 1.1071) / N;
  const pos = [], nor = [], grid = [], born = [];
  for (const [tri, id] of geodesic(N)) {
    if (Math.max(...tri.map((p) => p[2])) < 0.004) continue;
    const e = (i, j) => tri[j].map((c, k) => c - tri[i][k]);
    const n = unit(cross(e(0, 1), e(0, 2)));
    const mid = tri.reduce((s, p) => s.map((c, k) => c + p[k] / 3), [0, 0, 0]);
    const s = n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0 ? -1 : 1;
    const [t0, t1] = [rnd(-1, 1), rnd(-1, 1)];
    const J = [0, 1].map((k) => Math.floor((id[0][k] + id[1][k] + id[2][k]) / 9));
    const K = Math.floor((3 * N - id.reduce((q, p) => q + p[0] + p[1], 0)) / 9);
    const when = Math.max(mid[2], 0) + 0.05 * Math.abs(Math.sin(J[0] * 7.1 + J[1] * 3.7 + K * 5.3 + Math.floor((Math.atan2(mid[1], mid[0]) + 0.01) / 1.2566)));
    tri.forEach((p, k) => { pos.push(...p.map((c) => c * R)); nor.push(...n.map((c, d) => c * s + 0.012 * (d === 0 ? t0 : d === 1 ? t1 : 0))); grid.push(...id[k]); born.push(when, ...mid); });
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("grid", new T.Float32BufferAttribute(grid, 2));
  g.setAttribute("born", new T.Float32BufferAttribute(born, 4));
  const [uBuilt, uMirror, uLine] = [{ value: 2 }, { value: 1 }, { value: 1 }];
  const glass = (side) => shader({
    uniforms: { uBuilt, uMirror, uLine, ...shared },
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `attribute vec2 grid; attribute vec4 born; uniform float uBuilt; varying vec3 vWorld, vN; varying vec2 vGrid; varying float vIn;
      void main(){ float k = clamp((uBuilt - born.x) / 0.09, 0.0, 1.0); vIn = k; k = 1.0 - k * k * (3.0 - 2.0 * k); vec3 p = position + born.yzw * 130.0 * k; vWorld = p; vN = normal; vGrid = grid; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec3 vWorld, vN; varying vec2 vGrid; varying float vIn; uniform float uBuilt, uMirror, uLine, uWinter, uHeat, uShut; uniform vec3 sunlight; ${HEAT}
      float wire(float x, float step_, float wide, float px){ float d = abs(fract(x / step_ + 0.5) - 0.5) * step_ * ${(EDGE * 0.866).toFixed(2)}; return clamp((wide * 0.5 - d) / px + 0.5, 0.0, 1.0) * min(1.0, wide / px + 0.12); }
      void main(){
        if (vIn < 0.02 || vWorld.z < 14.0) discard;
        vec3 look = normalize(vWorld - cameraPosition), n = normalize(vN); float side = -dot(look, n);
        if (side ${side > 0 ? "<" : ">="} 0.0) discard;
        float far_ = length(vWorld - cameraPosition), px = max(far_ * 0.00115 / max(abs(side), 0.25), 0.02), k = ${N.toFixed(1)} - vGrid.x - vGrid.y;
        float major = max(wire(vGrid.x, 3.0, 5.0, px), max(wire(vGrid.y, 3.0, 5.0, px), wire(k, 3.0, 5.0, px))), minor = max(wire(vGrid.x, 1.0, 1.5, px), max(wire(vGrid.y, 1.0, 1.5, px), wire(k, 1.0, 1.5, px))) * 0.8;
        float frame = max(major, minor) * uLine; vec3 day = uCloudLit; float sunny = max(uSun.z, 0.0);
        vec3 steel = day * 0.30 + uZenith * 0.2 + uGlow * 0.05; vec3 c; float a;
        ${side > 0 ? /* glsl */ `
        vec3 r = reflect(look, n); vec3 s;
        if (r.z > 0.0) { s = skyAt(r); vec2 q = r.xy / (r.z + 0.16); float veil = ss(0.86 - uCloud * 0.62, 1.02 - uCloud * 0.35, fbm(q * vec2(0.9, 2.1) + vec2(uClock * 0.004, 0.0)) + 0.16 * fbm(q * 4.0)) * ss(0.0, 0.14, r.z); s = mix(s, day * 0.9, veil * 0.8); s += uGlow * 9.0 * pow(max(dot(r, uSun), 0.0), 900.0); }
        else { vec2 h = vWorld.xy + r.xy * vWorld.z / max(-r.z, 0.03); vec2 ab = vec2(h.x * 0.8746 - h.y * 0.4848, h.x * 0.4848 + h.y * 0.8746);
          float hudson = step(-3350.0, ab.x) * step(ab.x, -1880.0), east = step(1560.0, ab.x) * step(ab.x, 2300.0); vec2 b_ = floor(ab / vec2(33.0, 26.0));
          vec3 town = mix(vec3(0.12, 0.10, 0.09), vec3(0.34, 0.28, 0.22), hash1(b_)) * (day * 0.8 + 0.1 * uHorizon); town = mix(town, vec3(0.2, 0.16, 0.13) * day, ss(0.02, 0.12, far_ * 0.00001 + length(h - vWorld.xy) * 0.00002));
          s = mix(town, uHorizon * 0.35 + vec3(0.01, 0.03, 0.035), max(hudson, east)); s = mix(s, uHorizon, ss(0.12, 0.0, -r.z)); s += uWinter * 0.0; }
        float fr = pow(1.0 - max(side, 0.0), 4.0); a = mix(0.10, 0.78, uMirror) + 0.2 * fr; c = s * 0.88; c = mix(c, steel, frame * 0.75); a = max(a, frame * 0.8);
        ` : /* glsl */ `
        c = steel * 0.55; a = 0.62 * frame + 0.018;
        `}
        if (uHeat > 0.0) { float t = 0.24 + 0.1 * fbm(vWorld.xy * 0.002 + vWorld.z * 0.002); c = mix(c, heat(t + 0.12 * frame), uHeat); a = mix(a, 0.10 + 0.45 * frame, uHeat); }
        a *= vIn; gl_FragColor = vec4(hazed(c, cameraPosition, vWorld), clamp(a, 0.0, 1.0)); }`,
  });
  const back = new T.Mesh(g, glass(-1));
  const front = new T.Mesh(g, glass(1));
  back.renderOrder = 6;
  front.renderOrder = 7;
  back.frustumCulled = front.frustumCulled = false;
  const foot = new Builder();
  foot.color = [0.42, 0.43, 0.43];
  const n = 90;
  const on = (i, r = R - 3) => [r * Math.cos((TAU * i) / n), r * Math.sin((TAU * i) / n)];
  for (let i = 0; i < n; i++) {
    foot.beam([...on(i), 16], [...on(i + 1), 16], 6, 5);
    foot.beam([...on(i, R - 12), 12.6], [...on(i + 1, R - 12), 12.6], 1.2, 1.2);
    for (let k = 0; k < 6; k++) { const [p, q] = [on(i + k / 6), on(i + (k + 1) / 6, R - 12)]; foot.beam([...p, 14], [...q, 12.6], 0.7, 0.7); }
    const a = (TAU * (i + 0.5)) / n; // two legs that lean together, clear of the avenues
    const [x, y] = [(R - 3) * Math.cos(a), (R - 3) * Math.sin(a)];
    const u = x * 0.8746 - y * 0.4848;
    if (AVENUES.some((v) => Math.abs(v - u) < 13)) continue;
    const t = [-Math.sin(a), Math.cos(a)];
    for (const s of [-1, 1]) foot.beam([x + t[0] * s * 9, y + t[1] * s * 9, -4], [x, y, 15], 2.4, 2.4);
    foot.box([x, y, -4], [24, 6, 7.4], a + Math.PI / 2);
  }
  const edge = foot.mesh(stuff({ key: "foot", rough: 0.12, uniforms: shared, head: HEAD, light: GLOW }));
  scene.add(back, front, edge);

  // helicopters, each with a triangle of the frame
  const heli = new Builder();
  heli.color = [0.12, 0.17, 0.13];
  heli.tube([[-9, 0, 1.6], [-4, 0, 1], [3, 0, 0], [7.5, 0, 0], [9.4, 0, 0.3]], (t) => 0.5 + 1.8 * Math.sin(Math.PI * Math.min(t * 0.9 + 0.08, 1)) ** 0.7, 10);
  heli.tube([[-3, 0, 1.4], [-12, 0, 2.2], [-15, 0, 4.4]], (t) => 0.9 - 0.5 * t, 8);
  heli.box([1, 0, 1.6], [4, 1.6, 2]);
  heli.color = [0.05, 0.06, 0.07];
  heli.box([7.6, 0, 0.3], [2.6, 2.7, 1.1]);
  const blade = new Builder();
  blade.color = [0.08, 0.08, 0.08];
  for (let i = 0; i < 5; i++) { const a = (TAU * i) / 5; blade.beam([0, 0, 4], [10.5 * Math.cos(a), 10.5 * Math.sin(a), 4.15], 0.55, 0.08); }
  const load_ = new Builder();
  load_.color = [0.45, 0.46, 0.46];
  const S = EDGE * 3;
  const tri = [0, 1, 2].map((i) => [(S / 1.732) * Math.cos((TAU * i) / 3), (S / 1.732) * Math.sin((TAU * i) / 3), -90]);
  for (let i = 0; i < 3; i++) { const [p, q] = [tri[i], tri[(i + 1) % 3]]; load_.beam(p, q, 3, 3); load_.color = [0.10, 0.10, 0.10]; load_.beam([0, 0, 0], p, 0.25, 0.25); load_.color = [0.45, 0.46, 0.46]; for (let k = 1; k < 3; k++) { const m = (a, b, t) => a.map((c, d) => c + (b[d] - c) * t); load_.beam(m(p, q, k / 3), m(p, tri[(i + 2) % 3], k / 3), 1, 1); } }
  const metal = stuff({ key: "heli", rough: 0.05 });
  const fleet = Array.from({ length: 16 }, () => { const o = group(heli.mesh(metal), blade.mesh(metal), load_.mesh(metal)); scene.add(o); return o; });

  // --- Montreal ------------------------------------------------------------------------------------------------------

  const r1 = f.size.small / 2;
  const Z = BASE + 24;
  const cage = new Builder();
  const plates = { p: [], n: [] };
  const seen = new Set();
  for (const [t] of geodesic(12)) {
    const q = t.map((p) => p.map((c, i) => c * r1 + [M[0], M[1], Z][i]));
    if (Math.min(...q.map((p) => p[2])) < BASE - 2) continue;
    q.forEach((p) => plates.p.push(...p));
    t.forEach((p) => plates.n.push(...p));
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const key = [q[i], q[j]].map((p) => p.map((c) => c.toFixed(1)).join()).sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      cage.color = [0.55, 0.56, 0.56];
      cage.beam(q[i], q[j], 0.16, 0.16, t[i], false);
      const low = (p, u) => p.map((c, d) => c - u[d] * 1.1);
      cage.beam(low(q[i], t[i]), low(q[j], t[j]), 0.12, 0.12, t[i], false);
      cage.beam(q[i], low(q[j], t[j]), 0.09, 0.09, t[i], false);
    }
  }
  const frame = cage.mesh(stuff({ key: "cage", rough: 0.04, side: T.DoubleSide }));
  const uBurn = { value: 0 };
  const pg = new T.BufferGeometry();
  pg.setAttribute("position", new T.Float32BufferAttribute(plates.p, 3));
  pg.setAttribute("normal", new T.Float32BufferAttribute(plates.n, 3));
  const film = new T.Mesh(pg, shader({
    uniforms: { uBurn }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: "varying vec3 vWorld, vN; void main(){ vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vWorld, vN; uniform float uBurn; void main(){ vec3 look = normalize(vWorld - cameraPosition), n = normalize(vN); vec3 o = vWorld - vec3(${M.map((c) => c.toFixed(1))}, ${Z.toFixed(1)});
      float front = distance(o, vec3(-26.0, -14.0, 24.0)) / 82.0 + 0.22 * fbm(vWorld.xz * 0.12 + vWorld.y * 0.07), k = uBurn * 1.35 - front; if (k > 0.0) discard;
      vec3 r = reflect(look, n * sign(-dot(look, n))); r.z = abs(r.z); float fr = pow(1.0 - abs(dot(look, n)), 3.0); vec3 c = skyAt(r) * 0.9; float a = 0.22 + 0.6 * fr; float hot = ss(-0.10, 0.0, k) * step(0.001, uBurn); c = mix(c, vec3(5.0, 1.5, 0.25), hot); a = max(a, hot); gl_FragColor = vec4(c, a); }`,
  }));
  film.renderOrder = 2;
  const stairs = new Builder(); // the exhibition floors inside
  stairs.color = [0.62, 0.61, 0.58];
  for (const [x, y, z, w, d] of [[-6, 4, 8, 34, 22], [8, -6, 16, 26, 20], [-4, 2, 24, 22, 16]]) { stairs.box([M[0] + x, M[1] + y, BASE + z], [w, d, 0.8], 0.4); for (const s of [-1, 1]) for (const e of [-1, 1]) stairs.box([M[0] + x + s * w * 0.3, M[1] + y + e * d * 0.25, BASE], [0.8, 0.8, z], 0.4); }
  stairs.beam([M[0] - 20, M[1] - 12, BASE], [M[0] + 10, M[1] - 4, BASE + 16], 1.6, 0.6);
  const flame = puffs(Array.from({ length: 80 }, () => { const u = unit([rnd(-1, 1), rnd(-1, 1), rnd(0, 1.2)]); return [M[0] + u[0] * r1, M[1] + u[1] * r1, Z + u[2] * r1 - 2, rnd(8, 17), 1]; }), { color: "vec3(4.2, 1.15, 0.16)", rise: 16, speed: 0.9, drift: [0.4, 0.1] });
  const soot = puffs(Array.from({ length: 70 }, () => [M[0] + rnd(-22, 22), M[1] + rnd(-22, 22), Z + rnd(16, 40), rnd(34, 62), 0.85]), { color: "vec3(0.028, 0.026, 0.026) + uHorizon * 0.03", rise: 190, speed: 0.16, drift: [0.55, 0.2] });
  const montreal = group(frame, film, stairs.mesh(stuff({ key: "floors", rough: 0.05 })), flame, soot);
  scene.add(montreal);

  // --- weather under the crown ----------------------------------------------------------------------------------------------

  const chimneys = all.filter((o) => o.height > 45 && Math.hypot(...o.rings[0][0]) < 1300).filter((_, i) => i % 9 === 0).slice(0, 150).map((o) => [...o.rings[0][0], BASE + o.height + 6, rnd(30, 60), rnd(0.3, 0.75)]);
  const smoke = puffs(chimneys, { color: "vec3(0.20, 0.185, 0.17) * (uCloudLit + 0.15)", rise: 260, speed: 0.05, drift: [0.25, 0.15], strength: 0.75 });
  const pall = puffs(Array.from({ length: 170 }, () => { const [a, r] = [rnd(0, TAU), 1250 * Math.sqrt(rnd())]; return [r * Math.cos(a), r * Math.sin(a), rnd(560, 700), rnd(420, 760), rnd(0.3, 0.6)]; }), { color: "vec3(0.42, 0.33, 0.22) * (uCloudLit + 0.1)", flat: 0.24 });
  const cloud = puffs(Array.from({ length: 120 }, () => { const [a, r] = [rnd(0, TAU), 820 * Math.sqrt(rnd())]; return [r * Math.cos(a), r * Math.sin(a), rnd(1130, 1290), rnd(260, 480), rnd(0.6, 1)]; }), { color: "uCloudLit * 0.85 + uHorizon * 0.3", flat: 0.5 });
  scene.add(smoke, pall, cloud);

  // --- the flight ----------------------------------------------------------------------------------------------------------------

  const eye = (a, b, z) => [...P(a, b), z];
  const shots = [
    [
      [0, -4300, -2300, 640, 100, -260, 60, 40],
      [11, -3300, -2500, 470, 120, -300, 90, 42],
    ],
    [
      [11, -4300, -3300, 1150, 0, 0, 520, 50],
      [18, -3000, -3300, 1350, 0, 0, 640, 52],
      [26, -1500, -2700, 1500, 100, 0, 960, 56],
    ],
    [
      [26, -3270, -900, 46, -600, 60, 660, 54],
      [37, -2700, 60, 30, -600, 100, 760, 62],
    ],
    [
      [37, ...eye(338, -120, 5.2), ...eye(332, -330, 26), 62],
      [42, ...eye(338, -215, 34), ...eye(230, -665, 250), 62],
      [49, ...eye(330, -300, 330), ...eye(60, -900, 980), 66],
    ],
    [
      [49, ...eye(-4, 1478, 8), ...eye(-10, 1800, 22), 58],
      [55, ...eye(8, 1500, 40), ...eye(-20, 1800, 40), 60],
      [61, ...eye(30, 1440, 150), ...eye(-90, 1780, 70), 62],
    ],
    [
      [61, -1700, -3000, 1750, 0, -150, 180, 48],
      [74, -500, -3300, 1500, 0, -60, 330, 50],
    ],
    [
      [74, ...eye(-420, -900, 330), ...eye(120, 0, 480), 62],
      [85, ...eye(-260, -620, 860), ...eye(120, 260, 900), 64],
    ],
    [
      [85, ...eye(26, -1930, 7), ...eye(24, -1600, 40), 62],
      [96, ...eye(18, -1720, 24), ...eye(60, -1500, 60), 66],
    ],
    [
      [96, ...eye(-196, 1405, 12), ...eye(-60, 1500, 30), 56],
      [102, ...eye(-160, 1404, 20), ...eye(-60, 1500, 34), 60],
      [109, ...eye(-20, 1398, 34), ...eye(-60, 1500, 34), 58],
    ],
    [
      [109, -4000, -1500, 420, -100, -100, 520, 50],
      [122, -3000, -1700, 330, 100, -200, 230, 50],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    fill: { small: f.size.small },
    near: (t) => ((t > 37 && t < 61) || (t > 85 && t < 109) ? 0.6 : 8),
    orbit: { target: [0, 0, 500], radius: [260, 6500], start: [4600, -2.3, 0.28], low: 8, fov: 50 },
    hours: [[0, 8.6], [11, 9.4], [11.1, 10], [26, 11.6], [26.1, 16.4], [37, 17], [37.1, 13.6], [49, 14.2], [49.1, 13.4], [61, 14.4], [61.1, 1.6], [74, 2.2], [74.1, 9.3], [85, 10.4], [85.1, 15.2], [96, 15.8], [96.1, 14.4], [109, 15.4], [109.1, 18.9], [122, 20.4]],
    declination: [[0, 12], [49, 12], [49.1, -18], [74, -18], [74.1, 6], [122, 14]],
    haze: [[0, 9000], [26, 11000], [49, 9000], [49.1, 5200], [61, 5200], [61.1, 12000], [73.9, 12000], [74.1, 2600], [85, 1900], [85.1, 9000], [122, 11000]],
    exposure: [[0, 1.1], [26, 1.1], [37, 1.1], [37.1, 1.25], [49, 1.15], [49.1, 1.0], [61, 1.0], [61.1, 1.1], [73.9, 1.1], [74.1, 1.15], [109, 1.15], [109.1, 1.35], [122, 2.0]],
    bloom: [[0, 0.3], [60.9, 0.3], [61.1, 0.45], [74, 0.45], [74.1, 0.3], [109, 0.35], [122, 0.7]],
    light: { tint: 1.45, moon: 0.2 },
    each({ t, w, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const thermal = at(61, 74);
      const weather = at(74, 85);
      const built = free ? 2 : t < 11 ? -1 : t < 26 ? -0.1 + 1.25 * smooth(11.5, 25.6, t) : thermal ? -0.1 + 1.25 * smooth(64, 70.5, t) : t > 109 ? 1.2 - 1.4 * smooth(112.5, 118, t) : 2;
      uBuilt.value = built;
      uHeat.value = thermal ? 1 : 0;
      uShut.value = thermal ? smooth(64, 70.5, t) : 0;
      uWinter.value = at(49, 74) ? 1 : 0;
      uMirror.value = thermal ? 0 : at(26, 37) || t > 109 ? 1 : at(85, 96) ? 0.35 : 0.62;
      uLine.value = 1;
      front.visible = back.visible = built > 0;
      edge.visible = built > 0;
      removed.visible = built <= 0;
      const flying = at(11, 25.8);
      fleet.forEach((o, i) => {
        o.visible = flying;
        if (!flying) return;
        const p = (w * 0.085 + i / 16) % 1;
        const a = i * 2.399 + Math.floor(w * 0.085 + i / 16) * 1.7;
        const h = Math.min(Math.max(built, 0.04), 0.97);
        const c = Math.sqrt(1 - h * h) * (R + 60);
        const goal = [c * Math.cos(a), c * Math.sin(a), h * R + 120];
        const yard = [-3500 + 90 * (i % 4), -900 + 300 * (i % 5), 170];
        const k = p < 0.45 ? smooth(0, 0.45, p) : p < 0.6 ? 1 : 1 - smooth(0.6, 1, p);
        const pos_ = goal.map((q, d) => yard[d] + (q - yard[d]) * k + (d === 2 ? 260 * Math.sin(Math.PI * k) : 0));
        const mid = Math.hypot(pos_[0], pos_[1], pos_[2]);
        if (mid < R + 120) for (let d = 0; d < 3; d++) pos_[d] *= (R + 120) / mid;
        o.position.set(...pos_);
        o.rotation.set(0, p < 0.45 ? 0.12 : p < 0.6 ? 0 : 0.14, Math.atan2(goal[1] - yard[1], goal[0] - yard[0]) + (p < 0.6 ? 0 : Math.PI));
        o.scale.setScalar(1);
        o.children[1].rotation.z = w * 21 + i;
        o.children[2].visible = p < 0.6;
      });
      const m = at(96, 109);
      montreal.visible = m;
      const burn = smooth(100, 105.5, t);
      uBurn.value = burn;
      film.visible = burn < 1;
      flame.visible = m && burn > 0 && t < 106.5;
      flame.userData.show.value = smooth(100, 101, t) * (1 - smooth(104.6, 106.4, t));
      soot.visible = m && t > 100;
      soot.userData.show.value = smooth(100.2, 102, t) * (1 - 0.75 * smooth(105, 109, t));
      smoke.visible = weather || at(0, 11);
      pall.visible = cloud.visible = weather;
      pall.userData.show.value = cloud.userData.show.value = weather ? 0.35 + 0.65 * smooth(74, 82, t) : 0;
      cars.visible = at(37, 49) || at(85, 96);
      walkers.visible = at(37, 61) || at(85, 109);
      water.mesh.visible = !at(37, 49) && !m;
      air.uCloud.value = at(49, 61) ? 0.95 : at(26, 37) ? 0.62 : thermal ? 0 : weather ? 0.12 : 0.5;
      const c = at(37, 49) ? P(330, -420) : at(49, 61) ? P(0, 1650) : at(85, 96) ? P(26, -1650) : m ? M : [0, 0];
      sky.focus.set(c[0], c[1], 0);
      sky.reach = at(37, 49) ? 520 : at(49, 61) ? 420 : at(85, 96) ? 380 : m ? 150 : 1900;
      return { shadows: false };
    },
  });
}
