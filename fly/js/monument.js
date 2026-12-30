// The Continuous Monument: one gridded building in several places and at three sizes.
//
// The wall on the cliff is the catalog's model, counted off in squares from the collage of
// 1969. The other places follow what is said of the other collages; none is measured.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { city } from "./city.js";
import { DRESS, T, beacon, boat, car, flight, flock, ground, group, hills, houses, noise, person, puffs, shade, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { AVENUES, BASE, GRID, buildings, midtown, midtown1960 } from "./newyork.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "On the rocky coast", text: "Superstudio was a group of young architects in Florence. In 1969 they began a series of collages. Each took a photograph of a place and put the same building in it." },
  { t: 13, title: "No doors, no windows", text: "The building is white or pale blue and covered by a square black grid. It has no windows, doors or joints. Here it runs along a clifftop and sends legs down into the sea." },
  { t: 24, title: "A white line in the desert", text: "The text that went with the pictures begins with dolmens, menhirs and pyramids and ends with “a white line in the desert”. In the Sahara it is a low slab that runs to the horizon." },
  { t: 36, title: "Across a river", text: "In the picture of a river it is a wall along the far bank, with blocks that step out into the water. We have taken the blocks across." },
  { t: 45, title: "New York", text: "In New York it takes the outline of the blocks of Midtown and pulls it sideways across Manhattan." },
  { t: 57, title: "In memory", text: "In another collage, at the tip of the island, a few old skyscrapers stand in a gap, in memory of a time when cities had no single plan. We have put the gap in Midtown. The method was called demonstratio per absurdum: accept the premise, follow it carefully, and let the result speak." },
  { t: 69, title: "How big is a square?", text: "“The squares didn’t have concrete dimensions,” Gian Piero Frassinelli recalled. “3 cm and you had furniture; 3 mm and you had jewels; 30 m and you had a city.”" },
  { t: 84, title: "Nobody about", text: "The images were made as a warning, and students pin them up because they would like to go there. The sea is flat, the light is even, and there is nobody about." },
  { t: 95, title: "Only the grid", text: "In the work that followed, Superstudio took the building away and left the grid lying on the ground, with people camping on it." },
];

const GRID_GLSL = /* glsl */ `{ vec2 g = vAux.xy, fw = max(fwidth(g), vec2(1e-4)) * 0.8, f = abs(fract(g + 0.5) - 0.5);
  vec2 ink = mix(clamp((0.021 - f) / fw + 0.5, 0.0, 1.0), vec2(0.042), smoothstep(vec2(0.2), vec2(0.6), fw)); c = mix(c, vec3(0.022, 0.024, 0.028), 1.0 - (1.0 - ink.x) * (1.0 - ink.y)); }`;
const WHITE = [0.70, 0.745, 0.765];

/** A box ruled in squares of side u, `n` squares each way, from a corner. Long ones go down in lengths. */
export function ruled(b, u, [x, y, z], [nx, ny, nz], turn = 0, place = null) {
  b.color = WHITE;
  const LONG = 40;
  for (let i = 0; i < nx; i += LONG) for (let j = 0; j < ny; j += LONG) {
    const [p, q] = [Math.min(LONG, nx - i), Math.min(LONG, ny - j)];
    const at = [x + (i + p / 2) * u, y + (j + q / 2) * u];
    const n = b.a.length;
    b.box([...(place ? place(...at) : at), z], [p * u, q * u, nz * u], turn);
    for (let k = n; k < b.a.length; k += 4) { b.a[k] /= u; b.a[k + 1] /= u; b.a[k + 2] = 0; }
  }
}
export const marble = (o = {}) => stuff({ key: "monument", rough: 0.025, grain: 0.03, gloss: 0.16, ...o, color: `${o.color ?? ""} ${GRID_GLSL}` });

/** Something in nx by ny patches, shaded as one curved sheet. */
function sheet(nx, ny, at, material) {
  const g = new T.PlaneGeometry(1, 1, nx, ny);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, p.getY(i) + 0.5));
  g.computeVertexNormals();
  const m = new T.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

