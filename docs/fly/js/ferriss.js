// Hugh Ferriss: a zoning law as a mountain, and the city that he put in its place.

import { Air, air, dress } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { BARE, DRESS, LAMP, T, Works, beacon, car, flight, flock, ground, person, ramp, shader, smooth, strollers, stuff, traffic } from "./kit.js";

export const stops = [
  { t: 0, title: "The law as a shape", text: "New York’s zoning law of 1916 made buildings step back from the street as they rose. A quarter of each lot could go up to any height. In 1922 Hugh Ferriss drew the largest mass that the law allowed on one block." },
  { t: 10, title: "Cut for daylight", text: "He worked with the architect Harvey Wiley Corbett. The second stage cuts courts into the mass, so that the rooms inside can have windows." },
  { t: 18, title: "Squared, and then trimmed", text: "Sloping walls are awkward to build in steel, so they become steps. The smallest steps are not worth the trouble and are taken off. What remains is a drawing of much of New York in 1930." },
  { t: 30, title: "The Business Center", text: "In 1929 Ferriss published a city of his own. Its Business Center rises 1,200 ft, or {height} m, over the crossing of two highways, with eight flanking towers of about half that." },
  { t: 45, title: "Half a mile apart", text: "The next towers stand at least half a mile away, where the great avenues cross. Between them the city is about six storeys high, and its roofs are planted." },
  { t: 58, title: "Three planes", text: "Express traffic runs in a cutting and local traffic at ground level. People on foot have a plane of their own above both." },
  { t: 71, title: "What he argued against", text: "Roads on pylons and aeroplanes on the roofs are in the book too, in the part about where present habits were leading. “A paradise, perhaps, for the automobile manufacturer!” he wrote. Many readers took them for the proposal." },
  { t: 84, title: "The land beside a tower", text: "It is worth nearly as much as the land under it. A law that shapes each lot by itself will let the towers crowd together. To keep them apart, somebody would have to own or govern everything between." },
  { t: 97, title: "A book", text: "It came out in 1929, and within a year or two very little was being built. Ferriss made his living by drawing other architects’ towers. This was the city he drew for himself." },
];

const BLOCK = 134;
const MILE2 = 6 * BLOCK; // half a mile
const STONE = [0.40, 0.385, 0.36];

