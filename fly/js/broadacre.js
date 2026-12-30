// Broadacre City: four square miles, an acre to each family, and the model of it.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, LAMP, T, Works, car, flight, flock, ground, group, hills, houses, person, ramp, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { plainer } from "./herd.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "Anywhere", text: "Frank Lloyd Wright thought that the car, the telephone and electric power had made the big city unnecessary. He never proposed a site for what would come instead. This is a piece of prairie two miles square." },
  { t: 11, title: "An acre at least", text: "Every family has an acre or more, held for as long as it is used. About {families} families live on these four square miles, among small farms, factories and workshops." },
  { t: 23, title: "The arterial road", text: "It runs along one edge and takes the place of the railway. There are twelve lanes with a monorail down the middle, and lorries underneath." },
  { t: 36, title: "One car to five", text: "Wright graded the houses by the number of cars that the family owned. Each family was to raise part of what it ate, and would be harder to dismiss or evict because of it." },
  { t: 49, title: "The school at the centre", text: "He put the schools in the middle, where children could reach them without crossing traffic." },
  { t: 60, title: "One tall building", text: "Local government has a tower by the lake. The county architect decides a great deal, and Wright says only that the county chooses its architect." },
  { t: 72, title: "The aerotor", text: "He gave the city a field for personal aircraft that rise straight up. Their shape here is a guess from his later drawings." },
  { t: 85, title: "What was built", text: "A new American house now stands on about a fifth of an acre. That is too much ground to walk across and too little to grow food on, and the land had been the point." },
  { t: 98, title: "The model", text: "His apprentices made it in Arizona in the winter of 1934–35. It was about twelve feet square, and it was shown first at Rockefeller Center in New York. He kept it, and went on revising the idea until he died." },
];

const [COLS, ROWS] = [40, 64]; // acres of 264 by 165 ft
const SUB = [0.53, 0.24, 0.695, 0.735]; // the part shown as an ordinary suburb, in fractions of the plan

/** A house of Wright's kind, for a family with n cars: low, L-shaped, under flat roofs. */
function usonian(n) {
  const b = new Builder();
  const rnd = dice(n * 7);
  const [BRICK, WOOD, ROOF, FLOOR] = [[0.38, 0.17, 0.105], [0.40, 0.235, 0.12], [0.42, 0.355, 0.265], [0.33, 0.13, 0.085]];
  const pane = (p, q, z0, z1) => { b.color = [0.05, 0.06, 0.065]; b.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], Array(4).fill(LAMP)); };
  const slab = (x, y, z, dx, dy) => { b.color = ROOF; b.box([x, y, z], [dx, dy, 0.32]); b.color = WOOD; b.box([x, y, z - 0.12], [dx - 0.5, dy - 0.5, 0.12]); };
  const L = 11 + n * 1.6;
  b.color = FLOOR;
  b.box([-1, -1, 0], [L + 5, 11, 0.18]);
  b.color = BRICK; // the living room, open to the south
  b.box([0, 3.2, 0], [L, 0.4, 3.1]);
  b.box([-L / 2, 0, 0], [0.5, 6.8, 3.1]);
  for (let i = 0; i <= 5; i++) { b.color = WOOD; b.box([-L / 2 + (L * i) / 5, -3.3, 0], [0.22, 0.3, 3.1]); }
  pane([-L / 2, -3.2], [L / 2, -3.2], 0.2, 3);
  slab(-0.6, -0.4, 3.1, L + 3.4, 9.6);
  const W = 8 + n * 3.2; // the bedrooms, behind and lower
  b.color = WOOD;
  b.box([L / 2 - 0.4, 3.2 + W / 2, 0], [5.6, W, 2.35]);
  pane([L / 2 - 3.25, 3.4 + W], [L / 2 - 3.25, 3.6], 1.15, 2.2);
  pane([L / 2 + 2.45, 3.6], [L / 2 + 2.45, 3.4 + W], 1.5, 2.2);
  slab(L / 2 - 0.4, 3.2 + W / 2, 2.45, 7.8, W + 2);
  b.color = BRICK;
  b.box([L / 2 - 3.6, 2.6, 0], [2.7, 2, 5.1]);
  if (n > 3) { // an upper floor
    b.color = WOOD;
    b.box([L / 2 - 5.6, 0.6, 3.42], [8, 5.4, 2.4]);
    pane([L / 2 - 9.6, -2.15], [L / 2 - 1.6, -2.15], 4, 5.6);
    slab(L / 2 - 5.6, 0.3, 5.82, 10.6, 8);
    b.color = BRICK;
    b.box([L / 2 - 5.6, -3.9, 3.42], [9, 0.3, 0.7]);
  }
  const P = 3 * n + 0.6; // the carport
  slab(-L / 2 - P / 2 - 0.6, 1.4, 2.45, P + 1.6, 6.4);
  b.color = BRICK;
  b.box([-L / 2 - P - 0.8, 1.4, 0], [0.45, 5, 2.4]);
  for (let i = 0; i < n; i++) {
    const [x, y] = [-L / 2 - 2 - i * 3, 0.9 + rnd(-0.4, 0.4)];
    b.color = [[0.10, 0.12, 0.17], [0.28, 0.06, 0.045], [0.07, 0.07, 0.075], [0.40, 0.36, 0.28], [0.08, 0.15, 0.11]][i];
    b.box([x, y, 0.35], [1.8, 4.6, 0.6]);
    b.box([x, y + 0.2, 0.95], [1.5, 2.5, 0.55]);
    b.color = [0.03, 0.035, 0.04];
    b.box([x, y + 0.2, 1.0], [1.56, 2.3, 0.34]);
  }
  b.color = [0.13, 0.155, 0.06];
  for (let i = 0; i < 9; i++) b.lathe([[0.8, 0], [0.9, 0.5], [0, 1.1]], [-L / 2 + rnd(0, L), -5.4 - rnd(0, 1.4), 0], 5);
  return b.geometry();
}

/** The same from across the fields: its roofs, its walls and the long window. */
function plainUsonian(n) {
  const b = new Builder();
  const [L, W, P] = [11 + n * 1.6, 8 + n * 3.2, 3 * n + 0.6];
  const lid = (x, y, z, dx, dy) => { // a roof and the edge of it
    const q = [[x - dx / 2, y - dy / 2], [x + dx / 2, y - dy / 2], [x + dx / 2, y + dy / 2], [x - dx / 2, y + dy / 2]];
    b.color = [0.42, 0.355, 0.265];
    b.quad(...q.map((p) => [...p, z]));
    for (let k = 0; k < 4; k++) b.quad([...q[k], z - 0.4], [...q[(k + 1) % 4], z - 0.4], [...q[(k + 1) % 4], z], [...q[k], z]);
  };
  const walls_ = (x0, y0, x1, y1, z0, z1, sides) => { const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (const k of sides) b.quad([...q[k], z0], [...q[(k + 1) % 4], z0], [...q[(k + 1) % 4], z1], [...q[k], z1]); };
  b.color = [0.33, 0.13, 0.085];
  b.quad([-L / 2 - 3.5, -6.5, 0.18], [L / 2 + 1.5, -6.5, 0.18], [L / 2 + 1.5, 4.5, 0.18], [-L / 2 - 3.5, 4.5, 0.18]);
  b.color = [0.38, 0.17, 0.105];
  walls_(-L / 2, -3.2, L / 2, 3.3, 0, 3.1, [1, 2, 3]);
  b.color = [0.05, 0.06, 0.065];
  b.quad([-L / 2, -3.2, 0], [L / 2, -3.2, 0], [L / 2, -3.2, 3], [-L / 2, -3.2, 3], Array(4).fill(LAMP));
  lid(-0.6, -0.4, 3.42, L + 3.4, 9.6);
  b.color = [0.40, 0.235, 0.12];
  walls_(L / 2 - 3.2, 3.2, L / 2 + 2.4, 3.2 + W, 0, 2.35, [1, 2, 3]);
  lid(L / 2 - 0.4, 3.2 + W / 2, 2.77, 7.8, W + 2);
  b.color = [0.38, 0.17, 0.105];
  b.box([L / 2 - 3.6, 2.6, 0], [2.7, 2, 5.1]);
  if (n > 3) {
    b.color = [0.40, 0.235, 0.12];
    walls_(L / 2 - 9.6, -2.1, L / 2 - 1.6, 3.3, 3.42, 5.82, [0, 1, 2, 3]);
    lid(L / 2 - 5.6, 0.3, 6.14, 10.6, 8);
  }
  lid(-L / 2 - P / 2 - 0.6, 1.4, 2.77, P + 1.6, 6.4);
  return b.geometry();
}