export async function make({ facts, load, stage }) {
  const f = facts["continuous-monument"];
  const u = f.size.square;
  const plan = await load("midtown.json");
  stage.camera.far = 60000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.24, 0.23, 0.19], shadow: 600, map: 3072 });
  const rnd = dice(1969);
  const water = new Water({ size: 60000, height: 0, deep: [0.018, 0.040, 0.046], swell: 1 });
  scene.add(water.mesh);
  const place = (...items) => { const g = group(...items); scene.add(g); return g; };

  // --- a cliff, and the wall along the top of it ---------------------------------------------------------------------

  const wall = new Builder();
  ruled(wall, u, [-5 * u, -1000 * u, 14 * u], [5, 2600, 11]);
  const LEGS = Array.from({ length: 65 }, (_, i) => (12 + (i - 25) * 40) * u);
  for (const y of LEGS) { ruled(wall, u, [0, y, 20 * u], [15, 5, 5]); ruled(wall, u, [15 * u, y, -2 * u], [5, 5, 27]); }
  const rough = noise(7);
  const edge = (y) => (4.5 + 3 * Math.sin(y / (17 * u)) + 2.6 * rough(y * 0.0062, 1.5) + 0.9 * rough(y * 0.03, 8)) * u;
  // strata: [height, how far out], in squares, from the drawing
  const STEP = [[-1, 2.7], [0.4, 2.3], [2.7, 1.7], [3, 1.62], [6.3, 1.5], [6.9, 0.98], [7.6, 0.92], [10.4, 0.8], [11, 0.24], [13.2, 0.12], [14.6, 0], [15, -0.5]];
  const out = (h) => { let i = 0; while (i < STEP.length - 2 && h > STEP[i + 1][0]) i++; const [[a, p], [b, q]] = [STEP[i], STEP[i + 1]]; return p + ((q - p) * (h - a)) / (b - a); };
  const ys = [];
  for (let y = -8000; y < 12800; y += Math.max(7, Math.abs(y - 500) * 0.014)) ys.push(y);
  const hs = [-1, -0.2, 0.6, 1.4, 2.1, 2.7, 3, 3.9, 4.8, 5.6, 6.3, 6.9, 7.6, 8.5, 9.5, 10.4, 11, 12, 13.2, 14.1, 14.7, 15, 14.8];
  const face = ys.map((y) => { const e = edge(y); return hs.map((h, j) => { if (j > 19) return [e - (j - 19) * 1.4 * u, y, (15 - (j - 20) * 0.6) * u - 0.1]; const n = rough(y * 0.045, h * 0.9 + 3); const cut = 1 - 2 * Math.abs(rough(y * 0.02 + h * 0.03, 20)); return [e + (out(h) + 0.42 * n - (h < 14 ? 0.5 * Math.max(cut, 0) ** 3 : 0)) * u, y + 3 * n, h * u]; }); });
  const cliff = new Builder();
  for (let i = 0; i + 1 < ys.length; i++) for (let j = 0; j + 1 < hs.length; j++) {
    const band = Math.floor(hs[j] / 1.2);
    cliff.color = shade(j > hs.length - 5 ? [0.27, 0.24, 0.13] : [[0.36, 0.29, 0.21], [0.42, 0.35, 0.26], [0.31, 0.25, 0.19], [0.45, 0.36, 0.25]][((band % 4) + 4) % 4], hs[j] < 0.6 ? 0.5 : 0.88 + 0.2 * rnd());
    cliff.quad(face[i][j], face[i + 1][j], face[i + 1][j + 1], face[i][j + 1]);
  }
  const boulders = [];
  for (let i = 0; i < 420; i++) { const y = rnd(-900, 2600); const d = rnd() ** 2; boulders.push([edge(y) + (2.4 + 4.5 * d) * u, y, rnd(-1.5, 0.5), rnd(0, TAU), rnd(3, 11) * (1 - 0.6 * d), rnd(2, 7) * (1 - 0.5 * d)]); }
  const stone = new Builder();
  stone.color = [0.26, 0.215, 0.17];
  stone.lathe([[0.9, -0.3], [1, 0.1], [0.7, 0.7], [0.3, 0.95], [0, 1]].map(([r, z]) => [r, z]), [0, 0, 0], 6);
  const high = noise(3);
  const top = (x, y) => 15 * u + smooth(-60, -1400, x) * (34 * (high(x * 0.0011, y * 0.0011) + 0.45) + 60 * smooth(-1500, -7000, x) * (0.6 + high(x * 0.0003, y * 0.0003)));
  const heath = ground({ key: "heath", land: ["meadow"], size: 1, color: "c = meadow(w, px, d); float n3 = fbm(w * 0.017 + 4.0); c = mix(c, vec3(0.30, 0.24, 0.13), ss(0.42, 0.62, n3) * 0.8); c = mix(c, vec3(0.085, 0.09, 0.045), ss(0.56, 0.66, fbm(w * 0.05 + 9.0)) * 0.75);" }).material;
  const back = sheet(90, 260, (s, k) => { const y = -9000 + 23000 * k; const e = edge(y) - 0.2 * u; const x = e - 9000 * (1 - s) ** 2.4; return [x, y, top(x, y)]; }, heath);
  const scrub = [];
  for (let i = 0; i < 1500; i++) { const [x, y] = [-45 - 1500 * rnd() ** 2, rnd(-1600, 3600)]; scrub.push([x, y, rnd(2, 6), top(x, y) - 0.4]); }
  // white water along the foot of the rocks and round each leg
  const sg = { p: [], u: [], i: [] };
  const wash = (a, b, c, d, long) => { const n = sg.p.length / 3; sg.p.push(...a, ...b, ...c, ...d); sg.u.push(long, 0, long + 1, 0, long + 1, 1, long, 1); sg.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let i = 0; i + 1 < ys.length; i++) { const [y0, y1] = [ys[i], ys[i + 1]]; if (y0 < -3000 || y1 > 7000) continue; const [x0, x1] = [face[i][1][0] - 5, face[i + 1][1][0] - 5]; const n = sg.p.length / 3; sg.p.push(x0, y0, 0.5, x1, y1, 0.5, x1 + 46, y1, 0.5, x0 + 46, y0, 0.5); sg.u.push(y0 / 20, 0, y1 / 20, 0, y1 / 20, 1, y0 / 20, 1); sg.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  for (const y of LEGS) { const [x0, x1, y0, y1, w] = [15 * u, 20 * u, y, y + 5 * u, 15]; const k = y / 10; const R = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; const S = [[x0 - w, y0 - w], [x1 + w, y0 - w], [x1 + w, y1 + w], [x0 - w, y1 + w]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; wash([...R[i], 0.5], [...R[j], 0.5], [...S[j], 0.5], [...S[i], 0.5], k + i * 2); } }
  const foamGeometry = new T.BufferGeometry();
  foamGeometry.setAttribute("position", new T.Float32BufferAttribute(sg.p, 3)); foamGeometry.setAttribute("uv", new T.Float32BufferAttribute(sg.u, 2)); foamGeometry.setIndex(sg.i);
  const foam = new T.Mesh(foamGeometry, shader({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ vUv = uv; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vWorld; void main(){ float swash = 0.5 + 0.5 * sin(uClock * 0.7 + vnoise(vWorld.xy * 0.012) * 9.0); float n = fbm(vWorld.xy * 0.11 + vec2(-uClock * 0.10, uClock * 0.05)); float edge_ = 0.35 + 0.5 * swash; float a = ss(edge_, edge_ * 0.25, vUv.y + (0.5 - n) * 0.9) * 0.9 + 0.35 * ss(0.56, 0.62, n) * ss(1.0, 0.3, vUv.y); gl_FragColor = vec4(hazed(uCloudLit * 0.62 + uHorizon * 0.3, cameraPosition, vWorld), clamp(a, 0.0, 0.92)); }",
  }));
  foam.renderOrder = 2;
  const gull = new Builder();
  gull.color = [0.75, 0.75, 0.73];
  gull.lathe([[0, -0.4], [0.1, -0.1], [0.09, 0.2], [0, 0.42]], [0, 0, 0], 5);
  for (const s of [-1, 1]) { const q = [[0.16, 0, 0], [0.24, s * 0.55, 0.16], [0.02, s * 1.25, 0.04], [-0.1, 0, 0]]; gull.color = [0.55, 0.57, 0.58]; gull.quad(...q); gull.quad(...[...q].reverse()); }
  const gulls = traffic(gull.geometry(), Array.from({ length: 46 }, () => { const [x, y, z] = [rnd(40, 260), rnd(-300, 1500), rnd(60, 190)]; const a = rnd(0, TAU); return { from: [x, y, z], to: [x + 170 * Math.cos(a), y + 170 * Math.sin(a), z + rnd(-14, 14)], speed: rnd(8, 14), phase: rnd(), size: rnd(1, 1.5) }; }), { bob: 0.7 });
  const coast = place(wall.mesh(marble()), cliff.mesh(stuff({ key: "cliff", rough: 0.45, grain: 0.12, color: "c *= 0.86 + 0.26 * vnoise(vec2(vLocal.y * 0.05, vLocal.z * 1.1)); c = mix(c, vec3(0.05, 0.05, 0.04), ss(7.0, 1.0, vLocal.z + 5.0 * blot) * 0.75);" })), flock(stone.geometry(), stuff({ key: "stone", rough: 0.5 }), boulders), back, trees(scrub, { kind: "far", seed: 4, tones: [[0.075, 0.09, 0.035], [0.12, 0.12, 0.05], [0.16, 0.14, 0.07]] }), foam, gulls);

  // --- the desert, and a river in it -------------------------------------------------------------------------------------------

  const RIVER = [2400, 3080];
  const [bank0, bank1] = [(y) => RIVER[0] - 40 + 60 * Math.sin(y * 0.0016) * smooth(150, 900, Math.abs(y)), (y) => RIVER[1] + 40 + 80 * Math.sin(y * 0.0013 + 1) * smooth(150, 900, Math.abs(y))];
  const inland = (x, y) => Math.max(bank0(y) - x, x - bank1(y));
  const wave = (x, y) => { const [p, q] = [x * 0.94 + y * 0.34, -x * 0.34 + y * 0.94]; const s = 0.5 + 0.5 * Math.sin(p * 0.0105 + 1.4 * Math.sin(q * 0.0042) + 0.6 * Math.sin(q * 0.011 + 2)); const t = 0.5 + 0.5 * Math.sin(p * 0.031 + 1.1 * Math.sin(q * 0.013) + 1); return 34 * s ** 1.7 + 6 * t * s + 9 * Math.sin(x * 0.0021 + 1) * Math.cos(y * 0.0026); };
  const dune = (x, y) => { const d = inland(x, y); return -5 + 12 * smooth(-14, 60, d) + smooth(120, 900, d) * wave(x, y) * (0.28 + 0.72 * smooth(60, 520, Math.abs(y))); };
  const grow = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  const sand = ground({ key: "sahara", land: ["sand"], size: 1, head: "varying vec2 vUv2;", color: `c = sand(w, px, d) * vec3(1.04, 0.93, 0.80); float rip = sin(w.x * 1.7 + w.y * 0.5 + 5.0 * vnoise(w * 0.12)); c *= 0.97 + 0.05 * rip * ss(0.4, 0.05, px);
    { float away = max(${RIVER[0] - 40}.0 + 60.0 * sin(w.y * 0.0016) * ss(150.0, 900.0, abs(w.y)) - w.x, w.x - ${RIVER[1] + 40}.0 - 80.0 * sin(w.y * 0.0013 + 1.0) * ss(150.0, 900.0, abs(w.y))); vec2 plot = w / vec2(34.0, 21.0); vec3 crop = mix(vec3(0.10, 0.125, 0.045), vec3(0.19, 0.18, 0.085), hash1(floor(plot))) * (0.8 + 0.4 * vnoise(w * 0.4)); vec2 fr = abs(fract(plot) - 0.5); crop = mix(crop, vec3(0.24, 0.19, 0.12), step(0.47, max(fr.x, fr.y))); c = mix(c, crop, ss(210.0, 180.0, away + 40.0 * fbm(w * 0.02)) * ss(14.0, 24.0, away)); c = mix(vec3(0.17, 0.13, 0.085), c, ss(4.0, 22.0, away)); }` }).material;
  sand.onBeforeCompile = ((was) => (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace("varying vec2 vUv2;", ""); })(sand.onBeforeCompile);
  const far = sheet(260, 200, (s, t) => { const x = -1800 + (s < 0.62 ? 5900 * (s / 0.62) : 5900 + 12000 * ((s - 0.62) / 0.38) ** 2); const y = grow(t * 2 - 1, 2.2) * 12000; return [x, y, dune(x, y)]; }, sand);
  const west = sheet(80, 160, (s, t) => { const x = -1800 - 13000 * (1 - s) ** 2; const y = grow(t * 2 - 1, 2.2) * 12000; return [x, y, dune(x, y)]; }, sand);
  const slab = new Builder();
  ruled(slab, u, [-14000 - (14000 % (40 * u)) + (RIVER[0] - 40) % (40 * u), -5 * u, -2 * u], [Math.round((RIVER[0] - 40 + 14000 + (14000 % (40 * u)) - ((RIVER[0] - 40) % (40 * u))) / u), 10, 6]);
  ruled(slab, u, [RIVER[1] + 40, -5 * u, -2 * u], [1700, 10, 6]);
  for (let i = 0; i < 6; i++) ruled(slab, u, [RIVER[0] + i * 120, -5 * u, -2 * u], [10, 10, 6]);
  const palm = new Builder();
  palm.color = [0.20, 0.15, 0.10]; palm.tube([[0, 0, 0], [0.03, 0, 0.4], [0.02, 0, 0.86]], 0.018, 5);
  palm.color = [1, 1, 1];
  for (let i = 0; i < 11; i++) { const a = (TAU * i) / 11 + (i % 2) * 0.2; const lift = i % 2 ? 0.16 : 0.05; const p = (r, z, s) => [0.02 + r * Math.cos(a) - s * Math.sin(a), r * Math.sin(a) + s * Math.cos(a), 0.86 + z]; const pts = [[0, 0, 0.012], [0.16, lift, 0.045], [0.31, lift * 0.8 - 0.03, 0.04], [0.42, lift * 0.3 - 0.16, 0.006]]; for (let k = 0; k < 3; k++) { const [[r0, z0, s0], [r1, z1, s1]] = [pts[k], pts[k + 1]]; const q = [p(r0, z0, -s0), p(r1, z1, -s1), p(r1, z1, s1), p(r0, z0, s0)]; palm.quad(...q); palm.quad(...[...q].reverse()); } }
  const grove = [];
  for (let i = 0; i < 520; i++) { const y = rnd(-2200, 2200); const s = rnd() < 0.5; const d = 16 + 150 * rnd() ** 1.6; const x = s ? bank0(y) - d : bank1(y) + d; if (Math.abs(y) > 58) grove.push([x, y, dune(x, y) - 0.2, rnd(0, TAU), rnd(8, 15)]); }
  const mud = new Builder();
  for (let i = 0; i < 46; i++) { const [y, d] = [rnd(-820, -330), rnd(210, 330)]; const x = bank0(y) - d; mud.color = shade([0.40, 0.30, 0.20], rnd(0.85, 1.15)); mud.box([x, y, dune(x, y) - 2], [rnd(7, 13), rnd(6, 11), rnd(5, 8.5)], rnd(-0.2, 0.2)); }
  const camel = new Builder();
  camel.color = [0.42, 0.30, 0.18];
  camel.tube([[-0.95, 0, 1.55], [-0.5, 0, 1.62], [0.3, 0, 1.62], [0.85, 0, 1.6]], (k) => 0.16 + 0.32 * Math.sin(Math.PI * (0.12 + 0.76 * k)), 9);
  camel.lathe([[0.42, 0], [0.3, 0.3], [0, 0.46]], [-0.15, 0, 1.9], 8);
  camel.tube([[0.8, 0, 1.6], [1.25, 0, 1.45], [1.55, 0, 1.75], [1.62, 0, 2.2]], (k) => 0.19 - 0.1 * k, 7); camel.tube([[1.56, 0, 2.24], [2.02, 0, 2.14]], (k) => 0.13 - 0.05 * k, 6);
  for (const x of [-0.72, 0.68]) for (const y of [-0.2, 0.2]) camel.tube([[x, y, 1.45], [x + 0.05, y, 0.75], [x, y, 0]], (k) => 0.12 - 0.06 * k, 5);
  camel.color = [0.45, 0.10, 0.06]; camel.box([-0.15, 0, 1.75], [0.9, 1.15, 0.5]); camel.color = [0.50, 0.38, 0.20]; for (const s of [-1, 1]) camel.box([-0.15, s * 0.62, 1.1], [0.8, 0.35, 0.8]);
  const TRACK = [[-760, -300], [-380, -166]];
  const at = (k, o_ = 0) => { const x = TRACK[0][0] + (TRACK[1][0] - TRACK[0][0]) * k + o_; const y = TRACK[0][1] + (TRACK[1][1] - TRACK[0][1]) * k - o_ * 2; return [x, y, dune(x, y)]; };
  const line = new T.InstancedMesh(camel.geometry(), stuff({ key: "camel", rough: 0.2 }), 15);
  const lead = new T.InstancedMesh(person("robe"), stuff({ key: "robe", rough: 0.1 }), 7);
  for (let i = 0; i < 7; i++) lead.setColorAt(i, new T.Color().setRGB(...[[0.10, 0.16, 0.34], [0.55, 0.52, 0.45], [0.08, 0.08, 0.10]][i % 3]));
  for (const m of [line, lead]) { m.castShadow = true; m.frustumCulled = false; }
  const o = new T.Object3D();
  const walk = (t) => {
    const turn = Math.atan2(TRACK[1][1] - TRACK[0][1], TRACK[1][0] - TRACK[0][0]);
    const set = (m, i, k, off, size) => { const p = at(k, off); o.position.set(p[0], p[1], p[2] + 0.06 * Math.abs(Math.sin(t * 3 + i))); o.rotation.set(0, 0, turn); o.scale.setScalar(size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    for (let i = 0; i < 15; i++) set(line, i, 0.72 - i * 0.026 + (t - 24) * 0.0034, 0, 1.15);
    for (let i = 0; i < 7; i++) set(lead, i, 0.735 - i * 0.055 + (t - 24) * 0.0034, i % 2 ? 1.2 : 0, 1);
    line.instanceMatrix.needsUpdate = lead.instanceMatrix.needsUpdate = true;
  };
  const dhows = traffic(boat({ long: 14, cloth: [0.74, 0.70, 0.60] }), [[2560, -520, 2600, -160], [2850, -700, 2800, -140], [2700, 900, 2640, 160], [2920, 260, 2900, 900], [2500, 420, 2520, 1200]].map(([x0, y0, x1, y1], i) => ({ from: [x0, y0, 0.1], to: [x1, y1, 0.1], speed: 2, phase: 0.15 + i * 0.2, back: true, size: 1.2 })), { shade: null });
  const desert = place(far, west, slab.mesh(marble()), flock(palm.geometry(), stuff({ key: "palm", rough: 0.3 }), grove, () => shade([0.13, 0.18, 0.06], rnd(0.7, 1.2))), mud.mesh(stuff({ key: "mud", rough: 0.25, window: [4, 9, 0.8, 1.1, -1.6], lit: 0.2 })), line, lead, dhows);

  // --- New York -----------------------------------------------------------------------------------------------------------------------

  const york = new T.Group();
  scene.add(york);
  const ab = (x, y) => [x * 0.8746 - y * 0.4848, x * 0.4848 + y * 0.8746];
  const s = 7.75; // eight squares to a block
  const [G0, G1] = [60, 60 + 122 * s]; // the gap, along the streets
  const BARS = Array.from({ length: 17 }, (_, i) => ({ b: 26 + 80 * (i - 11) + 9, n: [13, 17, 15, 24, 19, 28, 22, 31, 26, 20, 29, 23, 17, 25, 14, 18, 12][i], gap: i >= 2 && i <= 12 }));
  const [B0, B1, C0, C1] = [BARS[0].b - 9, BARS[16].b + 71, BARS[2].b - 9, BARS[12].b + 71];
  const uReach = { value: 0 };
  const uLawn = { value: 0 };
  const covered = (a, b, k) => `${b} > ${B0.toFixed(1)} && ${b} < ${B1.toFixed(1)} && (${a} < ${G0.toFixed(1)} && ${a} > ${G0.toFixed(1)} - ${k} || ${a} > ${G1.toFixed(1)} && ${a} < ${G1.toFixed(1)} + ${k} || (${b} < ${C0.toFixed(1)} || ${b} > ${C1.toFixed(1)}) && ${a} > ${G0.toFixed(1)} && ${a} < ${G1.toFixed(1)} && ${k} > 1.0)`;
  const under = `{ vec2 ab_ = vec2(vWorld.x * 0.8746 - vWorld.y * 0.4848, vWorld.x * 0.4848 + vWorld.y * 0.8746); if (vWorld.z > 3.0 && (${covered("ab_.x", "ab_.y", "uReach")})) discard; }`;
  const { skin } = midtown1960(york, plan, dice(1960), { uniforms: { uReach, uLawn }, head: "uniform float uReach, uLawn;", wall: under, plain: under,
    earth: `{ float lot = step(${G0.toFixed(1)}, g_.x) * step(g_.x, ${G1.toFixed(1)}) * step(${C0.toFixed(1)}, g_.y) * step(g_.y, ${C1.toFixed(1)}) * uLawn; float cs = g_.y > -60.0 ? g_.y - 26.0 - 79.8 * max(floor((g_.y - 26.0) / 79.8 + 0.5), 0.0) : g_.y > -560.0 ? g_.y + 64.0 - 78.6 * floor((g_.y + 64.0) / 78.6 + 0.5) : g_.y + 535.0 - 81.5 * floor((g_.y + 535.0) / 81.5 + 0.5); cs = abs(cs) - (abs(g_.y - 26.0) < 30.0 || abs(g_.y + 616.5) < 20.0 ? 9.0 : 4.6); float ca = 1e3; ${AVENUES.map((a) => `ca = min(ca, abs(g_.x - ${a.toFixed(1)}));`).join(" ")} lot *= ss(3.6, 4.0, min(cs, ca - 9.4)); vec3 turf = mix(vec3(0.085, 0.12, 0.04), vec3(0.15, 0.18, 0.07), fbm(w * 0.03)) * (0.8 + 0.4 * vnoise(w * 0.9)); float path_ = abs(fract((g_.x + 24.0 * sin(g_.y * 0.03)) / 74.0) - 0.5) * 74.0; path_ = min(path_, abs(fract((g_.x - 0.6 * g_.y) / 137.0) - 0.5) * 100.0); turf = mix(vec3(0.40, 0.35, 0.27), turf, ss(1.6, 1.8 + px, path_)); c = mix(c, turf, lot); }` });
  const inGap = (x, y) => { const [a, b] = ab(x, y); return a > G0 && a < G1 && b > C0 && b < C1; };
  york.add(city(buildings(plan, (x, y, b) => inGap(x, y) && b.height < 128), skin, { base: BASE, tile: 700 }));
  const low = city(buildings(plan, (x, y, b) => !(inGap(x, y) && b.height < 128)), skin, { base: BASE, tile: 700 });
  york.add(low);
  const kept = buildings(plan, (x, y, b) => !(inGap(x, y) && b.height >= 128)).map((b) => b.rings[0].reduce(([p, q], c) => [p + c[0] / b.rings[0].length, q + c[1] / b.rings[0].length], [0, 0]));
  const elms = [];
  for (let i = 0; i < 2600; i++) {
    const [a, b] = [rnd(G0 + 8, G1 - 8), rnd(C0 + 8, C1 - 8)];
    const block = b > 26 ? Math.abs(((b - 26 + 39.9) % 79.8) - 39.9) : 40 - Math.abs((((b + 64) % 78.6) + 78.6) % 78.6 - 39.3);
    const [x, y] = midtown(a, b);
    if ((b > -60 && b < 60 && Math.abs(b - 26) < 16) || block < 11 || [338, 492, 804, 960].some((k) => Math.abs(a - k) < 17) || kept.some(([p, q]) => Math.hypot(p - x, q - y) < 44) || [[849, 64, 42], [225, -665, 80], [131, 621, 90]].some(([p, q, r]) => Math.hypot(p - a, q - b) < r)) continue;
    elms.push([x, y, rnd(8, 15), BASE]);
  }
  const by = ([x, y]) => { const [a, b] = ab(x, y); return Math.hypot(a - 470, b + 235) < 130; };
  const park = group(trees(elms.filter((e) => !by(e)), { seed: 40 }), trees(elms.filter(by), { seed: 41, fine: true }));
  york.add(park);
  const bars = new Builder();
  const ends = [new Builder(), new Builder()];
  for (const { b, n, gap } of BARS) {
    const put = (a0, na) => ruled(bars, s, [a0, b, 0], [na, 8, n], GRID, midtown);
    put(G0 - 1240 * s, 1240); put(G1, 1240);
    if (!gap) put(G0, 122);
    ends.forEach((e, i) => ruled(e, s, [(i ? G1 : G0) - 0.05 * s, b, 0], [0.1, 8, n], GRID, midtown));
  }
  const clipped = marble({ key: "bars", uniforms: { uReach }, head: "uniform float uReach;", color: `{ float a_ = vWorld.x * 0.8746 - vWorld.y * 0.4848; if (a_ < ${G0.toFixed(1)} - uReach || a_ > ${G1.toFixed(1)} + uReach) discard; }` });
  const caps = ends.map((e) => e.mesh(marble({ key: "caps" })));
  york.add(bars.mesh(clipped), ...caps);
  const CABS = [[0.62, 0.40, 0.04], [0.05, 0.05, 0.055], [0.10, 0.16, 0.24], [0.40, 0.09, 0.06], [0.50, 0.48, 0.43], [0.62, 0.40, 0.04]];
  const lanes = [];
  for (const [b, half] of [[26, 5], [-300, 2.2], [-221, 2.2], [-142, 2.2]]) for (const v of [-half, half]) for (let i = 0; i < 16; i++) { const [p, q] = [[...midtown(80, b + v), BASE], [...midtown(1000, b + v), BASE]]; lanes.push({ from: v < 0 ? q : p, to: v < 0 ? p : q, speed: 8, phase: (i + rnd() * 0.6) / 16, tint: CABS[Math.floor(rnd() * 6)] }); }
  for (const a of [338, 492, 804]) for (const v of [-5, 0, 5]) for (let i = 0; i < 14; i++) { const [p, q] = [[...midtown(a + v, -680), BASE], [...midtown(a + v, 170), BASE]]; lanes.push({ from: p, to: q, speed: 9, phase: (i + rnd() * 0.6) / 14, tint: CABS[Math.floor(rnd() * 6)] }); }
  const folk = strollers(700, (r) => { const p = r() < 0.5 ? [r(70, 1000), [26, -300, -221, -142][Math.floor(r() * 4)] + (r() < 0.5 ? -1 : 1) * r(6.4, 9)] : [[338, 492, 804][Math.floor(r() * 3)] + (r() < 0.5 ? -1 : 1) * r(10.5, 13.5), r(-680, 170)]; return [...midtown(...p), BASE]; }, { seed: 8, era: "hat", tones: [...DRESS.dark, ...DRESS.bright], stride: 16, still: 0.35 });
  york.add(traffic(car({ long: 5.2 }), lanes, { shade: BASE }), folk);

  // --- one shape, three sizes ---------------------------------------------------------------------------------------------------------------

  const portal = (k) => { const b = new Builder(); ruled(b, k, [-18 * k, -12 * k, 22 * k], [36, 24, 2]); for (const x of [-18, 15]) for (const y of [-12, 9]) ruled(b, k, [x * k, y * k, 0], [3, 3, 22]); return b.mesh(marble()); };
  // squares of 3 cm: a table. One metre here is one square
  const room = new Builder();
  room.color = [0.50, 0.47, 0.41]; room.box([0, 72, 0], [700, 2, 260]);
  room.color = [0.62, 0.60, 0.55]; room.box([0, 70.6, 0], [700, 1, 4]);
  const things = new Builder();
  const steel = [0.55, 0.56, 0.56];
  things.color = steel;
  const [sx, sy] = [6, -24];
  for (const e of [-1, 1]) { things.tube([[sx + e * 7, sy + 7, 0.4], [sx + e * 7, sy + 7, 15], [sx + e * 7, sy - 7, 15], [sx + e * 7, sy - 7, 0.4]], 0.42, 8); things.tube([[sx + e * 7, sy - 7, 14], [sx + e * 7, sy - 8.6, 28]], 0.42, 8); }
  things.color = [0.62, 0.13, 0.05]; things.box([sx, sy, 15], [15.4, 14.6, 1.1]); things.box([sx, sy - 8.4, 21], [15, 0.9, 7.6]);
  things.color = [0.70, 0.68, 0.62]; things.lathe([[0, 0.15], [1.0, 0.15], [1.35, 2.4], [1.25, 2.4], [0.95, 0.4], [0, 0.4]], [-7, -5, 24], 24); things.lathe([[0, 0], [2.4, 0.2], [2.4, 0.36], [0, 0.2]], [-7, -5, 24], 28);
  things.color = [0.10, 0.06, 0.03]; things.lathe([[1.2, 0], [0, 0.01]], [-7, -5, 26.0], 20);
  things.color = [0.08, 0.08, 0.085]; things.lathe([[3, 0], [3, 0.6], [0.5, 0.9]], [13, 7, 24], 28); things.tube([[13, 7, 24.6], [15.5, 7.6, 34], [6.5, 4.6, 40]], 0.24, 8); things.lathe([[3.1, -3], [1, 0], [0.5, 0.8], [0, 0.8]], [6, 4.4, 40], 24); things.lathe([[1, 0], [3.1, -3]], [6, 4.4, 40], 24, { flip: -1 });
  things.color = [0.72, 0.70, 0.64]; things.box([-1, 1, 24], [9.8, 7, 0.06], 0.24); things.box([1.5, -2.4, 24.07], [9.8, 7, 0.06], -0.12);
  things.color = [0.09, 0.09, 0.09]; things.tube([[1, -4, 24.35], [5.4, -2.4, 24.35]], 0.14, 6);
  for (const [i, c] of [[0.45, 0.09, 0.05], [0.09, 0.16, 0.26], [0.60, 0.50, 0.25]].entries()) { things.color = c; things.box([-13, 6, 24 + i * 1.1], [5.4 - i * 0.4, 7.6 - i * 0.6, 1.05], 0.1 + i * 0.22); }
  const boards = ground({ key: "boards", land: ["flags"], size: 500, color: "vec2 q3 = w / vec2(74.0, 3.6); q3.x += 0.37 * floor(q3.y); float t3 = hash1(floor(q3)); vec2 f3 = abs(fract(q3) - 0.5); c = mix(vec3(0.30, 0.19, 0.105), vec3(0.38, 0.255, 0.15), t3) * (0.86 + 0.28 * vnoise(vec2(w.x * 0.12, w.y * 1.6))); c *= 1.0 - 0.5 * step(0.482, f3.y);" });
  const table = place(portal(1), room.mesh(stuff({ key: "room", rough: 0.05, grain: 0.05 })), things.mesh(stuff({ key: "things", rough: 0.03, gloss: 0.05, side: T.DoubleSide })), boards);
  // squares of 3 mm: something for a dressing table
  const gold = new Builder();
  const hoop = (x, y, z, r, k, tilt, turn) => gold.tube(Array.from({ length: 40 }, (_, i) => { const a = (TAU * i) / 40; const [p, q] = [r * Math.cos(a), r * Math.sin(a)]; const [h, v] = [q * Math.cos(tilt), q * Math.sin(tilt)]; return [x + p * Math.cos(turn) - h * Math.sin(turn), y + p * Math.sin(turn) + h * Math.cos(turn), z + v]; }), k, 10, true);
  gold.color = [0.80, 0.52, 0.16];
  hoop(-12, -22, 3.3, 3.2, 0.34, 1.2, 0.5); hoop(-3.5, -25, 0.5, 3.1, 0.42, 0, 0);
  const gem = new Builder();
  gem.color = [0.05, 0.30, 0.22]; const stone_ = (x, y, z, r, turn) => gem.lathe([[0, -0.9 * r], [r, 0], [0.62 * r, 0.42 * r], [0, 0.42 * r]], [x, y, z], 8, { from: turn, to: turn + TAU });
  stone_(-11.2, -23.2, 7.2, 1.5, 0.3); gem.color = [0.45, 0.03, 0.06]; stone_(-3.5, -28.1, 1.6, 1.15, 0.1);
  const bead = new Builder(); bead.color = [0.74, 0.70, 0.64]; bead.lathe(Array.from({ length: 11 }, (_, i) => { const a = (Math.PI * i) / 10 - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; }), [0, 0, 0], 18);
  const loop = new T.CatmullRomCurve3([[-6, -16], [4, -20], [14, -17.5], [24, -20], [30, -12], [26, -2], [22, 5], [12, 4], [2, 6], [-8, 3], [-11.5, -5], [-10.5, -12]].map(([x, y]) => new T.Vector3(x, y, 1.08)), true);
  const count = Math.floor(loop.getLength() / 2.2);
  const string = loop.getSpacedPoints(count).slice(0, count).map((p) => [p.x, p.y, p.z, 0, 1.1]);
  const velvet = sheet(120, 120, (p, q) => { const [x, y] = [(p - 0.5) * 420, (q - 0.5) * 420]; const r = Math.hypot(x, y); const far_ = x * 0.55 + y * 0.83; const fold = 6 * Math.sin(x * 0.085 - y * 0.05 + 1.2 * Math.sin(y * 0.03)) + 3 * Math.sin((x - y) * 0.11 + 1); return [x, y, smooth(32, 80, r) * (fold + 2) + 150 * smooth(60, 190, far_) ** 1.4]; }, ground({ key: "velvet", land: ["flags"], size: 1, color: "vec3 vn = normalize(cross(dFdx(vWorld), dFdy(vWorld))); float rim = pow(1.0 - abs(dot(vn, normalize(cameraPosition - vWorld))), 1.6); c = mix(vec3(0.010, 0.014, 0.038), vec3(0.085, 0.10, 0.21), rim) * (0.85 + 0.3 * vnoise(w * 3.0));" }).material);
  const jewel = place(portal(1), velvet, gold.mesh(stuff({ key: "gold", gloss: 0.75, rough: 0.05 })), gem.mesh(stuff({ key: "gem", gloss: 0.85, rough: 0 })), flock(bead.geometry(), stuff({ key: "pearl", gloss: 0.35, rough: 0 }), string));
  // squares of 30 m: a city, with a town in its shade
  const M = 30;
  const cots = [];
  const WALLS = [[0.52, 0.42, 0.29], [0.58, 0.50, 0.38], [0.47, 0.34, 0.22], [0.60, 0.55, 0.45]];
  for (let i = 0; i < 900; i++) { const r = 620 * Math.sqrt(rnd()); const a = rnd(0, TAU); const [x, y] = [-120 + r * Math.cos(a) * 1.2, -170 + r * Math.sin(a)]; const [gx, gy] = [Math.round(x / 34) * 34 + rnd(-4, 4), Math.round(y / 26) * 26 + rnd(-2, 2)]; if (Math.hypot(gx + 120, gy + 170) < 45 || (Math.abs(Math.abs(gx) - 495) < 62 && Math.abs(Math.abs(gy) - 315) < 62)) continue; cots.push([gx, gy, 0, rnd() < 0.7 ? 0 : Math.PI / 2, rnd(12, 22), rnd(8, 11), rnd(6, 12), WALLS[Math.floor(rnd() * 4)], [0.36, 0.17, 0.10]]); }
  const town = new Builder();
  houses(town, cots);
  town.color = [0.50, 0.40, 0.28]; town.box([-120, -170, 0], [46, 18, 20]); town.box([-92, -170, 0], [9, 9, 52]); town.color = [0.36, 0.17, 0.10]; town.lathe([[11, 20], [9, 27], [0, 33]], [-136, -170, 0], 14); town.lathe([[6.4, 52], [0, 62]], [-92, -170, 0], 4);
  const woods = [];
  for (let i = 0; i < 1500; i++) { const [a, r] = [rnd(0, TAU), rnd(300, 3600)]; const [x, y] = [r * Math.cos(a), r * Math.sin(a)]; if (Math.hypot((x + 120) / 1.2, y + 170) > 640) woods.push([x, y, rnd(9, 18)]); }
  const wisps = puffs(Array.from({ length: 34 }, () => [rnd(-1700, 1700), rnd(-1300, 1300), rnd(430, 600), rnd(300, 620), rnd(0.25, 0.6)]), { flat: 0.3, strength: 0.9 });
  const metropolis = place(portal(M), ground({ key: "tuscan", land: ["fields"], size: 26000 }), town.mesh(stuff({ key: "town", rough: 0.25, window: [3.2, 3.1, 1.0, 1.4], lit: 0.3 })), trees(woods, { kind: "far", seed: 6 }), hills({ from: 5000, to: 12000, high: 520, seed: 9, color: [0.12, 0.14, 0.075] }), wisps);

  // --- still water, with nobody about ---------------------------------------------------------------------------------------------------------------------------

  const bar = new Builder();
  ruled(bar, u, [-5 * u, -400 * u, -u], [10, 2400, 7]);
  const lake = place(bar.mesh(marble()), hills({ from: 9000, to: 17000, high: 1500, seed: 4, color: [0.115, 0.125, 0.13], z: -20 }));

  // --- the building goes, and the grid stays --------------------------------------------------------------------------------------------------------------------------------

  const v = 4;
  const uWide = { value: 6 * v };
  const last = new Builder();
  ruled(last, v, [-6 * v, -1000 * v, 0], [12, 2400, 7]);
  const going = last.mesh(marble());
  const lawn = ground({
    key: "lawn", land: ["meadow"], size: 24000, uniforms: { uWide }, head: "uniform float uWide;",
    color: `c = meadow(w, px, d) * vec3(1.05, 0.92, 0.9); c *= (0.85 + 0.3 * fbm(w * 0.02)) * (0.3 + 0.7 * ss(0.0, 2.2, abs(w.x) - uWide)); float in_ = clamp((uWide - abs(w.x)) / max(px, 0.02) + 0.5, 0.0, 1.0); if (in_ > 0.0) { vec3 was = c; c = vec3(${WHITE.join(", ")}) * (0.97 + 0.05 * vnoise(w * 0.05)); vec2 g = w / ${v}.0, fw = max(fwidth(g), vec2(1e-4)) * 0.8, f = abs(fract(g + 0.5) - 0.5); vec2 ink = mix(clamp((0.021 - f) / fw + 0.5, 0.0, 1.0), vec2(0.042), smoothstep(vec2(0.2), vec2(0.6), fw)); c = mix(c, vec3(0.022, 0.024, 0.028), 1.0 - (1.0 - ink.x) * (1.0 - ink.y)); c = mix(was, c, in_); }`,
  });
  const groveTrees = [];
  for (let i = 0; i < 700; i++) { const [a, r] = [rnd(0, TAU), rnd(120, 2600)]; const [x, y] = [r * Math.cos(a), r * Math.sin(a)]; if (Math.abs(x) > 60) groveTrees.push([x, y, rnd(7, 16)]); }
  const wood = trees(groveTrees, { seed: 12 });
  const camp = new Builder();
  const seats = [];
  const TENTS = [[0.62, 0.22, 0.05], [0.10, 0.22, 0.40], [0.60, 0.46, 0.10], [0.16, 0.30, 0.16], [0.58, 0.55, 0.47]];
  const spots = [];
  for (let i = 0; i < 1500 && spots.length < 64; i++) { const p = [rnd(-66, 66), rnd(-60, 120)]; if (spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 10.5) && !(Math.abs(p[0] - 5) < 7 && p[1] < -18)) spots.push(p); }
  const fires = [];
  spots.forEach(([x, y], i) => {
    const turn = rnd(0, TAU);
    const [co, si] = [Math.cos(turn), Math.sin(turn)];
    const P = (p, q, z) => [x + p * co - q * si, y + p * si + q * co, z];
    if (i % 3 === 0) { // a ridge tent
      camp.color = TENTS[i % 5];
      const [a, b, c, d, e, g] = [P(-1.6, -1.1, 0.03), P(1.6, -1.1, 0.03), P(1.6, 1.1, 0.03), P(-1.6, 1.1, 0.03), P(-1.6, 0, 1.55), P(1.6, 0, 1.55)];
      for (const q of [[a, b, g, e], [c, d, e, g]]) { camp.quad(...q); camp.quad(...[...q].reverse()); }
      camp.color = shade(TENTS[i % 5], 0.6); camp.tri(d, a, e); camp.tri(a, d, e);
      camp.color = [0.2, 0.2, 0.2]; for (const s_ of [-1, 1]) camp.tube([P(s_ * 1.62, 0, 0), P(s_ * 1.62, 0, 1.6)], 0.03, 4);
    } else {
      camp.color = [[0.52, 0.10, 0.07], [0.14, 0.24, 0.38], [0.58, 0.50, 0.32], [0.30, 0.14, 0.28]][i % 4];
      camp.box(P(0, 0, 0.02), [2.4, 1.8, 0.03], turn);
      camp.color = [0.36, 0.24, 0.12]; camp.box(P(0.8, 0.5, 0.05), [0.45, 0.32, 0.26], turn);
      for (let k = 0; k < 2 + (i % 2); k++) seats.push([...P(rnd(-0.9, 0.5), rnd(-0.6, 0.6), -0.62), rnd(0, TAU), rnd(0.95, 1.04)]);
      if (i % 5 === 1) { fires.push(P(2.6, 0.4, 0)); camp.color = [0.10, 0.07, 0.05]; for (let k = 0; k < 6; k++) { const a = (TAU * k) / 6; const c = P(2.6, 0.4, 0.1); camp.tube([[c[0] + 0.42 * Math.cos(a), c[1] + 0.42 * Math.sin(a), 0.05], [c[0], c[1], 0.32]], 0.05, 4); } }
    }
  });
  const flame = new Builder(); flame.color = [1, 1, 1]; for (const [x, y] of fires) { flame.lathe([[0.17, 0.05], [0.2, 0.22], [0.08, 0.55], [0, 0.75]], [x, y, 0], 7); }
  const hues = [...DRESS.bright, [0.62, 0.60, 0.54], [0.44, 0.20, 0.09]];
  const sitting = flock(person(), stuff({ key: "sitter", rough: 0.08 }), seats, () => hues[Math.floor(rnd() * hues.length)]);
  const walkers = strollers(90, (r) => [r(-70, 70), r(-55, 130), 0.02], { seed: 31, tones: hues, stride: 9, still: 0.45 });
  const smoke = puffs(fires.flatMap(([x, y]) => Array.from({ length: 5 }, () => [x + rnd(-0.2, 0.2), y + rnd(-0.2, 0.2), 0.6, 2.4, 0.3])), { rise: 9, speed: 0.12, drift: [0.5, 0.2] });
  const glow = [0, 1, 2].map((i) => { const l = new T.PointLight(0xff8a3a, 0, 26, 1.8); const p = fires[i] ?? [0, 0]; l.position.set(p[0], p[1], 1); return l; });
  const people = group(camp.mesh(stuff({ key: "camp", rough: 0.1 })), sitting, walkers, flame.mesh(beacon([5, 1.7, 0.35], { night: 1, day: 0.8 }), { cast: false }), smoke, ...glow);
  const meadow = place(lawn, going, wood, people, hills({ from: 6000, to: 13000, high: 420, seed: 21, color: [0.115, 0.135, 0.075] }));
  water.hide = [back, foam, gulls, far, west, folk];

  // --- the flight ----------------------------------------------------------------------------------------------------------------------------------------------------------------

  const eye = (a, b, z) => [...midtown(a, b), z];
  const about = (t, k = 1) => { // one path for all three sizes, in squares
    const q = (t - 69) / 15;
    const a = -2.18 + 0.62 * q;
    const r = 66 - 10 * q;
    return [t, r * Math.cos(a) * k, r * Math.sin(a) * k, (31 - 9 * q) * k, 0, -2 * k, (13.5 + 1.5 * q) * k, 44];
  };
  const shots = [
    [
      [0, 470, -760, 196, 70, 300, 150, 52],
      [7, 380, -430, 250, 50, 520, 176, 53],
      [13, 330, -190, 268, 44, 640, 190, 53],
    ],
    [
      [13, 66, 236, 142, 66, 620, 150, 62],
      [18.5, 60, 420, 140, 74, 800, 152, 62],
      [24, 72, 610, 141, 104, 980, 150, 62],
    ],
    [
      [24, -900, -350, 66, -150, -60, 4, 50],
      [30, -790, -290, 50, 40, -40, 4, 50],
      [36, -670, -225, 45, 300, -20, 2, 50],
    ],
    [
      [36, 1960, -470, 92, 2640, 0, 6, 50],
      [45, 2360, -660, 150, 2780, 0, 0, 50],
    ],
    [
      [45, ...eye(-1500, -2150, 760), ...eye(480, -260, 60), 50],
      [51, ...eye(-1000, -2250, 840), ...eye(600, -300, 0), 51],
      [57, ...eye(-520, -2150, 860), ...eye(680, -330, -40), 51],
    ],
    [
      [57, ...eye(700, -720, 330), ...eye(420, -150, 90), 56],
      [63, ...eye(652, -470, 120), ...eye(240, -200, 80), 58],
      [69, ...eye(498, -221, 9), ...eye(60, -221, 62), 62],
    ],
    [about(69), about(71.5), about(74)],
    [about(74), about(76.5), about(79)],
    [about(79, M), about(81.5, M), about(84, M)],
    [
      [84, 250, -900, 10, 20, 900, 40, 46],
      [95, 190, -520, 26, 10, 1300, 34, 46],
    ],
    [
      [95, 74, -120, 16, -4, 60, 10, 52],
      [101, 62, -104, 13, -8, 60, 4, 52],
    ],
    [
      [101, 5, -64, 2.4, 3, 0, 3, 54],
      [106, 5, -40, 4.4, 0, 40, 1.5, 54],
      [112, 8, -22, 15, -4, 110, -8, 54],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => (t >= 101 || (t >= 57 && t < 79) ? 0.6 : t >= 45 && t < 57 ? 300 : 4),
    orbit: { target: [60, 420, 140], radius: [120, 4000], start: [760, -0.9, 0.18], low: 4, fov: 50 },
    hours: [[0, 9.2], [13, 9.9], [13.1, 11.0], [24, 11.6], [24.1, 8.3], [36, 8.9], [36.1, 9.0], [45, 9.8], [45.1, 9.6], [57, 11], [57.1, 13], [69, 14.2], [69.1, 13.4], [84, 14.4], [84.1, 17.6], [95, 18.5], [95.1, 16.2], [101, 17], [101.1, 18.1], [112, 19.1]],
    declination: 12,
    haze: [[0, 11000], [24, 11000], [24.1, 8000], [45, 9000], [45.1, 8000], [69, 8000], [69.1, 20000], [79, 20000], [79.1, 9000], [84, 9000], [84.1, 5200], [95, 6200], [95.1, 9000], [112, 7000]],
    exposure: [[0, 1.15], [13.1, 1.2], [24, 1.2], [24.1, 1.05], [45, 1.1], [57, 1.1], [69, 1.2], [69.1, 1.15], [84, 1.15], [84.1, 1.2], [95, 1.35], [95.1, 1.1], [101, 1.15], [101.1, 1.25], [112, 1.7]],
    bloom: [[0, 0.28], [101, 0.28], [112, 0.45]],
    light: { tint: 1.35, fill: [[0, 1], [69, 1], [69.1, 1.25], [79, 1.25], [79.1, 1]] },
    each({ t, w, free }) {
      const on = (a, b) => !free && t >= a && t < b;
      const where = free ? coast : t < 24 ? coast : t < 45 ? desert : t < 69 ? york : t < 74 ? table : t < 79 ? jewel : t < 84 ? metropolis : t < 95 ? lake : meadow;
      for (const g of [coast, desert, york, table, jewel, metropolis, lake, meadow]) g.visible = g === where;
      water.mesh.visible = [coast, desert, york, lake].includes(where);
      const sea = water.material.uniforms;
      sea.swell.value = where === lake ? 0.07 : where === desert ? 0.35 : where === york ? 0.5 : 1;
      sea.deep.value.set(...(where === desert ? [0.030, 0.046, 0.034] : where === york ? [0.022, 0.036, 0.034] : [0.014, 0.040, 0.050]));
      if (where === desert) walk(t);
      if (where === york) {
        uReach.value = on(45, 57) ? 9000 * smooth(46.6, 57, t) ** 2.2 : 9500;
        caps[0].position.set(-0.8746 * uReach.value, 0.4848 * uReach.value, 0);
        caps[1].position.set(0.8746 * uReach.value, -0.4848 * uReach.value, 0);
        for (const c of caps) c.visible = uReach.value > 1;
        low.position.z = -135 * smooth(45.6, 48.6, t);
        low.visible = t < 48.6;
        uLawn.value = free ? 1 : smooth(47.4, 49.5, t);
        park.visible = free || t > 49;
      }
      if (where === meadow) {
        const k = smooth(96, 100.4, t);
        going.position.z = -7 * v * k - 0.05 * (k > 0.999 ? 1 : 0);
        going.visible = k < 0.999;
        uWide.value = t < 101 ? 6 * v : 60000;
        people.visible = t >= 101;
        wood.visible = t < 101;
        glow.forEach((l, i) => { l.intensity = (t >= 101 ? 1 : 0) * (26 + 8 * Math.sin(w * 11 + i * 2) + 5 * Math.sin(w * 17.3 + i)); });
      } else glow.forEach((l) => { l.intensity = 0; });
      air.uCloud.value = where === lake ? 0.5 : where === desert ? 0.15 : where === metropolis ? 0.45 : 0.35;
      const [focus, reach] = where === coast ? [on(13, 24) ? [60, 520, 100] : [60, 260, 100], on(13, 24) ? 330 : 640] : where === desert ? [t < 36 ? [-360, -80, 0] : [2640, 0, 0], t < 36 ? 420 : 620] : where === york ? [t < 57 ? [...midtown(535, -260), 0] : [...midtown(480, -260), 0], t < 57 ? 1500 : 620] : where === table || where === jewel ? [[0, 0, 8], 62] : where === metropolis ? [[0, 0, 200], 1300] : where === lake ? [[0, -200, 0], 700] : t < 101 ? [[0, 130, 0], 460] : [[0, 10, 0], 80];
      sky.focus.set(...focus);
      sky.reach = reach;
      sky.sun.shadow.normalBias = Math.min(0.9, reach * 0.0022);
      const cut = Math.min(Math.abs(t - 74), Math.abs(t - 79));
      return { shadows: true, ...(cut < 0.6 && !free ? { fade: 0 } : {}) };
    },
  });
}