export async function make({ facts, stage }) {
  const f = facts.ferriss;
  const H = f.size.height;
  const SIDE = f.size.flanks;
  stage.camera.far = 20000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.24, 0.24, 0.24], shadow: 240, map: 2048 });
  const rnd = dice(1929);
  const uUp = { value: 1 };
  // light from below, stronger on some sides than others
  const lit = (rise = 95, k = 1) => `{ float side_ = 0.5 + 0.5 * dot(normalize(worldN.xy + 1e-4), vec2(-0.80, -0.60)); side_ = 0.10 + 0.95 * side_ * side_; float steep = 1.0 - abs(worldN.z);
    float up_ = exp(-max(vWorld.z, 0.0) / ${rise.toFixed(1)}) + 0.10 * exp(-max(vWorld.z, 0.0) / 420.0);
    outgoingLight += diffuseColor.rgb * uUp * ${k.toFixed(2)} * side_ * steep * up_ * vec3(2.3, 2.15, 1.9); }`;
  const head = "uniform float uUp;";
  const ribs = "if (!lies) { float g = abs(fract(q.x / 6.6) - 0.5) * 6.6; float deep_ = ss(2.2, 2.7, g); c *= 1.0 - 0.42 * mix(deep_, 0.35, ss(1.2, 4.0, px)); c *= 0.90 + 0.2 * vnoise(vec2(q.x * 0.5, q.y * 0.018)); }";
  const tall = (key, more = {}) => stuff({ key, rough: 0.35, grain: 0.35, head, uniforms: { uUp }, color: ribs, glow: lit(), ...more });

  // --- one block, in four stages ---------------------------------------------------------------------

  const [W, D] = [124, 92];
  const street = 46;
  const edge = (x, y) => Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(y));
  const tower = (x, y, k = 1) => Math.abs(x) < 29 * k && Math.abs(y) < 21.5 * k;
  const courts = (x, y) => (Math.abs(Math.abs(x) - 31) < 7.5 && Math.abs(y) > 20) || (Math.abs(y) < 8 && Math.abs(x) > 35) || (Math.abs(x) < 6 && Math.abs(y) > 30);
  const STAGES = [
    (x, y) => Math.max(street + 4.2 * edge(x, y), tower(x, y) ? 330 : 0),
    (x, y) => (courts(x, y) ? 18 : Math.max(street + 4.2 * edge(x, y), tower(x, y) ? 330 : 0)),
    (x, y) => {
      if (courts(x, y)) return 18;
      const step = street + 4.2 * 4 * Math.floor(edge(x, y) / 4);
      if (tower(x, y, 0.42)) return 330;
      if (tower(x, y, 0.6)) return 312;
      return tower(x, y, 0.8) ? 290 : tower(x, y) ? 264 : step;
    },
    (x, y) => {
      if (courts(x, y) || (Math.abs(x) > 50 && Math.abs(y) > 34)) return Math.abs(x) > 50 && Math.abs(y) > 34 ? 32 : 18;
      if (tower(x, y, 0.55)) return 305;
      if (tower(x, y, 0.82)) return 282;
      if (tower(x, y)) return 236;
      const e = edge(x, y);
      return e < 9 ? street : e < 21 ? 92 : 148;
    },
  ];
  const cell = 0.8;
  const [nx, ny] = [Math.round(W / cell) + 2, Math.round(D / cell) + 2];
  const place = [];
  const stagesOf = [];
  const faces = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const [x, y] = [-W / 2 + (i - 1) * cell, -D / 2 + (j - 1) * cell];
    place.push(Math.min(Math.max(x, -W / 2), W / 2), Math.min(Math.max(y, -D / 2), D / 2), 0);
    const off = i === 0 || j === 0 || i === nx || j === ny;
    stagesOf.push(...STAGES.map((g) => (off ? 0 : g(x, y))));
    if (i < nx && j < ny) { const a = j * (nx + 1) + i; faces.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
  }
  const clay = new T.BufferGeometry();
  clay.setIndex(faces);
  clay.setAttribute("position", new T.Float32BufferAttribute(place, 3));
  clay.setAttribute("normal", new T.Float32BufferAttribute(place.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  clay.setAttribute("tall", new T.Float32BufferAttribute(stagesOf, 4));
  const uStage = { value: new T.Vector4(1, 0, 0, 0) };
  const raised = "transformed.z = dot(tall, uStage);";
  const mountain = new T.Mesh(clay, dress(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), {
    key: "clay", uniforms: { uUp, uStage }, vertexHead: "attribute vec4 tall; uniform vec4 uStage;", begin: raised, head,
    color: "diffuseColor.rgb = vec3(0.40, 0.385, 0.36) * (0.80 + 0.4 * fbm(vec2(vWorld.x + vWorld.y, vWorld.z * 0.16) * 0.16)) * (0.92 + 0.16 * vnoise(vec2((vWorld.x + vWorld.y) * 1.6, vWorld.z * 0.05)));",
    glow: lit(120, 0.62),
  }));
  mountain.customDepthMaterial = (() => {
    const m = new T.MeshDepthMaterial();
    m.onBeforeCompile = (s) => {
      s.uniforms.uStage = uStage;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 tall; uniform vec4 uStage;").replace("#include <begin_vertex>", `#include <begin_vertex>\n${raised}`);
    };
    return m;
  })();
  mountain.castShadow = mountain.receiveShadow = true;
  mountain.frustumCulled = false;
  const old = new Builder();
  for (let i = -9; i <= 9; i++) for (let j = -7; j <= 9; j++) {
    if (!i && !j) continue;
    const [x, y] = [i * (W + 24), j * (D + 20)];
    for (const [u, v] of [[-31, -23], [31, -23], [31, 23], [-31, 23]]) {
      old.color = STONE.map((c) => c * rnd(0.55, 0.95));
      const h = i <= 1 && j <= 1 && i > -5 && j > -6 ? rnd(12, 24) : rnd(14, 52);
      old.box([x + u, y + v, 0], [61, 45, h]);
      if (h > 40) old.box([x + u, y + v, h], [30, 24, rnd(10, 60)]);
    }
  }
  const city22 = old.mesh(stuff({ key: "before", rough: 0.4, window: [3.2, 3.8, 1.2, 2.0], lit: 0.1, head, uniforms: { uUp }, glow: lit(26, 0.5) }));
  const paving = ground({ key: "lot", land: ["flags"], size: 9000, color: "vec2 g = abs(fract((w + vec2(74.0, 56.0)) / vec2(148.0, 112.0)) - 0.5) * vec2(148.0, 112.0); float s = max(ss(62.0, 62.4, g.x), ss(46.0, 46.4, g.y)); c = mix(vec3(0.16), vec3(0.23), s) * (0.8 + 0.4 * vnoise(w * 0.3));" });
  const first = new T.Group().add(mountain, city22, paving);
  const lamps22 = new Builder();
  for (let i = -8; i <= 8; i++) for (const e of [-1, 1]) { lamps22.lathe([[0, -0.4], [0.4, 0], [0, 0.4]], [i * 24, e * (D / 2 + 5), 5], 6); lamps22.lathe([[0, -0.4], [0.4, 0], [0, 0.4]], [e * (W / 2 + 5), i * 24, 5], 6); }
  first.add(lamps22.mesh(beacon([1, 0.95, 0.85], { night: 4, day: 2.2 }), { cast: false }));
  const taxis = [];
  for (const [e, l] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) for (let i = 0; i < 9; i++) { const o = (l ? W : D) / 2 + 12 + 3 * (i % 2 ? 1 : -1); const s = i % 2 ? 1 : -1; const [p, q] = l ? [[e * o, -s * 500], [e * o, s * 500]] : [[-s * 500, e * o], [s * 500, e * o]]; taxis.push({ from: [...p, 0], to: [...q, 0], speed: 8, phase: rnd(), tint: [0.05, 0.05, 0.05] }); }
  first.add(traffic(car({ long: 4.4 }), taxis, { shade: null, lit: [3, 2.8, 2.4], glow: "outgoingLight += vec3(2.0) * step(0.9, vColor.r) * step(vColor.b, 0.5) * (1.0 - uNight);" }));
  first.add(strollers(120, (r) => { const u = r(-90, 90); return r() < 0.5 ? [u, (r() < 0.5 ? -1 : 1) * (D / 2 + r(1.5, 4.5)), 0] : [(r() < 0.5 ? -1 : 1) * (W / 2 + r(1.5, 4.5)), u, 0]; }, { seed: 3, era: "hat", tones: DRESS.dark, shade: null }));

  // --- the Business Center --------------------------------------------------------------------------------

  const centre = new Builder();
  const put = (c, d, z0, z1) => { centre.color = STONE; centre.box([...c, z0], [d[0], d[1], z1 - z0]); };
  for (const [w, z0, z1] of [[84, 0, 338], [74, 338, 350], [62, 350, 359], [48, 359, H]]) put([0, 0], [w, w], z0, z1);
  for (const s of [-1, 1]) {
    put([s * 57.5, 0], [31, 62], 0, 304);
    put([0, s * 57.5], [62, 31], 0, 304);
    put([s * 82, 0], [18, 46], 30, 236);
    put([0, s * 82], [46, 18], 30, 236);
    for (const t of [-1, 1]) {
      put([s * 53, t * 53], [38, 38], 0, 262);
      for (const c of [[s * 50, t * 136], [s * 136, t * 50]]) { put(c, [40, 40], 0, SIDE - 14); put(c, [30, 30], SIDE - 14, SIDE - 5); put(c, [20, 20], SIDE - 5, SIDE); }
      put([s * 118, t * 118], [78, 78], 0, 48);
      put([s * 104, t * 104], [40, 40], 48, 92);
    }
  }
  // the highways go in under the buttresses
  const glows = new Builder();
  glows.color = [0.05, 0.05, 0.05];
  for (let k = 0; k < 4; k++) {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
    const at = (u, z) => [c * 73.2 - s * u, s * 73.2 + c * u, z];
    const arch = [[-13, 0], [13, 0], ...Array.from({ length: 9 }, (_, i) => [13 * Math.cos((Math.PI * i) / 8), 13 + 11 * Math.sin((Math.PI * i) / 8)])];
    glows.flat(arch, [], ([u, z]) => at(u, z), [c, s, 0], () => LAMP);
  }
  // long lights down the tower, and a few windows
  for (let k = 0; k < 4; k++) {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
    const at = (r, u, z) => [c * r - s * u, s * r + c * u, z];
    for (const u of [-9.9, -3.3, 3.3, 9.9]) glows.quad(at(42.1, u - 0.8, 308), at(42.1, u + 0.8, 308), at(42.1, u + 0.8, 334), at(42.1, u - 0.8, 334), Array(4).fill(LAMP));
  }
  const great = centre.mesh(tall("great", { window: [6.6, 7.6, 1.1, 2.6], lit: 0.035 }));
  const holes = glows.mesh(stuff({ key: "glows", rough: 0, lamp: [2.6, 2.3, 1.8], glow: "outgoingLight += vec3(1.0, 0.9, 0.75) * step(vAux.z, -1.5) * 0.5;" }), { cast: false });

  // --- the low city, and the towers over its crossings ---------------------------------------------------------

  const N = 27;
  const low = [];
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const [cx, cy] = [(i + 0.5) * BLOCK, (j + 0.5) * BLOCK];
    if (Math.hypot(cx, cy) > N * BLOCK) continue;
    if (i >= -1 && i <= 0 && j >= -1 && j <= 0) continue;
    const side = (n) => { const m = ((n % 6) + 6) % 6; let [a, b] = [n * BLOCK + (m === 0 ? 34 : 11), (n + 1) * BLOCK - (m === 5 ? 34 : 11)]; return [a, b]; };
    let [x0, x1] = side(i);
    let [y0, y1] = side(j);
    if (j >= -2 && j <= 1) { if (i === 1) x0 = 176; if (i === -2) x1 = -176; }
    if (i >= -2 && i <= 1) { if (j === 1) y0 = 176; if (j === -2) y1 = -176; }
    const wide = x1 - x0;
    const split = (wide - 18) / 2;
    for (const k of [0, 1]) low.push([x0 + split / 2 + k * (split + 18), (y0 + y1) / 2, split, y1 - y0, rnd(19, 27)]);
  }
  const unit = new Builder();
  unit.color = [1, 1, 1];
  unit.box([0, 0, 0], [1, 1, 1]);
  const homes = new T.InstancedMesh(unit.geometry(), stuff({ key: "low", rough: 0.3, grain: 0.3, window: [3.6, 3.7, 1.3, 1.9], lit: 0.16, head, uniforms: { uUp },
    color: "if (lies) { float n = fbm(vWorld.xy * 0.11), m = vnoise(vWorld.xy * 0.6); c = mix(vec3(0.16, 0.165, 0.13), vec3(0.055, 0.075, 0.035), ss(0.36, 0.5, n)) * (0.7 + 0.7 * m); }", glow: lit(20, 0.42) }), low.length);
  const o3 = new T.Object3D();
  const tone = new T.Color();
  low.forEach(([x, y, w, d, h], i) => { o3.position.set(x, y, 0); o3.scale.set(w, d, h); o3.updateMatrix(); homes.setMatrixAt(i, o3.matrix); homes.setColorAt(i, tone.setRGB(...STONE.map((c) => c * rnd(0.7, 1.0)))); });
  homes.castShadow = homes.receiveShadow = true;
  homes.frustumCulled = false;

  const peak = (b, [x, y], h, k, turn = false) => {
    b.color = STONE.map((c) => c * rnd(0.85, 1.05));
    for (const [w, d, t] of [[150, 110, 0.16], [112, 84, 0.42], [78, 62, 0.78], [58, 46, 0.93], [40, 32, 1]]) b.box([x, y, 0], turn ? [d * k, w * k, h * t] : [w * k, d * k, h * t]);
  };
  const others = new Builder();
  const tops = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    if ((!i && !j) || Math.hypot(i, j) > 4.3) continue;
    const h = i === 0 && Math.abs(j) === 1 ? f.size.tower : rnd(0.84, 1) * f.size.tower;
    peak(others, [i * MILE2, j * MILE2], h, 0.9, (i + j) % 2 === 0);
    tops.push([i * MILE2, j * MILE2, h]);
  }
  const far = others.mesh(tall("far", { window: [6.6, 7.6, 1.1, 2.6], lit: 0.05 }));

  // the crowd that the law would allow
  const crowd = new Works();
  for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) {
    if (i >= -2 && i <= 1 && j >= -2 && j <= 1) continue;
    if (rnd() < 0.16) continue;
    const r = Math.hypot(i + 0.5, j + 0.5);
    if (r > 8.2) continue;
    crowd.add(r * 0.42 + rnd(0, 0.9), 1.5, (b) => peak(b, [(i + 0.5) * BLOCK, (j + 0.5) * BLOCK], rnd(170, 345) * (1.12 - 0.03 * r), rnd(0.58, 0.72), rnd() < 0.5));
  }
  const pressed = crowd.mesh(tall("crowd", { window: [6.6, 7.6, 1.1, 2.6], lit: 0.05 }));

  // --- the avenue in three planes ----------------------------------------------------------------------------------

  const [Y0, Y1] = [205, MILE2 - 80];
  const planes = new Builder();
  const MID = (Y0 + Y1) / 2;
  planes.color = [0.20, 0.195, 0.185];
  planes.quad([-12, Y0, -7], [12, Y0, -7], [12, Y1, -7], [-12, Y1, -7]);
  planes.color = [0.34, 0.33, 0.31];
  planes.quad([-12, Y1, -7], [-12, Y0, -7], [-12, Y0, 0], [-12, Y1, 0]);
  planes.quad([12, Y0, -7], [12, Y1, -7], [12, Y1, 0], [12, Y0, 0]);
  for (const y of [Y0, Y1]) planes.box([0, y + (y < MID ? -4 : 4), -0.8], [24, 8, 0.82]);
  planes.color = [0.10, 0.095, 0.09];
  planes.quad([12, Y0 + 0.05, -7], [-12, Y0 + 0.05, -7], [-12, Y0 + 0.05, -0.8], [12, Y0 + 0.05, -0.8]);
  planes.quad([-12, Y1 - 0.05, -7], [12, Y1 - 0.05, -7], [12, Y1 - 0.05, -0.8], [-12, Y1 - 0.05, -0.8]);
  planes.color = [0.42, 0.405, 0.375];
  for (const s of [-1, 1]) {
    planes.box([s * 12.3, MID, 0], [0.5, Y1 - Y0, 1]);
    planes.box([s * 28.5, MID, 5.6], [11, Y1 - Y0, 0.7]);
    planes.box([s * 23.1, MID, 6.3], [0.35, Y1 - Y0, 1]);
    for (let y = Y0 + 8; y < Y1; y += 12) planes.box([s * 24, y, 0], [1, 1, 5.6]);
    for (let y = Y0 + 14; y < Y1; y += 24) { planes.color = [0.30, 0.29, 0.27]; planes.box([s * 30.6, y, 6.3], [2.4, 9, 0.6]); planes.color = [0.42, 0.405, 0.375]; }
  }
  const spans = [];
  for (let y = 2 * BLOCK; y < Y1 - 20; y += BLOCK) { // bridges for walkers, streets under them
    spans.push(y);
    planes.color = [0.42, 0.405, 0.375];
    planes.box([0, y, 5.6], [47, 9, 0.7]);
    for (const e of [-1, 1]) planes.box([0, y + e * 4.3, 6.3], [46, 0.35, 1]);
    planes.color = [0.22, 0.215, 0.20];
    planes.box([0, y, -0.9], [24, 22, 0.92]);
  }
  const road = planes.mesh(stuff({ key: "planes", rough: 0.25, head, uniforms: { uUp }, color: "if (lies && vWorld.z < -6.0) { float l = min(abs(abs(vWorld.x) - 4.0), abs(vWorld.x)); c = mix(c, vec3(0.5), ss(0.1 + px, 0.06, l) * min(1.0, 0.14 / px)); }", glow: "outgoingLight += diffuseColor.rgb * vec3(0.55, 0.5, 0.42) * uUp;" }));
  const bushes = new Builder();
  for (const s of [-1, 1]) for (let y = Y0 + 14; y < Y1; y += 24) for (const e of [-3, 0, 3]) { bushes.color = [0.10, 0.12, 0.07]; bushes.lathe([[0.9, 0], [1.4, 0.8], [1.0, 1.9], [0, 2.5]], [s * 30.6, y + e, 6.8], 7); }
  const hedge = bushes.mesh(stuff({ key: "hedge", rough: 0.6, grain: 3 }));
  const walkers = strollers(260, (r) => (r() < 0.8 ? [(r() < 0.5 ? -1 : 1) * r(24, 28.6), r(Y0, Y1), 6.3] : [r(-22, 22), spans[Math.floor(r() * spans.length)] + r(-3.6, 3.6), 6.3]), { seed: 8, era: "hat", tones: DRESS.dark, stride: 20, z: 6.3, shade: null });
  const autos = [];
  const shapes = car({ long: 4.5 });
  const line = (from, to, n, speed) => { for (let i = 0; i < n; i++) autos.push({ from, to, speed: speed * rnd(0.95, 1.05), phase: (i + rnd(0, 0.5)) / n, tint: [0.06, 0.06, 0.065] }); };
  for (const [x, d, v] of [[-9.6, -1, 24], [-6, -1, 28], [-2.2, -1, 32], [2.2, 1, 32], [6, 1, 28], [9.6, 1, 24]]) line([x, d > 0 ? Y0 : Y1, -7], [x, d > 0 ? Y1 : Y0, -7], 13, v);
  for (const [x, d] of [[-19, -1], [-15.5, -1], [15.5, 1], [19, 1]]) line([x, d > 0 ? 160 : 2400, 0], [x, d > 0 ? 2400 : 160, 0], 34, 11);
  for (const k of [-2, -1, 0, 1, 2]) for (const e of [-1, 1]) for (const o of [5, 11]) { const c = k * MILE2; const [a, b] = e > 0 ? [-3400, 3400] : [3400, -3400]; if (k) line([c + e * o, a, 0], [c + e * o, b, 0], 60, 17); line([a, c + e * o, 0], [b, c + e * o, 0], 60, 17); }
  const motors = traffic(shapes, autos, { shade: null, lit: [3.4, 3.1, 2.6] });

  // --- the other city in the book: pylons and landing decks -----------------------------------------------------------

  const wrong = new Works();
  const highways = [];
  const viaduct = (start, axis, at, z) => wrong.add(start, 1.4, (b) => {
    b.color = [0.36, 0.35, 0.33];
    const L = 3000;
    const box = (u, v, w, d, z0, h) => b.box(axis ? [at + v, u, z0] : [u, at + v, z0], axis ? [d, w, h] : [w, d, h]);
    box(0, 0, L, 26, z, 3);
    for (const e of [-1, 1]) box(0, e * 12.6, L, 0.6, z + 3, 1.4);
    for (let u = -L / 2 + 60; u < L / 2; u += 67) { for (const e of [-1, 1]) box(u, e * 7, 6, 4, 0, z); box(u, 0, 7, 22, z - 6, 6); }
    for (const [v, d] of [[-8, -1], [-4, -1], [4, 1], [8, 1]]) for (let i = 0; i < 22; i++) { const [p, q] = [-d * 1500, d * 1500]; highways.push({ from: axis ? [at + v, p, z + 3] : [p, at + v, z + 3], to: axis ? [at + v, q, z + 3] : [q, at + v, z + 3], speed: 26, phase: (i + rnd(0, 0.5)) / 22, tint: [0.06, 0.06, 0.065] }); }
  });
  viaduct(71.6, 0, -201, 58);
  viaduct(72.4, 1, -201, 96);
  viaduct(73.2, 0, 201, 74);
  viaduct(73.8, 1, 201, 44);
  const DECK = [];
  for (const [x, y] of [[-50, -136], [50, -136], [-136, -50], [-136, 50], [136, 50], [136, -50], [50, 136], [-50, 136]]) {
    wrong.add(74.4, 0.8, (b) => { b.color = [0.44, 0.43, 0.40]; const l = Math.abs(x) > Math.abs(y); b.box([x * 1.06, y * 1.06, SIDE + 1], l ? [48, 82, 3] : [82, 48, 3]); b.color = [0.36, 0.35, 0.33]; b.box([x, y, SIDE - 10], [32, 32, 11]); }, { fall: 60 });
    DECK.push([x, y]);
  }
  const against = wrong.mesh(stuff({ key: "against", rough: 0.3, head, uniforms: { uUp }, glow: lit(110, 0.9) }));
  const up = traffic(shapes, highways, { shade: null, lit: [3.4, 3.1, 2.6] });
  const kite = new Builder();
  kite.color = [0.55, 0.54, 0.50];
  kite.tube([[-5, 0, 0.4], [-2, 0, 0], [3, 0, 0], [4.4, 0, 0]], (t) => 0.25 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 8);
  for (const z of [-0.6, 1.3]) kite.box([1.6, 0, z], [1.8, 13, 0.14]);
  for (const y of [-5, -2.2, 2.2, 5]) for (const x of [1, 2.2]) kite.beam([x, y, -0.6], [x, y, 1.3], 0.1, 0.1);
  kite.box([-4.6, 0, 0.4], [1.1, 4.2, 0.12]);
  kite.box([-4.7, 0, 0.4], [1.2, 0.12, 1.7]);
  const fliers = traffic(kite.geometry(), [
    ...[[-1400, -700, 330, 500, -260, 260], [1500, -160, 300, -1300, -420, 250], [-1200, 260, 380, 1500, 60, 340], [300, -1500, 270, -500, 1200, 330], [900, 1200, 300, 260, -1400, 240], [-1700, -230, 235, 300, -240, 215]].map(([a, b, c, d, e, g], i) => ({ from: [a, b, c], to: [d, e, g], speed: 38, phase: i / 6 + 0.1, size: 1.25 })),
    ...DECK.slice(0, 5).map(([x, y], i) => ({ from: [x * 1.06 + (i % 2 ? 16 : -14), y * 1.06 + (i % 2 ? -6 : 12), SIDE + 5], turn: i * 1.3 })),
  ], { shade: null, glow: "outgoingLight += diffuseColor.rgb * 0.5 * uNight;" });

  // --- searchlights -----------------------------------------------------------------------------------------------------

  const cone = new Builder();
  cone.lathe([[2.5, 0], [44, 1500]], [0, 0, 0], 20);
  const rays = new T.Group();
  const uBeam = { value: 1 };
  for (const [x, y, a, b] of [[-104, -104, 0.30, 2.6], [104, -104, 0.36, 0.7], [104, 104, 0.32, -0.6], [-104, 104, 0.34, 3.9], [0, 0, 0.0, 0]]) {
    const m = new T.Mesh(cone.geometry(), shader({
      uniforms: { uBeam }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: "varying vec3 vWorld, vN; varying float vUp; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vUp = position.z / 1500.0; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "varying vec3 vWorld, vN; varying float vUp; uniform float uBeam; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vWorld - cameraPosition))), 2.2); gl_FragColor = vec4(vec3(1.0, 0.97, 0.90) * e * uBeam * 0.16 * pow(1.0 - vUp, 1.6), 1.0); }",
    }));
    m.position.set(x, y, a ? 92 : H);
    m.rotation.set(a * Math.sin(b), a * Math.cos(b), 0);
    m.userData.home = [a, b];
    m.frustumCulled = false;
    rays.add(m);
  }

  const land = ground({
    key: "metropolis", land: ["fields"], size: 16000,
    hole: `abs(w.x) < 12.0 && w.y > ${Y0.toFixed(1)} && w.y < ${Y1.toFixed(1)}`,
    color: /* glsl */ `vec2 g = abs(fract(w / ${BLOCK.toFixed(1)}) - 0.5) * ${BLOCK.toFixed(1)}; float s = max(ss(55.0, 56.0, g.x), ss(55.0, 56.0, g.y)); vec2 a = abs(fract(w / ${MILE2.toFixed(1)} + 0.5) - 0.5) * ${MILE2.toFixed(1)}; float ave = max(ss(33.0, 32.0, a.x), ss(33.0, 32.0, a.y));
      float yard = 0.5 + 0.5 * vnoise(w * 0.3); c = mix(vec3(0.09, 0.11, 0.06) * yard, vec3(0.22, 0.215, 0.205), max(s, ave)); c = mix(c, vec3(0.17, 0.168, 0.165), max(ss(21.0, 20.0, a.x), ss(21.0, 20.0, a.y)));
      c = mix(c, vec3(0.13, 0.135, 0.10) * (0.6 + 0.8 * fbm(w * 0.004)), ss(${(N * BLOCK - 60).toFixed(1)}, ${(N * BLOCK + 200).toFixed(1)}, length(w)));`,
  });
  const street_ = new Builder();
  for (let i = -26; i <= 26; i++) for (const k of [-3, -2, -1, 0, 1, 2, 3]) for (const e of [-1, 1]) { const [u, v] = [i * 67 + 20, k * MILE2 + e * 23]; if (Math.abs(u) > 170 || k) { street_.lathe([[0, -0.5], [0.5, 0], [0, 0.5]], [v, u, 6.5], 5); street_.lathe([[0, -0.5], [0.5, 0], [0, 0.5]], [u, v, 6.5], 5); } }
  const bulbs = street_.mesh(beacon([1, 0.95, 0.85], { night: 5, day: 1 }), { cast: false });
  const second = new T.Group().add(great, holes, homes, far, pressed, road, hedge, walkers, motors, against, up, fliers, rays, land, bulbs);
  scene.add(first, second);
  void [flock, person, BARE, air];

  // --- the flight --------------------------------------------------------------------------------------------------------------

  const shots = [
    [
      [0, -300, -400, 62, 0, 0, 150, 50],
      [10, -390, -300, 92, 0, 0, 140, 50],
      [18, -430, -170, 140, 0, 0, 130, 48],
      [25, -330, -330, 210, 0, 0, 130, 50],
      [30, -270, -390, 120, 0, 0, 140, 50],
    ],
    [
      [30, -560, -980, 40, -20, 0, 190, 46],
      [37, -470, -620, 90, 0, 0, 170, 52],
      [45, -330, -380, 300, 0, 0, 190, 56],
      [51, -520, -420, 520, 100, 500, 60, 56],
      [58, -330, -900, 640, 40, 900, 0, 54],
    ],
    [
      [58, 9, 470, 30, -6, 230, 40, 56],
      [63, 24.9, 442, 8.7, 6, 330, 8, 60],
      [67, 24.9, 420, 8.3, -4, 250, 40, 62],
      [71, 6, 400, 14, 0, 160, 70, 62],
    ],
    [
      [71, -640, -760, 230, 0, 0, 140, 52],
      [77, -430, -560, 190, 0, -20, 130, 56],
      [84, -300, -470, 250, 10, -20, 150, 56],
    ],
    [
      [84, -760, -1080, 430, 0, 60, 110, 50],
      [91, -880, -1300, 560, 0, 60, 100, 50],
      [97, -940, -1500, 520, 0, 100, 120, 48],
      [109, -1120, -1980, 330, 0, 0, 190, 40],
    ],
  ];
  const weight = [[0, [1, 0, 0, 0]], [10.6, [1, 0, 0, 0]], [13.4, [0, 1, 0, 0]], [17.8, [0, 1, 0, 0]], [20.4, [0, 0, 1, 0]], [23.2, [0, 0, 1, 0]], [25.8, [0, 0, 0, 1]], [30, [0, 0, 0, 1]]];
  const mist = new T.Vector4();

  return flight({
    f, scene, sky, shots,
    fill: { height: H },
    near: (t) => (t > 58 && t < 71 ? 0.4 : 2),
    orbit: { target: [0, 0, 150], radius: [120, 3600], start: [1150, -2.1, 0.2], low: 4, fov: 48 },
    hours: [[0, 17.25], [29.9, 17.75], [30.1, 18.25], [58, 18.4], [84, 18.45], [109, 19.1]],
    declination: 0,
    haze: [[0, 1500], [29.9, 1500], [30.1, 2300], [45, 2800], [58, 3600], [84, 3300], [109, 3600]],
    exposure: [[0, 1.0], [29.9, 1.1], [30.1, 1.9], [109, 2.5]],
    bloom: 0.55,
    light: { tint: 1.1, fill: [[0, 0.5], [29.9, 0.45], [30.1, 0.8], [109, 0.9]], moon: 1.6 },
    each({ t, w, free }) {
      const one = !free && t < 30;
      first.visible = one;
      second.visible = !one;
      let i = 0;
      while (i < weight.length - 2 && t > weight[i + 1][0]) i++;
      const [[a, p], [b, q]] = [weight[i], weight[i + 1]];
      const k = smooth(a, b, t);
      uStage.value.set(...p.map((v, j) => v + (q[j] - v) * k));
      uUp.value = one ? 0.55 : ramp([[30, 0.9], [84, 1.0], [109, 1.25]], t);
      mist.set(-20, one ? 46 : 70, one ? 0.0016 : 0.0009, 5000);
      air.uMist.value.copy(mist);
      const wrongly = !free && t > 71.4 && t < 84;
      wrong.now.value = wrongly ? t : -1;
      against.visible = wrongly;
      up.visible = fliers.visible = wrongly && t > 75;
      crowd.now.value = free ? -1 : ramp([[84.6, -0.5], [90.6, 6], [92.6, 6], [97.5, -0.5]], t);
      pressed.visible = !free && t > 84 && t < 98;
      uBeam.value = free ? 0.8 : ramp([[30, 0.35], [45, 0.3], [58, 0], [92, 0], [101, 1]], t);
      rays.visible = uBeam.value > 0.01;
      rays.children.forEach((m, n) => { const [tilt, turn] = m.userData.home; const s = turn + 0.35 * Math.sin(w * 0.11 + n * 1.7); m.rotation.set(tilt * Math.sin(s), tilt * Math.cos(s), 0); });
      sky.focus.set(0, one ? 0 : t > 58 && t < 71 && !free ? 330 : 0, one ? 80 : 60);
      sky.reach = one ? 260 : t > 58 && t < 71 && !free ? 240 : 900;
      return { charcoal: 1, shadows: (one && t > 10 && t < 27) || (!free && t > 71 && t < 98) };
    },
  });
}