export async function make({ facts, stage }) {
  const f = facts.broadacre;
  const S = f.size.side;
  const A = f.shape;
  const at = (fx, fy) => [(fx - 0.5) * S, (0.5 - fy) * S];
  stage.camera.far = 24000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.24, 0.22, 0.14], shadow: 1700, map: 3072 });
  const rnd = dice(1935);
  const num = (v) => Number(v).toFixed(4);

  // --- who has which acre ------------------------------------------------------------------------------

  const [LX, LY, RX, RY] = A.lake;
  const SEAT = at(...A.seat);
  const ART = [(A.arterial[0] - 0.5) * S, (A.arterial[1] - 0.5) * S];
  const HILL = at(A.hills[0], A.hills[1]);
  const mound = (x, y) => { const [dx, dy] = [x - HILL[0], y - HILL[1]]; const a = Math.atan2(dy, dx); return 46 * (1 - smooth(0.12, 1, Math.hypot(dx, dy) / (A.hills[2] * S * (1 + 0.1 * Math.sin(2 * a))))); };
  const inLake = (x, y, k = 1) => { const [u, v] = [x / S + 0.5 - LX, 0.5 - y / S - LY]; const a = Math.atan2(v / RY, u / RX); const r = Math.hypot(u / RX, v / RY); return r < k * (1 + 0.1 * Math.sin(3 * a)); };
  const taken = [[A.roads.x[0] - 0.007, 0, A.roads.x[0] + 0.007, 1], [0.85, 0, 1, 1], [0, A.roads.y[0] - 0.007, 1, A.roads.y[0] + 0.007], [0, A.roads.y[1] - 0.007, 1, A.roads.y[1] + 0.007], [0.12, 0.17, 0.255, 0.64], [0.465, 0.25, 0.53, 0.715], [0.695, 0.25, 0.86, 0.715], [0.385, 0.905, 0.455, 0.975], ...A.towers.map(([x, y]) => [x - 0.02, y - 0.015, x + 0.02, y + 0.015])];
  const list = [[], [], [], [], []];
  const map = new Uint8Array(COLS * ROWS * 4);
  const plots = [];
  const show = { "13,38": 1, "14,36": 2, "15,34": 3, "14,31": 4, "15,28": 5 }; // the row of houses that the camera passes
  let homes = 0;
  const cells = [];
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) cells.push([i, j, show[`${i},${j}`] ? -1 : rnd()]);
  cells.sort((a, b) => a[2] - b[2]);
  for (const [i, j] of cells) {
    const [fx, fy] = [(i + 0.5) / COLS, (j + 0.5) / ROWS];
    if (taken.some(([a, b, c, d]) => fx >= a && fx <= c && fy >= b && fy <= d)) { map[(j * COLS + i) * 4] = 128; continue; }
    if (homes >= A.families) continue;
    const n = show[`${i},${j}`] ?? 1 + Math.floor(rnd() ** 2.1 * 5);
    const [cx, cy] = at(fx, fy);
    const [x, y] = [cx + rnd(-9, 9), cy + rnd(-3, 5)];
    homes++;
    map[(j * COLS + i) * 4] = 255;
    const turn = show[`${i},${j}`] ? 0.12 : [0, 0.15, -0.2, Math.PI, 0.35][Math.floor(rnd() * 5)];
    list[n - 1].push([x, y, mound(x, y), turn, 1, 1]);
    plots.push([x, y]);
  }
  const tMap = new T.DataTexture(map, COLS, ROWS);
  tMap.magFilter = tMap.minFilter = T.NearestFilter;
  tMap.needsUpdate = true;

  // --- how it arrives, and how one part of it goes ----------------------------------------------------------

  const uMade = { value: 0 };
  const uSub = { value: 0 };
  const uModel = { value: 0 };
  const uniforms = { uMade, uSub, uModel, tMap: { value: tMap } };
  const [sx0, sy1] = at(SUB[0], SUB[1]);
  const [sx1, sy0] = at(SUB[2], SUB[3]);
  const ORDER = /* glsl */ `
    float die_(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float order_(vec2 p){ vec2 id = floor((p / ${num(S)} + 0.5) * vec2(${num(COLS)}, ${num(ROWS)})); return length((id + 0.5) / vec2(${num(COLS)}, ${num(ROWS)}) - 0.5) * 1.22 + 0.12 * die_(id); }
    float sold_(vec2 p){ return step(${num(sx0)}, p.x) * step(p.x, ${num(sx1)}) * step(${num(sy0)}, p.y) * step(p.y, ${num(sy1)}) * step((p.y - ${num(sy0)}) / ${num(sy1 - sy0)} * 0.9 + 0.04 * die_(floor(p / 40.0)) + 0.02, uSub); }`;
  const arrive = (m) => {
    const wrap = (mat) => {
      const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey?.() ?? ""];
      mat.onBeforeCompile = (s, r) => {
        was?.call(mat, s, r);
        Object.assign(s.uniforms, { uMade, uSub });
        s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nuniform float uMade, uSub;\n${ORDER}`).replace("#include <begin_vertex>", `#include <begin_vertex>
          { vec2 home = instanceMatrix[3].xy; float k = clamp((uMade - order_(home)) * 22.0, 0.0, 1.0) * (1.0 - sold_(home)); transformed.z = k > 0.0 ? transformed.z * k : -1.0e6; }`);
      };
      mat.customProgramCacheKey = () => `${key}arrives`;
      return mat;
    };
    wrap(m.material);
    m.customDepthMaterial = wrap(new T.MeshDepthMaterial());
    m.userData.stirs = 1; // it only ever grows up from its place
    return m;
  };

  // --- the land ------------------------------------------------------------------------------------------------

  const LAKE = `vec2 u_ = vec2(w.x / ${num(S)} + 0.5 - ${num(LX)}, 0.5 - w.y / ${num(S)} - ${num(LY)}) / vec2(${num(RX)}, ${num(RY)}); float lake_ = length(u_) - (1.0 + 0.1 * sin(3.0 * atan(u_.y, u_.x)));
      float sx_ = (w.x / ${num(S)} + 0.5 - 0.245) / 0.07, sy_ = 0.5 - w.y / ${num(S)} - (0.29 - 0.028 * sx_ + 0.012 * sin(sx_ * 1.7)); float brook_ = (sx_ > -0.05 && sx_ < 10.2) ? abs(sy_) * ${num(S)} - 5.0 : 99.0;`;
  const head = `uniform float uMade, uSub, uModel; uniform sampler2D tMap; ${ORDER}
    vec3 suburb_(vec2 w, float px){ float y = mod(w.y - ${num(sy0)}, 84.0), x = mod(w.x, 20.0); vec2 lot = floor(vec2(w.x / 20.0, (w.y - ${num(sy0)}) / 42.0));
      vec3 c = mix(vec3(0.13, 0.20, 0.055), vec3(0.17, 0.225, 0.075), die_(lot)) * (0.9 + 0.2 * vnoise(w * 0.8)); float s = min(y, 84.0 - y);
      c = mix(c, vec3(0.42, 0.40, 0.37), step(s, 17.0) * ss(1.8, 1.5, abs(x - 4.0))); c = mix(c, vec3(0.46, 0.44, 0.41), step(s, 7.6)); c = mix(c, vec3(0.145, 0.145, 0.15), step(s, 5.6));
      c = mix(c, vec3(0.07, 0.10, 0.035), ss(0.6 + px, 0.3, abs(x - 14.0)) * step(17.0, s) * min(1.0, 0.8 / px)); return c; }`;
  const color = /* glsl */ `
    vec2 g = vec2(w.x / ${num(S)} + 0.5, 0.5 - w.y / ${num(S)});
    ${LAKE} float wet = min(lake_ * 180.0, brook_);
    bool in_ = max(abs(w.x), abs(w.y)) < ${num(S / 2)};
    vec3 wild = mix(vec3(0.225, 0.205, 0.085), vec3(0.155, 0.17, 0.065), fbm(w * 0.004)) * (0.82 + 0.36 * vnoise(w * 0.09)) * (0.92 + 0.16 * vnoise(w * 1.7) * ss(0.6, 0.1, px)); c = wild;
    if (!in_) {
      { vec3 far_ = fields(w, px, d); vec2 m = abs(fract(w / 1609.3 + 0.5) - 0.5) * 1609.3; c = mix(c, far_, ss(200.0, 900.0, max(abs(w.x), abs(w.y)) - ${num(S / 2)})); c = mix(c, vec3(0.33, 0.29, 0.21), ss(5.0 + px, 4.0, min(m.x, m.y)) * min(1.0, 5.0 / px)); }
    } else {
      float o = order_(w), k = ss(0.0, 0.03, uMade - o);
      { vec2 m = abs(fract(w / 1609.3 + 0.5) - 0.5) * 1609.3; c = mix(c, vec3(0.33, 0.29, 0.21), ss(4.0 + px, 3.0, min(m.x, m.y)) * min(1.0, 4.0 / px)); }
      if (k > 0.0) {
        vec2 a = g * vec2(${num(COLS)}, ${num(ROWS)}), id = floor(a), q = (fract(a) - 0.5) * vec2(${num(S / COLS)}, ${num(S / ROWS)});
        float own = texture2D(tMap, (id + 0.5) / vec2(${num(COLS)}, ${num(ROWS)})).r, h = die_(id + 5.0), h2 = die_(id + 9.0);
        vec3 soil = vec3(0.235, 0.165, 0.10), leaf = mix(vec3(0.095, 0.15, 0.04), vec3(0.15, 0.185, 0.06), h2);
        float along = h2 < 0.5 ? q.x : q.y, rows = 0.5 + 0.5 * sin(along * 4.2), rr = mix(ss(0.35, 0.65, rows), 0.5, ss(0.25, 0.8, px));
        vec3 crop = h < 0.34 ? mix(soil, leaf, rr) : h < 0.52 ? mix(vec3(0.40, 0.33, 0.14), vec3(0.34, 0.27, 0.11), rr) : h < 0.70 ? leaf * (0.85 + 0.3 * vnoise(w * 0.25)) : h < 0.86 ? soil * (0.8 + 0.35 * rr) : mix(leaf, vec3(0.20, 0.215, 0.08), 0.6);
        crop *= 0.88 + 0.24 * vnoise(w * 0.12);
        if (own > 0.9) { /* a lawn about the house, beds of vegetables, a drive */
          float r = length(q * vec2(0.85, 1.15)); vec3 lawn = vec3(0.12, 0.175, 0.055) * (0.88 + 0.24 * vnoise(w * 0.6)); crop = mix(crop, lawn, ss(25.0, 21.0, r + 4.0 * vnoise(w * 0.12)));
          float bed = step(abs(q.x - 27.0), 9.0) * step(abs(q.y), 17.0); vec3 kind = mix(vec3(0.07, 0.13, 0.035), vec3(0.20, 0.22, 0.05), step(0.5, die_(vec2(floor(q.y / 3.4), id.x)))); if (abs(q.y) > 13.0) kind = vec3(0.32, 0.10, 0.05); crop = mix(crop, mix(soil, kind, mix(step(0.32, fract(q.x * 0.75)), 0.68, ss(0.2, 0.7, px)) * step(0.10, fract(q.y / 3.4))), bed);
          crop = mix(crop, vec3(0.40, 0.33, 0.235), ss(1.9, 1.6, abs(q.x + 15.0)) * step(0.0, -q.y));
        } else if (own > 0.4) crop = mix(vec3(0.13, 0.165, 0.06), vec3(0.18, 0.195, 0.08), fbm(w * 0.02)) * (0.88 + 0.24 * vnoise(w * 0.5));
        vec2 e = vec2(${num(S / COLS / 2)}, ${num(S / ROWS / 2)}) - abs(q); float hedge = ss(1.3 + px, 0.6, min(e.x, e.y)) * min(1.0, 1.4 / px) * step(0.5, abs(own - 0.5) * 2.0); crop = mix(crop, vec3(0.075, 0.095, 0.035), hedge);
        float lane = abs(fract(a.x / 2.0 + 0.5) - 0.5) * 2.0 * ${num(S / COLS)}; crop = mix(crop, vec3(0.38, 0.32, 0.23), ss(2.6 + px, 2.2, lane) * min(1.0, 2.6 / px) * step(g.x, 0.905) * (own > 0.4 && own < 0.9 ? 0.0 : 1.0));
        vec3 tar = vec3(0.20, 0.195, 0.185) * (0.9 + 0.2 * vnoise(w * 0.7));
        vec2 eighth = abs(fract(g * 8.0 + 0.5) - 0.5) / 8.0 * ${num(S)}; float minor = min(eighth.x + (g.x < 0.03 ? 999.0 : 0.0), eighth.y) ; crop = mix(crop, tar, ss(4.8 + px, 4.4, minor) * min(1.0, 5.0 / px) * step(g.x, 0.905) * step(0.03, lake_ * 0.1));
        float big = min(min(abs(g.x - ${num(A.roads.x[0])}), abs(g.x - ${num(A.roads.x[1])})), min(abs(g.y - ${num(A.roads.y[0])}), abs(g.y - ${num(A.roads.y[1])}))) * ${num(S)};
        crop = mix(crop, vec3(0.12, 0.16, 0.055), step(big, 17.0)); crop = mix(crop, tar, step(big, 12.0)); crop = mix(crop, vec3(0.12, 0.16, 0.055), step(big, 1.6));
        if (g.x > ${num(A.arterial[0] - 0.003)} && g.x < ${num(A.arterial[1] + 0.003)}) crop = tar * 0.8;
        vec2 fd = vec2(g.x - ${num((A.field[0] + A.field[2]) / 2)}, g.y - ${num((A.field[1] + A.field[3]) / 2)}) * ${num(S)}; if (abs(fd.x) < ${num(((A.field[2] - A.field[0]) / 2) * S)} && abs(fd.y) < ${num(((A.field[3] - A.field[1]) / 2) * S)}) { vec2 pad = mod(fd + 26.0, 52.0) - 26.0; float r = length(pad); crop = mix(vec3(0.42, 0.40, 0.36), vec3(0.30, 0.285, 0.26), ss(15.0, 14.0, r)); crop = mix(crop, vec3(0.62, 0.20, 0.10), ss(0.6 + px, 0.3, abs(r - 12.5)) * min(1.0, 0.8 / px)); }
        crop = mix(crop, suburb_(w, px), sold_(w));
        c = mix(c, crop, k);
      }
      c = mix(c, vec3(0.33, 0.28, 0.19), ss(7.0, 1.0, wet)); if (uModel > 0.5 && wet < 0.0) c = vec3(0.07, 0.125, 0.14);
    }`;
  const hole = `uModel < 0.5 ? max(abs(w.x), abs(w.y)) < ${num(S / 2)} && holed_(w) : max(abs(w.x), abs(w.y)) > ${num(S / 2)}`;
  const land = ground({ key: "broadacre", land: ["fields"], size: 20000, uniforms, head: `${head} bool holed_(vec2 w){ ${LAKE} return min(lake_ * 180.0, brook_) < 0.0; }`, hole, color });
  scene.add(land);
  const water = new Water({ size: 3400, height: -0.9, swell: 0.35, deep: [0.020, 0.036, 0.034] });
  scene.add(water.mesh);
  { // the hills, a skin over the plan
    const [n, m] = [16, 64];
    const p = [];
    const idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { const a = (TAU * j) / m; const r = (A.hills[2] * S * 1.08 * i) / n; const [x, y] = [HILL[0] + r * Math.cos(a), HILL[1] + r * Math.sin(a)]; p.push(x, y, mound(x, y) - (i === n ? 0.4 : 0)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const [a, b, c, d] = [i * m + j, (i + 1) * m + j, (i + 1) * m + ((j + 1) % m), i * m + ((j + 1) % m)]; idx.push(a, b, c, a, c, d); }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const rise = new T.Mesh(g, land.material);
    rise.receiveShadow = true;
    scene.add(rise);
  }
  const beyond = hills({ from: 9000, to: 15000, high: 120, color: [0.17, 0.175, 0.09] });
  scene.add(beyond);

  // --- the houses -----------------------------------------------------------------------------------------------------

  const wall = () => stuff({ key: "usonian", rough: 0.2, grain: 0.8, side: T.DoubleSide, lamp: [2.6, 1.5, 0.65], color: "if (vAux.z < -1.5) { pane = 0.9; }" });
  const homes_ = list.map((l, i) => arrive(flock(plainer(usonian(i + 1), [plainUsonian(i + 1), 0.03]), wall(), l)));
  scene.add(...homes_);

  const shade_ = [];
  for (const [x, y] of plots) for (let k = 0; k < 2; k++) { const a = rnd(0, TAU); const r = rnd(20, 27); const [u, v] = [x + r * Math.cos(a) * 1.1, y + r * Math.sin(a) * 0.75]; shade_.push([u, v, rnd(6, 12), mound(u, v) - 0.2]); }
  const [ox, oy, odx, ody] = A.orchards;
  for (let i = 0; i < 36; i++) for (let j = 0; j < 60; j++) if ((j % 10) && (i % 9)) { const [x, y] = at(ox + (odx * i) / 2, oy + (ody * j) / 2); shade_.push([x, y, rnd(4.4, 5.6)]); }
  for (let k = -S / 2 + 10; k < S / 2; k += 21) for (const e of [-15, 15]) { for (const fx of A.roads.x) { const x = (fx - 0.5) * S + e; if (!inLake(x, k, 1.1)) shade_.push([x, k, rnd(8, 12)]); } for (const fy of A.roads.y) if (k < ART[0] - 90) shade_.push([k, (0.5 - fy) * S + e, rnd(8, 12), mound(k, (0.5 - fy) * S + e)]); }
  for (let i = 0; i < 900; i++) { const a = rnd(0, TAU); const r = rnd(1.08, 1.5); const [x, y] = at(LX + RX * r * Math.cos(a) * (1 + 0.1 * Math.sin(3 * a)), LY + RY * r * Math.sin(a)); if (inLake(x, y, 1.05) || Math.hypot(x - SEAT[0], y - SEAT[1] - 24) < 60 || rnd() < 0.5) continue; shade_.push([x, y, rnd(7, 13)]); }
  for (let i = 0; i < 420; i++) { const a = rnd(0, TAU); const r = A.hills[2] * S * Math.sqrt(rnd()) * 0.95; const [x, y] = [HILL[0] + r * Math.cos(a), HILL[1] + r * Math.sin(a)]; if (Math.abs(x) < S / 2 && Math.abs(y) < S / 2) shade_.push([x, y, rnd(8, 14), mound(x, y) - 0.2]); }
  const WALK = [[-480, -420], [-480, -300], [-450, -180], [-430, -60], [-400, 60], [-400, 170]];
  const near_ = ([x, y]) => WALK.some(([a, b]) => Math.hypot(x - a, y - b) < 90);
  const GREEN = [[0.12, 0.165, 0.05], [0.15, 0.19, 0.06], [0.10, 0.14, 0.045]];
  const wood = arrive(trees(shade_.filter((s) => !near_(s)), { kind: "far", tones: GREEN }));
  const wood2 = arrive(trees(shade_.filter(near_), { fine: true, tones: GREEN, seed: 5 }));
  scene.add(wood, wood2);
  const beds = [];
  for (const [x, y] of plots) if (Math.hypot(x + 440, y + 120) < 420) for (let i = 0; i < 9; i++) for (let j = 0; j < 14; j++) if (rnd() < 0.6) beds.push([x + 20 + i * 2 + rnd(-0.2, 0.2), y - 15 + j * 2.3, rnd(0.6, 1.3)]);
  const plant = new Builder();
  plant.color = [1, 1, 1];
  plant.lathe([[0.32, 0], [0.42, 0.5], [0, 1]], [0, 0, 0], 5);
  const greens = arrive(flock(plant.geometry(), stuff({ key: "bed", rough: 0.4 }), beds.map(([x, y, h]) => [x, y, 0, 0, h, h * 0.8]), (i) => [[0.09, 0.15, 0.04], [0.16, 0.20, 0.05], [0.12, 0.17, 0.05], [0.30, 0.12, 0.05]][i % 4]));
  scene.add(greens);

  // --- the public buildings, factories and the road -----------------------------------------------------------------------

  const town = new Works();
  const STONE = [0.60, 0.53, 0.42];
  const COPPER = [0.28, 0.40, 0.33];
  const order = (x, y) => Math.hypot(x / S, y / S) * 1.22 + 0.06;
  const put = (x, y, draw) => town.add(order(x, y), 0.05, draw);
  const [cx, cy] = SEAT;
  put(cx, cy, (b) => { // the county seat
    b.color = STONE;
    b.box([cx, cy + 24, 0], [70, 70, 4]);
    b.box([cx, cy + 24, 4], [58, 58, 8]);
    for (const d of [-12, 12]) {
      b.color = [0.64, 0.58, 0.47];
      b.box([cx + d, cy + 24, 12], [14, 40, 84]);
      b.color = COPPER;
      for (let z = 18; z < 96; z += 6) b.box([cx + d, cy + 24, z], [15.6, 41.6, 1.1]);
      b.color = [0.55, 0.49, 0.39];
      for (const e of [-1, 1]) b.box([cx + d + e * 7.3, cy + 24, 0], [1.2, 9, 101]);
    }
    b.color = [0.50, 0.45, 0.36];
    b.box([cx, cy + 24, 12], [10, 12, 92]);
    b.color = COPPER;
    b.lathe([[1, 0], [0.2, 26]], [cx, cy + 24, 104], 6);
    b.color = STONE;
    for (const e of [-1, 1]) b.box([cx + e * 62, cy + 6, 0], [44, 24, 7]);
    b.box([cx, cy - 36, 0], [16, 60, 0.9]);
  });
  for (const [fx, fy] of A.towers) { // small towers like the one he drew for St Mark's in New York
    const [x, y] = at(fx, fy);
    put(x, y, (b) => {
      b.color = STONE;
      b.box([x, y, 0], [30, 30, 4]);
      for (let k = 0; k < 13; k++) { b.color = [0.10, 0.12, 0.13]; b.box([x, y, 4 + k * 3.7], [14 + k * 0.28, 14 + k * 0.28, 2.6], (k % 2) * 0.02 + 0.5); b.color = COPPER; b.box([x, y, 6.6 + k * 3.7], [15.4 + k * 0.28, 15.4 + k * 0.28, 1.1], 0.5); }
      b.color = [0.62, 0.56, 0.45];
      for (const a of [0.5, 0.5 + Math.PI / 2]) b.box([x, y, 0], [21, 0.7, 54], a);
    });
  }
  const [stx, sty] = at(...A.stadium);
  put(stx, sty, (b) => {
    b.color = [0.56, 0.50, 0.41];
    b.lathe([[183, 0], [183, 20], [176, 20], [172, 18.5], [165, 17], [158, 14.5], [150, 12], [142, 9.5], [134, 7], [126, 4.5], [118, 2]], [stx, sty, 0], 48);
    for (let i = 0; i < 48; i++) { const a = (TAU * i) / 48; b.beam([stx + 183.5 * Math.cos(a), sty + 183.5 * Math.sin(a), 0], [stx + 186 * Math.cos(a), sty + 186 * Math.sin(a), 24], 1.2, 3); }
  });
  const [tx, ty] = at(...A.temple);
  put(tx, ty, (b) => {
    const hex = (r, turn = 0) => Array.from({ length: 6 }, (_, i) => [tx + r * Math.cos((TAU * i) / 6 + turn), ty + r * Math.sin((TAU * i) / 6 + turn)]);
    b.color = STONE; b.prism(hex(62), 0, 6); b.prism(hex(52), 6, 16);
    b.color = [0.42, 0.50, 0.46]; b.prism(hex(36), 16, 34, { top: 0.4, about: [tx, ty] });
    b.color = COPPER; b.prism(hex(13), 34, 62, { top: 0.05, about: [tx, ty] });
    b.color = STONE; for (let i = 0; i < 6; i++) { const [x, y] = hex(74)[i]; b.box([x, y, 0], [18, 18, 7], (TAU * i) / 6); }
  });
  const [scx, scy, scw, sch] = A.school;
  for (let i = 0; i < 9; i++) { // classrooms round gardens, beside a pool
    const [x0, y1] = at(scx, scy + sch * i);
    const [x1, y0] = at(scw, scy + sch * i + 0.027);
    const [mx, my, w, d] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
    put(mx, my, (b) => {
      const wing = (x, y, dx, dy, z) => { b.color = [0.42, 0.20, 0.125]; b.box([x, y, 0], [dx, dy, z]); b.color = [0.48, 0.41, 0.31]; b.box([x, y, z], [dx + 2.6, dy + 2.6, 0.5]); };
      for (const e of [-1, 0, 1]) wing(mx - 4, my + e * d * 0.36, w * 0.78, 10, 3.9);
      wing(mx + w * 0.40, my, 9, d * 0.86, 3.4);
      if (i % 3 === 1) { wing(mx - 6, my, 34, 26, 10.4); b.color = COPPER; b.box([mx - 6, my, 10.9], [22, 14, 2.2]); }
      b.color = [0.46, 0.33, 0.20];
      for (let k = 0; k < 12; k++) b.box([mx + w * 0.40 + 7.6, my - d * 0.4 + (d * 0.8 * k) / 11, 0], [0.4, 0.4, 3.1]);
      for (let k = 0; k < 24; k++) b.box([mx + w * 0.40 + 7, my - d * 0.4 + (d * 0.8 * k) / 23, 3.1], [4.6, 0.25, 0.3]);
    });
  }
  for (let i = 0; i < 24; i++) for (const e of [0, 1]) { // factories by the road
    if (e && !(i % 3)) continue;
    const fy = 0.02 + 0.04 * i;
    const [x0, y1] = at(e ? 0.89 : 0.952, fy);
    const [x1, y0] = at(e ? 0.912 : 0.972, fy + (e ? 0.022 : 0.028));
    if (e && fy > A.field[1] - 0.03 && fy < A.field[3] + 0.005) continue;
    const [mx, my, w, d] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
    put(mx, my, (b) => {
      b.color = i % 2 ? [0.44, 0.22, 0.14] : [0.56, 0.50, 0.41];
      b.box([mx, my, 0], [w, d, 6]);
      for (let k = 0; k < 5; k++) { const y = my - d / 2 + (d * (k + 0.5)) / 5; b.color = [0.38, 0.345, 0.28]; const h = d / 10; b.quad([mx - w / 2, y - h, 6], [mx + w / 2, y - h, 6], [mx + w / 2, y + h * 0.7, 9.4], [mx - w / 2, y + h * 0.7, 9.4], Array(4).fill(BARE)); b.color = [0.10, 0.125, 0.135]; b.quad([mx + w / 2, y + h, 6], [mx - w / 2, y + h, 6], [mx - w / 2, y + h * 0.7, 9.4], [mx + w / 2, y + h * 0.7, 9.4], Array(4).fill(BARE)); for (const s of [-1, 1]) { b.color = [0.44, 0.22, 0.14]; const t = [[mx + (s * w) / 2, y - h, 6], [mx + (s * w) / 2, y + h, 6], [mx + (s * w) / 2, y + h * 0.7, 9.4]]; b.tri(...(s > 0 ? t : t.reverse())); } }
    });
  }
  const works = town.mesh(stuff({ key: "town", rough: 0.16, window: [3.4, 3.7, 2.7, 1.9], lit: 0.35, glass: [0.06, 0.07, 0.075] }));
  scene.add(works);
  const pool = new Builder();
  { const [x0, y1] = at(0.507, 0.27); const [x1, y0] = at(0.515, 0.69); pool.quad([x0, y0, 0.35], [x1, y0, 0.35], [x1, y1, 0.35], [x0, y1, 0.35]); }
  const basin = pool.mesh(stuff({ key: "pool", rough: 0.05, color: "c = vec3(0.04, 0.085, 0.09);", glow: "{ vec3 n = normalize(vec3(0.05 * (vnoise(vWorld.xy * 0.7 + uClock) - 0.5), 0.05 * (vnoise(vWorld.yx * 0.7 - uClock) - 0.5), 1.0)); vec3 rr = reflect(look, n); rr.z = abs(rr.z); outgoingLight = mix(outgoingLight, skyAt(rr), 0.08 + 0.9 * pow(1.0 - max(dot(-look, n), 0.0), 4.0)); }" }), { cast: false });
  const rim = new Builder();
  { const [x0, y1] = at(0.507, 0.27); const [x1, y0] = at(0.515, 0.69); rim.color = [0.52, 0.46, 0.37]; for (const x of [x0, x1]) rim.box([x, (y0 + y1) / 2, 0], [1.2, y1 - y0, 0.6]); rim.color = [0.42, 0.37, 0.29]; for (const x of [x0 - 5, x1 + 5]) rim.box([x, (y0 + y1) / 2, 0], [7, y1 - y0, 0.12]); for (let i = 1; i < 9; i++) { const y = y0 + ((y1 - y0) * i) / 9; rim.color = [0.52, 0.46, 0.37]; rim.box([(x0 + x1) / 2, y, 0.6], [x1 - x0 + 4, 5, 0.4]); } }
  const edging = rim.mesh(stuff({ key: "rim", rough: 0.2 }));
  scene.add(basin, edging);

  const M = (ART[0] + ART[1]) / 2;
  const HALF = (ART[1] - ART[0]) / 2;
  const TOP = 7;
  const road = (y0, y1) => {
    const b = new Builder();
    const [my, d] = [(y0 + y1) / 2, y1 - y0];
    b.color = [0.57, 0.51, 0.42];
    b.box([M, my, TOP - 1.1], [2 * HALF, d, 1.1]);
    for (const e of [-1, 1]) { b.box([M + e * (HALF - 0.3), my, TOP - 1.8], [0.9, d, 2.9]); b.box([M + e * 2.4, my, TOP], [0.4, d, 0.7]); }
    for (let y = y0 + 8; y < y1; y += 16) for (const u of [-28, -14, 0, 14, 28]) b.box([M + u, y, 0], [1.3, 1.3, TOP - 1.1]);
    for (let y = y0 + 12; y < y1; y += 24) { b.color = [0.40, 0.155, 0.095]; b.beam([M, y, TOP], [M, y, TOP + 5.4], 0.9, 0.9); b.box([M, y, TOP + 5.2], [3, 0.7, 0.7]); }
    b.color = [0.50, 0.45, 0.37];
    b.box([M, my, TOP + 5.9], [1.1, d, 1.2]);
    return b.mesh(stuff({ key: "arterial", rough: 0.14, color: `if (lies && vWorld.z > ${num(TOP - 0.4)} && vWorld.z < ${num(TOP + 0.3)}) { float a = abs(vWorld.x - ${num(M)}); c = vec3(0.235, 0.225, 0.21) * (0.88 + 0.24 * vnoise(vWorld.xy * vec2(0.9, 0.12))); if (a < 2.4) c = vec3(0.11, 0.15, 0.05); float u = a - 4.6, l = abs(fract(u / 4.1 + 0.5) - 0.5) * 4.1; if (u > 2.0 && u < 22.6) c = mix(c, vec3(0.66, 0.63, 0.55), ss(0.10 + px, 0.05, l) * step(0.45, fract(vWorld.y / 11.0)) * min(1.0, 0.14 / px)); }` }));
  };
  const inner = road(-S / 2, S / 2);
  const outer = group(road(-S / 2 - 2600, -S / 2), road(S / 2, S / 2 + 2600));
  scene.add(inner, outer);
  const E = S / 2 + 2500;
  const TINT = [[0.06, 0.06, 0.065], [0.30, 0.055, 0.04], [0.07, 0.11, 0.17], [0.40, 0.36, 0.27], [0.08, 0.15, 0.10], [0.50, 0.49, 0.45]];
  const flow = [];
  for (const e of [-1, 1]) for (let l = 0; l < 6; l++) for (let i = 0; i < 26; i++) flow.push({ from: [M + e * (6.6 + l * 4.1), -e * E, TOP], to: [M + e * (6.6 + l * 4.1), e * E, TOP], speed: (30 - l * 2) * rnd(0.95, 1.05), phase: (i + rnd(0, 0.6)) / 26, tint: TINT[Math.floor(rnd() * 6)] });
  for (const [k, axis] of [[(A.roads.x[0] - 0.5) * S, 0], [(A.roads.x[1] - 0.5) * S, 0], [(0.5 - A.roads.y[0]) * S, 1], [(0.5 - A.roads.y[1]) * S, 1]]) for (const e of [-1, 1]) for (let i = 0; i < 16; i++) { const [p, q] = axis ? [[-e * E, k + -e * 6.5, 0.05], [e * (e > 0 ? M - HALF : E), k + -e * 6.5, 0.05]] : [[k + e * 6.5, -e * E, 0.05], [k + e * 6.5, e * E, 0.05]]; if (axis && e < 0) p[0] = M - HALF; flow.push({ from: p, to: q, speed: 17 * rnd(0.9, 1.1), phase: (i + rnd(0, 0.7)) / 16, tint: TINT[Math.floor(rnd() * 6)] }); }
  const motors = traffic(car({ long: 4.8 }), flow, { shade: 0 });
  const lorry = new Builder();
  lorry.color = [1, 1, 1]; lorry.box([-1.2, 0, 0.9], [6.4, 2.3, 2.5]); lorry.color = [0.16, 0.06, 0.04]; lorry.box([3.1, 0, 0.6], [1.9, 2.1, 1.9]); lorry.color = [0.03, 0.03, 0.03]; for (const x of [-3, 2.9]) lorry.box([x, 0, 0], [1, 2.3, 1]);
  const loads = [];
  for (const e of [-1, 1]) for (const u of [7, 21]) for (let i = 0; i < 22; i++) loads.push({ from: [M + e * u, -e * E, 0], to: [M + e * u, e * E, 0], speed: 14 * rnd(0.94, 1.06), phase: (i + rnd(0, 0.5)) / 22, tint: [[0.45, 0.40, 0.30], [0.20, 0.25, 0.20], [0.38, 0.14, 0.08]][i % 3] });
  const lorries = traffic(lorry.geometry(), loads, { shade: null });
  const train = new Builder();
  for (let k = 0; k < 4; k++) {
    const [x0, x1] = [-38 + k * 19.4, -20 + k * 19.4];
    const nose = (t, a, b_) => (k === 0 && t < 0.25 ? a + (b_ - a) * Math.sqrt(t * 4) : k === 3 && t > 0.75 ? a + (b_ - a) * Math.sqrt((1 - t) * 4) : b_);
    const pts = Array.from({ length: 10 }, (_, i) => [x0 + ((x1 - x0) * i) / 9, 0, 2.05]);
    train.color = [0.60, 0.59, 0.55];
    train.tube(pts, (t) => nose(t, 0.35, 1.62), 12);
    train.color = [0.05, 0.06, 0.07];
    for (const s of [-1, 1]) train.box([(x0 + x1) / 2, s * 1.5, 2.2], [15, 0.22, 0.75]);
    train.color = [0.40, 0.10, 0.06];
    for (const s of [-1, 1]) train.box([(x0 + x1) / 2, s * 1.55, 1.55], [15.4, 0.2, 0.3]);
  }
  const rail = traffic(train.geometry(), [0.13, 0.46, 0.79].flatMap((p) => [{ from: [M, -E, TOP + 6.7], to: [M, E, TOP + 6.7], speed: 44, phase: p, tint: [0.6, 0.59, 0.55] }]), { shade: null, gloss: 0.4 });
  scene.add(motors, lorries, rail);
  const [px0, py1] = at(0.507, 0.27);
  const [px1, py0] = at(0.515, 0.69);
  const pupils = strollers(170, (r) => [r() < 0.5 ? px0 - r(2, 9) : px1 + r(2, 9), r(py0, py1), 0.1], { seed: 6, era: "plain", tones: DRESS.bright, stride: 12 });
  const neighbours = strollers(26, (r) => { const [x, y] = plots[Math.floor(r() * plots.length)]; return Math.hypot(x + 440, y + 120) < 330 ? [x + r(-6, 24), y - r(7, 16), 0] : null; }, { seed: 7, era: "plain", tones: DRESS.bright, stride: 5 });
  scene.add(pupils, neighbours);

  // --- aerotors ------------------------------------------------------------------------------------------------------------------

  const hull = new Builder();
  hull.color = [0.62, 0.20, 0.10];
  hull.tube([[-2.6, 0, 1.6], [-1.6, 0, 1.55], [0, 0, 1.5], [1.6, 0, 1.45], [2.7, 0, 1.4]], (t) => 0.18 + 1.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.92 + 0.06))) ** 0.7, 14);
  hull.color = [0.05, 0.065, 0.075];
  hull.lathe([[1.0, 0], [0.95, 0.5], [0.6, 0.95], [0, 1.1]], [0.7, 0, 1.9], 14);
  hull.color = [0.60, 0.55, 0.44];
  hull.tube(Array.from({ length: 28 }, (_, i) => [3.9 * Math.cos((TAU * i) / 28), 3.9 * Math.sin((TAU * i) / 28), 1.75]), 0.2, 6, true);
  for (let k = 0; k < 4; k++) { const a = TAU / 8 + (TAU * k) / 4; hull.beam([Math.cos(a), Math.sin(a), 1.6], [3.8 * Math.cos(a), 3.8 * Math.sin(a), 1.75], 0.22, 0.16); }
  hull.color = [0.1, 0.1, 0.1];
  for (const y of [-0.9, 0.9]) hull.box([0, y, 0], [2.6, 0.18, 0.16]);
  for (const y of [-0.9, 0.9]) for (const x of [-0.8, 0.8]) hull.beam([x, y, 0.1], [x * 0.7, y * 0.7, 0.8], 0.1, 0.1);
  const blade = new Builder();
  blade.color = [0.75, 0.70, 0.60];
  for (let k = 0; k < 5; k++) blade.box([0, 0, 1.68], [7.4, 0.26, 0.05], (Math.PI * k) / 5);
  const paint = stuff({ key: "craft", rough: 0.05, gloss: 0.12 });
  const craft = new T.Group();
  const spin = blade.mesh(paint);
  craft.add(hull.mesh(paint), spin);
  const [fx0, fy0] = at((A.field[0] + A.field[2]) / 2, (A.field[1] + A.field[3]) / 2);
  const parked = [];
  for (const i of [-1, 0, 1]) for (let j = -3; j <= 3; j++) if (rnd() < 0.7 && !(i === 0 && j === 0)) parked.push([fx0 + i * 36, fy0 + j * 52, 0, rnd(0, TAU), 1]);
  const waiting = flock(hull.geometry(), stuff({ key: "waiting", rough: 0.05 }), parked, () => [[1, 1, 1], [0.6, 1.4, 1.6], [0.9, 2, 1.2]][Math.floor(rnd() * 3)]);
  const fleet = traffic(hull.geometry(), Array.from({ length: 12 }, () => ({ from: [rnd(-1500, 1300), rnd(-1500, 1500), rnd(120, 300)], to: [rnd(-1500, 1300), rnd(-1500, 1500), rnd(120, 300)], speed: 32, phase: rnd(), size: 1 })), { shade: null });
  scene.add(craft, waiting, fleet);

  // --- what was built instead ----------------------------------------------------------------------------------------------------

  const estate = new Works();
  const ranks = Math.floor((sy1 - sy0) / 84);
  for (let j = 0; j < ranks; j++) for (const e of [0, 1]) for (let x = sx0 + 14; x < sx1 - 8; x += 20) {
    const X = Math.round(x / 20) * 20 + 9;
    const y = sy0 + j * 84 + (e ? 62 : 22);
    const cut = (y - sy0) / (sy1 - sy0);
    const wall_ = [[0.72, 0.70, 0.64], [0.62, 0.58, 0.49], [0.60, 0.42, 0.33], [0.52, 0.57, 0.58]][Math.floor(rnd() * 4)];
    const roof = [[0.20, 0.17, 0.155], [0.25, 0.19, 0.155], [0.17, 0.18, 0.19]][Math.floor(rnd() * 3)];
    estate.add(cut * 0.9 + 0.05, 0.03, (b) => {
      houses(b, [[X, y, 0, 0, 14.5, 9, 3.2, wall_, roof], [X - 4.6, y + (e ? -3 : 3) * -1.6, 0, Math.PI / 2, 9, 5.6, 3, wall_, roof]], { pitch: 0.55, chimney: null });
      if (rnd() < 0.8) { b.color = TINT[Math.floor(rnd() * 6)]; const v = e ? sy0 + j * 84 + 84 - 12 : sy0 + j * 84 + 12; const cxx = Math.floor(X / 20) * 20 + 4; b.box([cxx, v, 0.3], [1.8, 4.5, 0.6]); b.box([cxx, v, 0.9], [1.5, 2.4, 0.5]); }
    });
  }
  const suburb = estate.mesh(stuff({ key: "estate", rough: 0.12, window: [3.4, 3.2, 1.5, 1.3, 0.2], lit: 0.4 }));
  scene.add(suburb);

  // --- the model, in a gallery -----------------------------------------------------------------------------------------------------

  const DEEP = 720; // from the table top to the floor, at the scale of the model
  const table = new Builder();
  table.color = [0.34, 0.20, 0.10];
  for (const [x, y, dx, dy] of [[0, -S / 2 - 30, S + 120, 60], [0, S / 2 + 30, S + 120, 60], [-S / 2 - 30, 0, 60, S], [S / 2 + 30, 0, 60, S]]) table.box([x, y, -90], [dx, dy, 104]);
  for (const x of [-1, 1]) for (const y of [-1, 1]) table.box([x * S * 0.44, y * S * 0.44, -DEEP], [90, 90, DEEP - 20]);
  table.box([0, 0, -90], [S, S, 84]);
  const bench = table.mesh(stuff({ key: "table", rough: 0.3, grain: 0.01 }));
  const floor = new Builder();
  floor.color = [0.10, 0.075, 0.055];
  floor.box([0, 0, -DEEP - 10], [26000, 26000, 10]);
  const boards = floor.mesh(stuff({ key: "boards", rough: 0.2, grain: 0.004, color: "c *= 1.0 - 0.35 * line(vWorld.y, 130.0, 6.0, px); c *= ss(9000.0, 2500.0, length(vWorld.xy));" }));
  const big = S / 3.66; // twelve feet
  const guests = flock(person("hat"), stuff({ key: "guest", rough: 0.05 }), [[-1100, 2350, -DEEP, -1.35, big], [-380, 2480, -DEEP, -1.75, big * 0.96], [2400, 300, -DEEP, 3.3, big * 1.02], [-2350, -500, -DEEP, 0.2, big * 0.94]], (i) => [[0.10, 0.10, 0.12], [0.24, 0.17, 0.12], [0.13, 0.12, 0.10], [0.16, 0.18, 0.21]][i]);
  const gallery = group(bench, boards, guests);
  scene.add(gallery);
  water.hide = [motors, lorries, rail, pupils, neighbours, fleet, waiting, greens];

  // --- the flight -----------------------------------------------------------------------------------------------------------------------

  const [seatX, seatY] = SEAT;
  const lx = (LX - 0.5) * S;
  const path = [[72, fx0, fy0, 0.2], [74, fx0, fy0, 1.5], [78, fx0 - 14, fy0 + 4, 62], [85.5, fx0 - 330, fy0 + 60, 190]];
  const fly = (t) => [1, 2, 3].map((k) => { const i = Math.max(path.findIndex((p) => p[0] > t) - 1, 0); const [a, b] = t >= 85.5 ? [path[2], path[3]] : [path[i], path[i + 1]]; return a[k] + (b[k] - a[k]) * smooth(a[0], b[0], t); });
  const shots = [
    [
      [0, 360, -2700, 70, 0, 0, 0, 50],
      [6, 200, -2500, 330, 0, -100, 0, 50],
      [13, -260, -2050, 820, 0, -120, 0, 50],
      [23, -760, -1560, 700, 60, 40, 0, 50],
    ],
    [
      [23, M + 44, -1190, 2.6, M - 2, -1090, 5.5, 60],
      [27, M + 43, -1040, 5.5, M - 8, -880, 8, 58],
      [31, M + 30, -800, 22, M - 8, -560, 8, 56],
      [36, M + 14, -560, 20, M - 2, -200, 10, 54],
    ],
    [
      [36, -486, -545, 26, -505, -400, 2, 54],
      [40, -468, -430, 9.5, -430, -335, 3, 56],
      [45, -452, -205, 8.5, -395, -85, 3, 56],
      [49, -440, -40, 13, -350, 130, 2, 56],
    ],
    [
      [49, px1 + 42, -640, 34, px0, -330, 4, 54],
      [54, px1 + 24, -330, 13, px0 - 8, 40, 4, 56],
      [60, px1 + 14, -20, 8, px0 - 12, 380, 6, 56],
    ],
    [
      [60, lx - 20, 180, 5, lx + 10, 700, 24, 52],
      [66, lx - 10, 470, 9, seatX, seatY + 24, 48, 52],
      [72, lx + 92, 742, 26, seatX, seatY + 24, 58, 56],
    ],
    [
      [72, fx0 + 15, fy0 - 9, 2.6, fx0, fy0, 2.4, 52],
      [74.5, fx0 + 17, fy0 - 8, 5, fx0, fy0, 5, 54],
      [78.5, fx0 + 10, fy0 - 14, 72, fx0 - 22, fy0 + 6, 62, 56],
      [85, fx0 - 290, fy0 + 38, 197, fx0 - 420, fy0 + 60, 172, 58],
    ],
    [
      [85, 860, -1040, 230, 380, -520, 0, 52],
      [91, 640, -820, 120, 350, -380, 0, 52],
      [98, 470, -560, 46, 330, -200, 0, 54],
    ],
    [
      [98, -900, -2050, 1150, 0, -60, -60, 50],
      [104, -1500, -3000, 1650, 0, 60, -80, 48],
      [112, -1900, -3900, 1980, 0, 200, -60, 44],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => (t > 97.9 ? 20 : (t > 23 && t < 85) ? 0.5 : 4),
    orbit: { target: [0, 0, 10], radius: [60, 3600], start: [1700, -2.2, 0.4], low: 4, fov: 50 },
    hours: [[0, 6.3], [11, 8.2], [22.9, 9.6], [23, 9.0], [36, 9.6], [36.1, 15.2], [49, 15.8], [49.1, 10.2], [60, 10.7], [60.1, 16.6], [72, 17.2], [72.1, 8.6], [85, 9.4], [85.1, 14.4], [97.9, 15], [98, 10.6], [112, 11.2]],
    declination: 18,
    haze: [[0, 5200], [22, 7000], [97.9, 7000], [98, 400000], [112, 400000]],
    exposure: [[0, 1.25], [10, 1.12], [97.9, 1.12], [98, 1.0], [112, 1.0]],
    light: { tint: 1.45, fill: [[0, 1], [97.9, 1], [98, 0.42], [112, 0.42]] },
    each({ t, w, free }) {
      const model = !free && t >= 98;
      uMade.value = free ? 1.2 : ramp([[7, -0.05], [21.5, 1.12]], t);
      town.now.value = uMade.value;
      uSub.value = free || t < 85 || model ? 0 : ramp([[86.5, 0], [95, 1]], t);
      estate.now.value = uSub.value;
      suburb.visible = uSub.value > 0;
      uModel.value = model ? 1 : 0;
      land.position.z = 0;
      water.mesh.visible = !model && (free || t < 23 || (t > 60 && t < 72) || (t > 78 && t < 85));
      gallery.visible = model;
      sky.dome.visible = !model;
      beyond.visible = outer.visible = !model;
      const live = !model && uMade.value > 1;
      motors.visible = lorries.visible = rail.visible = live;
      inner.visible = basin.visible = edging.visible = uMade.value > 0.98;
      pupils.visible = free || (t > 49 && t < 60);
      neighbours.visible = greens.visible = free || (t > 36 && t < 49);
      fleet.visible = live && !(t > 85 && t < 98);
      waiting.visible = uMade.value > 0.98;
      const [x, y, z] = fly(Math.min(Math.max(t, 72), 85.5));
      craft.position.set(x, y, z);
      craft.rotation.set(0, z > 60 ? 0.12 : 0, 3.0);
      spin.rotation.z = w * 17;
      craft.visible = free || (t > 71.9 && t < 85.1);
      const small = !free && t >= 23 && t < 85;
      if (small) sky.focus.set(...(t < 36 ? [M, -760, 0] : t < 49 ? [-440, -250, 0] : t < 60 ? [px0, -150, 0] : t < 72 ? [lx, 700, 0] : [fx0 - 60, fy0, 0]));
      else sky.focus.set(...(t > 85 && t < 98 ? [380, -520, 0] : [0, 0, 0]));
      sky.reach = small ? (t < 36 ? 420 : t < 60 ? 330 : 420) : t > 85 && t < 98 ? 620 : model ? 2700 : 1750;
      air.uCloud.value = 0.5;
      return { shadows: (!free && t > 6 && t < 23) || (t > 72 && t < 97), bloom: model ? 0.2 : 0.3 };
    },
  });
}
