// The Plan Voisin: the centre of Paris, what was to replace it, and what is there.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { land, raise, read, walls } from "./city.js";
import { BARE, DRESS, T, Works, beacon, car, cart, flight, flock, ground, group, pitched, ramp, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "The Right Bank", text: "Paris north of the Seine, close to what it was in 1925. Le Corbusier wanted 240 hectares of it, from the rue de Rivoli to the Gare de l’Est." },
  { t: 14, title: "The rue Saint-Denis", text: "Shops at the pavement, workshops in the courts and lodgings above. He thought that the quarter was already dead." },
  { t: 26, title: "Cleared", text: "In our placing of the plan, about {cleared} of the buildings on today’s map have to go. The owners were not asked." },
  { t: 38, title: "Eighteen towers", text: "They are offices of glass and steel on a cross-shaped plan. Each has sixty storeys, stands {height} m high and holds twenty to forty thousand people. Lower housing steps in and out among the trees." },
  { t: 52, title: "Five minutes’ walk", text: "The towers are {spacing} m apart, and nearly all of the ground is open. A clerk who wanted lunch or a shoemaker would have crossed a park to find another tower." },
  { t: 64, title: "The great artery", text: "The main road runs from east to west, with a motor road raised down the middle. The study was paid for by the car maker Voisin, and the plan took its name from the firm." },
  { t: 75, title: "Pieces in a collection", text: "Some old buildings were to stay, standing in the parks. This is the Porte Saint-Denis of 1672, with its street gone." },
  { t: 86, title: "What happened instead", text: "The plan was an exhibit and went no further. In 1962 a law made it possible to protect whole districts, and the Marais, at the east of this ground, was among the first." },
  { t: 97, title: "La Défense", text: "Paris built its business district in the end. It stands eight kilometres west of the Louvre, on the same line as the Champs-Élysées." },
];

const TURN = (22 * Math.PI) / 180; // the plan's axis lies this far east of north
const RECT = [-900, 900, -766, 1426];
const inside = (x, y) => (x > RECT[0] && x < RECT[1] && y > RECT[2] && y < RECT[3]) || (Math.abs(y) < 60 && Math.abs(x) < 1240);

const FALL = 9; // seconds that the front takes to cross the site
const when = (y) => (y - RECT[2]) / (RECT[3] - RECT[2]); // 0 at the rue de Rivoli, 1 at the station

const cross = ([cx, cy], REACH) => { // four arms with three bays a side
  const [s, b, e] = [0.0415, 0.0935, 0.125];
  const side = [[0.082, s]];
  for (let i = 1; i < 4; i++) { const u = 0.105 * i; side.push([u, s], [u + 0.014, b], [u + 0.086, b], [u + 0.1, s]); }
  side.push([0.45, s], [0.45, e], [0.5, e]);
  const arm = [...side.map(([u, v]) => [u, -v]), ...[...side].reverse()];
  return [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([c, n]) => arm.map(([u, v]) => [cx + (u * c - v * n) * REACH, cy + (u * n + v * c) * REACH]));
};

const middle = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
const montmartre = (x, y) => 92 * (1 - smooth(130, 760, Math.hypot(x + 1482, y - 1981)));

/** A gate of the 1670s, facing north and south. */
function gate(b, [x, y], wide, deep, high, arches, tone) {
  const arc = (c, h, top) => [[c - h, 0], ...Array.from({ length: 13 }, (_, i) => [c - h * Math.cos((Math.PI * i) / 12), top - h + h * Math.sin((Math.PI * i) / 12)]), [c + h, 0]];
  const line = [[-wide / 2, 0]];
  const curves = arches.map(([c, h, top]) => arc(c, h, top));
  for (const a of curves) line.push(...a);
  line.push([wide / 2, 0], [wide / 2, high], [-wide / 2, high]);
  b.color = tone;
  for (const s of [-1, 1]) b.flat(line, [], ([u, z]) => [x + u, y + (s * deep) / 2, z], [0, s, 0], () => BARE);
  for (const a of curves) for (let i = 0; i + 1 < a.length; i++) b.quad([x + a[i][0], y - deep / 2, a[i][1]], [x + a[i][0], y + deep / 2, a[i][1]], [x + a[i + 1][0], y + deep / 2, a[i + 1][1]], [x + a[i + 1][0], y - deep / 2, a[i + 1][1]]);
  for (const s of [-1, 1]) b.quad(...(s > 0 ? [[-1], [1]] : [[1], [-1]]).map(([v]) => [x + (s * wide) / 2, y + (v * deep) / 2, 0]), ...(s > 0 ? [[1], [-1]] : [[-1], [1]]).map(([v]) => [x + (s * wide) / 2, y + (v * deep) / 2, high]));
  b.quad([x - wide / 2, y - deep / 2, high], [x + wide / 2, y - deep / 2, high], [x + wide / 2, y + deep / 2, high], [x - wide / 2, y + deep / 2, high]);
  b.color = tone.map((c) => c * 1.12);
  b.box([x, y, high * 0.80], [wide + 1.4, deep + 1.4, 0.8]);
  b.box([x, y, high - 0.7], [wide + 1.2, deep + 1.2, 0.9]);
  return b;
}

export async function make({ facts, load, stage }) {
  const f = facts["plan-voisin"];
  const { height: H, spacing: GAP } = f.size;
  const { reach: REACH, row: ROW, towers: TOWERS } = f.shape;
  const plan = await load("paris.json");
  const spot = ([c, r]) => [(c - 1.5) * GAP, (r - 1.5) * ROW + (r > 1 ? 90 : -90)];
  stage.camera.far = 26000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.34, 0.31, 0.26], shadow: 1500, map: 3072 });
  const set = sky.set.bind(sky);
  const UP = new T.Vector3(0, 0, 1);
  sky.set = (sun, o) => set(sun.applyAxisAngle(UP, TURN), o); // the plan's axes are the world's here
  const rnd = dice(1925);

  // --- the old city -----------------------------------------------------------------------------------

  const old = { value: 1e9 }; // runs backwards to clear, and forwards to bring back
  const PAINT = [[0.68, 0.60, 0.46], [0.62, 0.54, 0.41], [0.72, 0.65, 0.52], [0.56, 0.48, 0.36], [0.64, 0.57, 0.46], [0.52, 0.44, 0.33], [0.70, 0.60, 0.44], [0.59, 0.52, 0.42]];
  const shops = /* glsl */ `if (vAux.w > 0.0 && vAux.w > 8.0) {
      float s = floor(vAux.x / 5.3), r = hash1(vec2(s, floor(vAux.z * 911.0))); vec2 u = vec2(fract(vAux.x / 5.3), vAux.y);
      vec3 wood = r < 0.2 ? vec3(0.09, 0.13, 0.10) : r < 0.4 ? vec3(0.20, 0.06, 0.045) : r < 0.55 ? vec3(0.06, 0.08, 0.13) : r < 0.7 ? vec3(0.24, 0.17, 0.08) : r < 0.85 ? vec3(0.10, 0.075, 0.055) : vec3(0.34, 0.31, 0.24);
      float near_ = ss(1.4, 0.3, w.x * 2.6), low = band(vAux.y - 1.75, 1.75, w.y * 3.1);
      float glass_ = band(u.x - 0.5, 0.40, w.x * 0.5) * band(u.y - 1.65, 0.95, w.y * 3.1) * step(0.06, abs(u.x - 0.5));
      vec3 shop = mix(wood, vec3(0.03, 0.035, 0.04), glass_); shop = mix(shop, vec3(0.62, 0.52, 0.30), band(u.y - 3.1, 0.13, w.y * 3.1) * step(abs(u.x - 0.5), 0.26 + 0.1 * r) * near_ * step(0.25, r));
      c = mix(c, mix(wood * 0.7, shop, near_), low); pane = mix(pane, glass_ * near_, low); lit = mix(lit, glass_ * step(0.45, r) * 0.7, low);
      float shut = band(abs(f.x) - 0.31, 0.085, w.x) * band(f.y, facade.w * 0.5, w.y) * step(3.6, vAux.y) * step(vAux.y, H - 0.9) * step(0.45, fract(vAux.z * 17.0));
      c = mix(c, vec3(0.42, 0.43, 0.40), shut * 0.8 * near_);
      float rail = band(f.y + 0.24, 0.07, w.y) * band(f.x, 0.24, w.x) * step(3.6, vAux.y) * edge; c = mix(c, vec3(0.04), rail * 0.8 * near_);
    }`;
  const facade = () => walls({ paint: PAINT, facade: [2.5, 3.05, 0.40, 0.66], litShare: 0.22, roof: [0.225, 0.232, 0.235], extra: shops, cap: `if (vAux.z > 1.5) c = vec3(0.40, 0.21, 0.13) * (0.8 + 0.4 * n); else if (fract(vAux.z * 57.0) < 0.30) c = mix(vec3(0.33, 0.20, 0.13), vec3(0.25, 0.17, 0.12), n) * (0.8 + 0.4 * fract(vAux.z * 13.0)); c *= 0.90 + 0.2 * vnoise(vWorld.xy * vec2(1.7, 0.4));` });
  const tiles = new Map();
  const town = new T.Group();
  const put = (o, start, base) => {
    const [x, y] = middle(o.rings[0]);
    const key = `${Math.floor(x / 520)},${Math.floor(y / 520)}`;
    if (!tiles.has(key)) tiles.set(key, Object.assign(new Works(), { now: old }));
    tiles.get(key).add(start, 0.05, (b) => {
      const top = raise(b, o, base, 1.25);
      const r = o.rings[0];
      if (o.near && o.height > 9 && r.length < 14) for (const i of [1, Math.floor(r.length / 2) + 1]) { // chimney stacks on the party walls
        const p = r[i % r.length];
        const [px, py] = [p[0] + (x - p[0]) * 0.34, p[1] + (y - p[1]) * 0.34];
        const l = Math.hypot(x - p[0], y - p[1]) || 1;
        const aux = [0, 0, 1.9, 0];
        const [ux, uy] = [(x - p[0]) / l, (y - p[1]) / l];
        const c = (a, d) => [px + ux * a - uy * d, py + uy * a + ux * d];
        const q = [c(-1.7, -0.35), c(1.7, -0.35), c(1.7, 0.35), c(-1.7, 0.35)];
        for (let k = 0; k < 4; k++) b.quad([...q[k], top - 2], [...q[(k + 1) % 4], top - 2], [...q[(k + 1) % 4], top + 1.9], [...q[k], top + 1.9], [aux, aux, aux, aux]);
        b.quad([...q[0], top + 1.9], [...q[1], top + 1.9], [...q[2], top + 1.9], [...q[3], top + 1.9], [aux, aux, aux, aux]);
      }
    });
  };
  const near = read(plan);
  for (const o of near) {
    const [x, y] = middle(o.rings[0]);
    o.near = true;
    put(o, inside(x, y) ? 1 - when(y) + rnd(-0.035, 0.035) : -1e5, 0);
  }
  for (const o of read({ solids: plan.blocks, quarter: plan.quarter })) {
    const [x, y] = middle(o.rings[0]);
    const up = montmartre(x, y);
    if (up > 80) continue;
    if (up > 1) { o.height += 14; put(o, -1e5, up - 14); } else put(o, Math.abs(y) < 60 && Math.abs(x) < 1240 ? 1 - when(y) : -1e5, 0);
  }
  for (const w of tiles.values()) { const m = w.mesh(facade()); m.frustumCulled = true; town.add(m); }

  // --- monuments ---------------------------------------------------------------------------------------

  const NOTRE = [384, -1306];
  const stone = stuff({ key: "monument", course: [1.6, 0.7, 0.22], rough: 0.3, grime: 0.25, gloss: 0 });
  const holy = new Builder();
  const doomed = Object.assign(new Works(), { now: old });
  for (const o of read({ solids: plan.churches, quarter: plan.quarter })) {
    const [x, y] = middle(o.rings[0]);
    if (Math.hypot(x - NOTRE[0], y - NOTRE[1]) < 60) continue;
    const under = TOWERS.some((t) => { const c = spot(t); const [dx, dy] = [Math.abs(x - c[0]), Math.abs(y - c[1])]; return Math.min(dx, dy) < 30 && Math.max(dx, dy) < 92; });
    const go = inside(x, y) && under;
    const build = (b) => {
      const top = raise(b, o, 0, 1.55);
      const l = o.rings[0].reduce((a, p) => Math.max(a, Math.hypot(p[0] - x, p[1] - y)), 0);
      if (l > 24) { b.color = [1, 1, 1]; const aux = [0, 0, 0.4, 0]; for (let k = 0; k < 6; k++) { const p = (j) => [x + 2 * Math.cos((j * TAU) / 6), y + 2 * Math.sin((j * TAU) / 6), top - 1]; b.tri(p(k), p(k + 1), [x, y, top + 13], [aux, aux, aux]); } }
    };
    if (go) doomed.add(1 - when(y), 0.05, build); else build(holy);
  }
  const churchWalls = () => walls({ paint: PAINT.map((c) => c.map((v) => v * 1.02)), facade: [6.5, 15, 0.26, 0.62], litShare: 0.1, roof: [0.15, 0.165, 0.18] });
  const churches = holy.mesh(churchWalls());
  scene.add(town, churches, doomed.mesh(churchWalls()));

  const gates = new Builder();
  const PORTE = [-126, 501];
  gate(gates, PORTE, 24.5, 5, 24.6, [[0, 4, 15.3]], [0.52, 0.47, 0.38]);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { // the pyramids carved on the piers, and the reliefs
    const [x, y] = [PORTE[0] + s * 8.1, PORTE[1] + e * 2.5];
    gates.color = [0.70, 0.63, 0.50];
    gates.box([x, y, 0], [6, 1.6, 4]);
    const p = [[-2.3, 4], [2.3, 4], [0.45, 17.4], [-0.45, 17.4]];
    const q = p.map(([u, z]) => [x + u, y + e * 0.9, z]);
    gates.quad(...(e < 0 ? q : [...q].reverse()));
    for (let k = 0; k < 4; k++) { const [a, c] = [p[k], p[(k + 1) % 4]]; const four = [[x + a[0], y, a[1]], [x + c[0], y, c[1]], [x + c[0], y + e * 0.9, c[1]], [x + a[0], y + e * 0.9, a[1]]]; gates.quad(...(e < 0 ? [...four].reverse() : four)); }
    gates.color = [0.40, 0.35, 0.27];
    for (let k = 0; k < 5; k++) gates.box([x + rnd(-0.5, 0.5), y + e * 0.95, 5.2 + k * 2.2], [rnd(1.6, 2.6) * (1 - k * 0.13), 0.5, 1.3]);
  }
  for (const e of [-1, 1]) { gates.color = [0.70, 0.63, 0.50]; gates.box([PORTE[0], PORTE[1] + e * 2.6, 15.8], [9, 0.5, 3.4]); gates.color = [0.44, 0.39, 0.30]; for (let k = 0; k < 9; k++) gates.box([PORTE[0] - 4 + k + rnd(-0.2, 0.2), PORTE[1] + e * 2.8, 15.9], [0.5, 0.4, rnd(1.7, 2.8)]); }
  gate(gates, [103, 516], 18, 4.5, 17.8, [[-6, 1.4, 5.4], [0, 2.7, 10.8], [6, 1.4, 5.4]], [0.50, 0.45, 0.36]);

  { // Notre-Dame
    const b = gates;
    const t = -0.07;
    const at = (u, v) => [NOTRE[0] + u * Math.cos(t) - v * Math.sin(t), NOTRE[1] + u * Math.sin(t) + v * Math.cos(t)];
    b.color = [0.50, 0.455, 0.37];
    for (const v of [-13.5, 13.5]) { b.box([...at(-57, v), 0], [14, 13.5, 45], t); for (const [a, c] of [[-4.7, -4.7], [4.7, -4.7], [4.7, 4.7], [-4.7, 4.7]]) b.box([...at(-57 + a, v + c), 45], [3.6, 3.6, 21], t); b.color = [0.06, 0.055, 0.05]; b.box([...at(-57, v), 45], [9, 9, 20], t); b.color = [0.50, 0.455, 0.37]; b.box([...at(-57, v), 66], [14, 13.5, 3], t); }
    b.box([...at(-57, 0), 0], [12, 14, 43], t);
    b.box([...at(2, 0), 0], [104, 38, 11], t);
    b.box([...at(2, 0), 11], [104, 26, 8], t);
    b.box([...at(3, 0), 19], [104, 14, 14], t);
    b.box([...at(10, 0), 0], [14, 48, 33], t);
    for (let k = 0; k < 15; k++) for (const e of [-1, 1]) { const u = -42 + k * 6.6; if (Math.abs(u - 10) < 8) continue; b.box([...at(u, e * 20), 0], [1.3, 3, 19], t); b.beam([...at(u, e * 20), 18], [...at(u, e * 7), 30], 0.8, 1.6); }
    b.color = [0.06, 0.055, 0.05];
    for (const v of [-13.5, 0, 13.5]) b.box([...at(-64.1, v), 1], [0.4, 6, 10], t);
    b.box([...at(-63.1, 0), 24], [0.5, 9.5, 9.5], t);
    b.color = [0.20, 0.215, 0.225];
    pitched(b, [...at(4, 0), 33], [106, 14], 10, t, { inset: 6, tone: [0.20, 0.215, 0.225] });
    pitched(b, [...at(10, 0), 33], [48, 14], 10, t + Math.PI / 2, { inset: 0, tone: [0.20, 0.215, 0.225], gable: [0.50, 0.455, 0.37] });
    b.lathe([[2.4, 0], [1.6, 10], [0, 53]], [...at(10, 0), 43], 8);
    // the Sacre-Coeur on its hill
    const M = [-1482, 1981];
    b.color = [0.74, 0.72, 0.66];
    b.box([...M, 80], [50, 62, 32], -0.38);
    const dome = (x, y, r, h) => b.lathe([[r, 0], [r, h * 0.42], [r * 0.96, h * 0.55], [r * 0.72, h * 0.8], [r * 0.3, h * 0.96], [r * 0.16, h], [r * 0.16, h * 1.1], [0, h * 1.18]], [x, y, 105], 16);
    dome(...M, 10, 50);
    for (const [u, v] of [[-17, -17], [17, -17], [17, 17], [-17, 17]]) dome(M[0] + u, M[1] + v, 5, 26);
    b.box([M[0] + 12, M[1] + 38, 80], [11, 11, 66], -0.38);
    b.box([-481, -514, 0], [3, 3, 28]);
  }
  scene.add(gates.mesh(stone));

  // the Halles: ten iron pavilions
  const halles = Object.assign(new Works(), { now: old });
  for (const x of [-428, -372, -276, -224, -172]) for (const y of [-506, -449]) {
    halles.add(1 - when(y) + 0.02, 0.05, (b) => {
      const [w, d] = [x < -300 ? 50 : 47, 50];
      b.color = [0.36, 0.33, 0.28];
      b.box([x, y, 0], [w, d, 3.2]);
      b.color = [0.17, 0.19, 0.19];
      b.box([x, y, 3.2], [w - 1, d - 1, 7]);
      pitched(b, [x, y, 10.2], [w, d], 6.5, 0, { inset: 15, over: 1.4, tone: [0.27, 0.29, 0.30] });
      b.color = [0.17, 0.19, 0.19];
      b.box([x, y, 14], [20, 20, 7]);
      pitched(b, [x, y, 21], [20, 20], 4, 0, { inset: 9, over: 1, tone: [0.27, 0.29, 0.30] });
    });
  }
  scene.add(halles.mesh(stuff({ key: "halles", rough: 0.25, window: [2.4, 3.4, 1.7, 2.2], lit: 0.3 })));

  // --- the ground ----------------------------------------------------------------------------------------

  const uGone = { value: -1e5 }; // how far north the clearing has come
  const uPark = { value: 0 };
  const lawnHead = "uniform float uGone, uPark; float inside_(vec2 w){ return max(step(abs(w.x), 900.0) * step(-766.0, w.y) * step(w.y, 1426.0), step(abs(w.y), 60.0) * step(abs(w.x), 1240.0)); }";
  const uniforms = { uGone, uPark };
  const old_ = "vec3 old_ = mix(vec3(0.225, 0.215, 0.195), vec3(0.30, 0.285, 0.255), vnoise(w * 0.08)) * (0.82 + 0.36 * vnoise(w * 1.3)); { float far_ = ss(2450.0, 2800.0, length(w - vec2(0.0, 300.0))); vec3 roofs = mix(vec3(0.30, 0.285, 0.255), vec3(0.20, 0.205, 0.20), ss(0.4, 0.6, vnoise(w * 0.018))) * (0.75 + 0.5 * fbm(w * 0.05)); roofs = mix(roofs, vec3(0.13, 0.16, 0.08), ss(0.60, 0.70, fbm(w * 0.0011 + 4.0))); old_ = mix(old_, roofs, far_); }";
  const floor_ = ground({
    key: "paris", land: ["meadow"], size: 24000, z: 0, uniforms, head: lawnHead, hole: "length(w - vec2(0.0, 300.0)) < 2630.0",
    color: `${old_} c = old_;`,
  });
  const soil = ground({
    key: "park", land: ["meadow"], size: 1, uniforms, head: lawnHead,
    color: /* glsl */ `${old_} c = old_;
      float gone = inside_(w) * ss(-20.0, 30.0, uGone - w.y);
      if (gone > 0.0) {
        vec3 bare = mix(vec3(0.40, 0.35, 0.27), vec3(0.30, 0.26, 0.20), fbm(w * 0.03)) * (0.8 + 0.4 * vnoise(w * 0.7));
        vec3 lawn = mix(vec3(0.105, 0.155, 0.055), vec3(0.165, 0.20, 0.075), fbm(w * 0.012)) * (0.86 + 0.28 * vnoise(w * 0.4)) * (0.94 + 0.12 * vnoise(w * 3.0) * ss(0.5, 0.05, px));
        vec2 s = w + 26.0 * vec2(sin(w.y * 0.019 + 1.0), sin(w.x * 0.017));
        float p = min(abs(abs(fract(s.x / 200.0) - 0.5) * 200.0 - 50.0), abs(abs(fract(s.y / 165.0) - 0.5) * 165.0 - 42.0));
        lawn = mix(lawn, vec3(0.42, 0.37, 0.28), ss(2.4 + px, 2.0 - px * 0.5, p) * min(1.0, 2.2 / max(px, 0.01)));
        float gx = abs(fract(w.x / 400.0 + 0.5) - 0.5) * 400.0, ry = w.y > 0.0 ? w.y - 90.0 : w.y + 90.0, gy = abs(fract(ry / 330.0 + 0.5) - 0.5) * 330.0;
        float ns = step(gx, 25.0) * step(abs(w.x), 830.0), ew = step(gy, 20.0) * step(abs(w.x), 830.0) * step(110.0, abs(w.y)), art = step(abs(w.y), 60.0);
        float on = max(max(ns, ew), art);
        vec3 tar = vec3(0.155, 0.15, 0.145) * (0.88 + 0.24 * vnoise(w * 0.5));
        float curb = max(ns * step(17.0, gx), ew * (1.0 - ns) * step(13.0, gy)) * (1.0 - art); tar = mix(tar, vec3(0.40, 0.375, 0.32), curb);
        if (art > 0.5) { float a = abs(w.y); tar = mix(tar, vec3(0.40, 0.375, 0.32), step(52.0, a)); float l = min(abs(a - 30.0), min(abs(a - 37.0), abs(a - 44.0))); tar = mix(tar, vec3(0.5), ss(0.12 + px, 0.06, l) * min(1.0, 0.15 / px)); }
        c = mix(c, mix(bare, mix(lawn, tar, on), uPark), gone);
      }`,
  }).material;
  const quays = land(plan, soil, { top: 0, foot: -6 });
  quays.receiveShadow = true;
  scene.add(floor_, quays);
  const greens = new Builder();
  for (const rings of plan.green) {
    const [outer, ...holes] = rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]));
    if (outer.length > 2) greens.flat(outer, holes, (q) => [...q, 0.12], [0, 0, 1]);
  }
  scene.add(new T.Mesh(greens.geometry(), ground({ key: "gardens", land: ["meadow"], size: 1, uniforms, head: lawnHead, hole: "inside_(w) > 0.5 && uGone > w.y",
    color: "c = mix(vec3(0.13, 0.165, 0.065), vec3(0.36, 0.32, 0.24), ss(0.48, 0.56, vnoise(w * 0.045))) * (0.85 + 0.3 * vnoise(w * 0.5));" }).material));
  const hill = new Builder();
  hill.lathe([[780, -2], [680, 5], [560, 24], [420, 56], [300, 78], [200, 88], [0, 91]], [-1482, 1981, 0], 40);
  scene.add(new T.Mesh(hill.geometry(), ground({ key: "hill", land: ["meadow"], size: 1, color: "c = mix(vec3(0.27, 0.255, 0.225), vec3(0.12, 0.15, 0.07), ss(0.5, 0.62, fbm(w * 0.012))) * (0.8 + 0.4 * vnoise(w * 0.1));" }).material));
  const water = new Water({ size: 5000, height: -4.5, swell: 0.5, deep: [0.030, 0.040, 0.030] });
  scene.add(water.mesh);

  // the rest of Paris, as plain blocks
  const unit = new Builder();
  unit.color = [1, 1, 1];
  unit.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0, 0.8);
  unit.color = [0.42, 0.46, 0.52];
  unit.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.8, 1, { top: 0.82 });
  const outer = [];
  for (let i = 0; outer.length < 6500 && i < 60000; i++) {
    const [a, r] = [rnd(0, TAU), 2600 + 5200 * rnd() ** 1.3];
    const [x, y] = [r * Math.cos(a), 300 + r * Math.sin(a)];
    if (Math.abs(y + 1150 + 0.10 * Math.abs(x + 1700)) < 170 || montmartre(x, y) > 3) continue;
    const cell = Math.floor(x / 700) * 7 + Math.floor(y / 700) * 13;
    outer.push([x, y, 0, ((cell * 0.618) % 1) * 1.57, rnd(38, 90), rnd(15, 23)]);
  }
  const beyond = flock(unit.geometry(), stuff({ key: "beyond", rough: 0.2, window: [2.6, 3.1, 1.0, 2.0], lit: 0.2 }), outer, () => PAINT[Math.floor(rnd() * 8)].map((c) => c * rnd(0.8, 1)));
  beyond.castShadow = false;
  scene.add(beyond);
  const eiffel = new Builder();
  {
    const b = eiffel;
    b.color = [0.23, 0.17, 0.12];
    const run = [[-3, 62.5, 26], [20, 50, 21], [40, 40, 18], [57, 33, 15], [85, 23, 11.5], [115, 16.5, 9], [140, 12, 8]];
    for (const [ex, ey] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i + 1 < run.length; i++) {
      const leg = ([z, r, w]) => { const q = Math.max(r - w, 0); const c = [[r, r], [q, r], [q, q], [r, q]].map(([x, y]) => [x * ex, y * ey, z]); return ex * ey > 0 ? c : [...c].reverse(); };
      const [lo, hi] = [leg(run[i]), leg(run[i + 1])];
      for (let k = 0; k < 4; k++) b.quad(lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]);
    }
    const sq = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]];
    for (const [z0, r0, z1, r1] of [[140, 12, 200, 6.5], [200, 6.5, 276, 3.4]]) b.prism(sq(r0), z0, z1, { top: r1 / r0 });
    for (const [z, r, h] of [[57, 36, 5], [115, 19, 5], [276, 5.5, 6]]) b.box([0, 0, z], [2 * r, 2 * r, h]);
    b.prism(sq(2.2), 282, 312, { top: 0.1 });
  }
  const tower = eiffel.mesh(stuff({ key: "iron", rough: 0.1 }));
  tower.position.set(-3605, -2272, 0);
  tower.rotation.z = -0.4;
  scene.add(tower);
  const defense = new Builder(); // today's skyline, freely
  for (let i = 0; i < 46; i++) {
    const h = i < 9 ? [231, 194, 187, 185, 179, 170, 161, 155, 151][i] : rnd(60, 130);
    defense.color = [0.16, 0.19, 0.22].map((c) => c * rnd(0.7, 1.3));
    const [x, y] = [-8850 + rnd(-420, 420), -363 + rnd(-340, 340)];
    defense.box([x, y, 0], [rnd(28, 46), rnd(28, 52), h]);
  }
  defense.color = [0.55, 0.55, 0.54];
  for (const e of [-1, 1]) defense.box([-9330, -330 + e * 45, 0], [110, 18, 110]);
  defense.box([-9330, -330, 92], [110, 108, 18]);
  const today = defense.mesh(stuff({ key: "defense", rough: 0.1, window: [4, 4, 3.2, 2.6], lit: 0.5, gloss: 0.2, lamp: [2.6, 2.1, 1.4] }), { cast: false });
  scene.add(today);

  // --- trees ---------------------------------------------------------------------------------------------------

  const v = new Int16Array(Uint8Array.from(atob(plan.trees), (c) => c.charCodeAt(0)).buffer);
  const [stay, felled] = [[], []];
  const LINE = [[-98, 200], [-103, 230], [-110, 280], [-114.5, 330], [-119, 380], [-123, 430], [-127, 480]];
  const street = (y) => ramp(LINE.map(([x, b]) => [b, x]), y);
  for (let i = 0; i < v.length; i += 2) {
    const [x, y] = [v[i], v[i + 1]];
    if (montmartre(x, y) > 2 || (Math.hypot(x, y - 300) > 1300 && i % 4)) continue;
    if (y > 180 && y < 470 && Math.abs(x - street(y)) < 9) continue;
    if (Math.hypot(x - PORTE[0], y - PORTE[1]) < 26) continue;
    (inside(x, y) ? felled : stay).push([x, y, rnd(9, 14)]);
  }
  const LEAVES = [[0.13, 0.18, 0.06], [0.16, 0.20, 0.07], [0.11, 0.155, 0.055]];
  const planted = trees(stay, { tones: LEAVES, kind: "far" });
  const boulevard = trees(felled, { tones: LEAVES, kind: "far", seed: 4 });
  const spots = TOWERS.map(spot);
  const grove = [];
  const kept = [PORTE, [103, 516], [-372, -366], [161, 98], [183, 172], [47, 1172], [-299, 401], [-15, -283], [672, -475], [777, -207], [560, 337], [-799, -131], [-649, 715], [561, 809]];
  for (let i = 0; grove.length < 2300 && i < 40000; i++) {
    const [x, y] = [rnd(-880, 880), rnd(-750, 1410)];
    const gx = Math.abs(((((x / 400 + 0.5) % 1) + 1) % 1) - 0.5) * 400;
    const ry = y > 0 ? y - 90 : y + 90;
    const gy = Math.abs(((((ry / 330 + 0.5) % 1) + 1) % 1) - 0.5) * 330;
    if (Math.abs(y) < 72 || gx < 32 || gy < 27) continue;
    if (spots.some(([a, b]) => { const [dx, dy] = [Math.abs(x - a), Math.abs(y - b)]; return Math.min(dx, dy) < 32 && Math.max(dx, dy) < 98; })) continue;
    if (kept.some(([a, b]) => Math.hypot(x - a, y - b) < 48)) continue;
    if (y > 700 && Math.abs(x) > 480) continue;
    if (Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2) * Math.sin(y * 0.024) < rnd(-0.9, 0.9)) continue;
    grove.push([x, y, rnd(9, 17)]);
  }
  const EYES = [[120, -262], [62, -240], [6, -222], [-62, 408], [-96, 424], [-140, 436]];
  const close = ([x, y]) => EYES.some(([a, b]) => Math.hypot(x - a, y - b) < 75);
  const beside = trees(grove.filter((g) => close(g) && !EYES.some(([a, b]) => Math.hypot(g[0] - a, g[1] - b) < 11)), { tones: [[0.12, 0.17, 0.055], [0.15, 0.20, 0.07]], seed: 14, fine: true });
  const middling = ([x, y]) => EYES.some(([a, b]) => Math.hypot(x - a, y - b) < 260);
  const mids = trees(grove.filter((g) => !close(g) && middling(g)), { tones: LEAVES, seed: 15 });
  const park = trees(grove.filter((g) => !close(g) && !middling(g)), { kind: "far", tones: [[0.12, 0.17, 0.055], [0.15, 0.20, 0.07], [0.19, 0.22, 0.085]], seed: 12 });
  scene.add(planted, boulevard);

  // --- the plan ---------------------------------------------------------------------------------------------------

  const rise = new Works();
  TOWERS.map(spot).map((c, i) => [c, i]).sort((a, b) => a[0][1] - b[0][1] || a[0][0] - b[0][0]).forEach(([c], i) => {
    const ring = cross(c, REACH);
    rise.add(i * 0.42, 2.6, (b) => {
      b.color = [0.62, 0.60, 0.55];
      b.prism(ring, 0, H);
      b.color = [0.50, 0.485, 0.45];
      b.box([...c, H], [15, 15, 5]);
    });
  });
  const glass = rise.mesh(stuff({ key: "tower", rough: 0.08, window: [2.6, H / 60, 2.34, 2.35], lit: 0.3, lamp: [2.2, 1.7, 1.0], glass: [0.075, 0.10, 0.115], gloss: 0.06 }));
  const via = new Works();
  via.now = rise.now;
  via.add(-1.2, 1.5, (b) => {
    b.color = [0.50, 0.485, 0.45];
    b.box([0, 0, 5], [2480, 40, 2]);
    for (const e of [-1, 1]) b.box([0, e * 19.7, 7], [2480, 0.6, 1.1]);
    b.color = [0.42, 0.405, 0.375];
    for (let x = -1230; x <= 1230; x += 20) for (const y of [-14, 0, 14]) b.box([x, y, 0], [1, 1.6, 5]);
  });
  const deck = via.mesh(stuff({ key: "deck", rough: 0.15, color: "if (lies && abs(vWorld.y) < 19.3 && vWorld.z < 7.2) { c = vec3(0.21, 0.205, 0.195) * (0.88 + 0.24 * vnoise(vWorld.xy * vec2(0.15, 0.9))); float a = abs(vWorld.y), l = min(min(abs(a - 3.6), abs(a - 8.2)), abs(a - 12.8)); c = mix(c, vec3(0.62), ss(0.10 + px, 0.05, l) * step(0.45, fract(vWorld.x / 9.0)) * min(1.0, 0.14 / px)); c = mix(c, vec3(0.40, 0.375, 0.32), step(a, 1.5)); }" }));
  const low = new Works();
  low.now = rise.now;
  low.add(-1.2, 1.5, (b) => {
    b.color = [0.55, 0.535, 0.49];
    b.box([0, 0, 0], [230, 170, 5]);
    for (const e of [-1, 1]) b.box([0, e * 52.5, 7], [230, 65, 3.4]);
  });
  const redent = (x, y, steps) => {
    const turns = [[1, 0], [0, 1], [1, 0], [0, -1]];
    let p = [x, y];
    for (let i = 0; i < steps; i++) {
      const [du, dv] = turns[i % 4];
      const q = [p[0] + 95 * du, p[1] + 95 * dv];
      const [a, c] = [p, q];
      if (q[0] < 905) low.add(4 + i * 0.25, 1.4, (b) => { b.color = [0.66, 0.635, 0.57]; b.box([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0], [Math.abs(c[0] - a[0]) + 16, Math.abs(c[1] - a[1]) + 16, 36]); b.color = [0.16, 0.2, 0.08]; b.box([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 36], [Math.abs(c[0] - a[0]) + 12, Math.abs(c[1] - a[1]) + 12, 0.6]); });
      p = q;
    }
  };
  for (const y of [spot([0, 4])[1] - 40, spot([0, 5])[1] - 40]) { redent(-2.2 * GAP, y, 9); redent(1.28 * GAP, y, 9); }
  const blocks = low.mesh(stuff({ key: "low", rough: 0.12, window: [5.2, 6, 4.2, 4.1], lit: 0.35, glass: [0.07, 0.085, 0.09] }));
  const autos = [];
  const shapes = car({ long: 4.3 });
  const TINT = [[0.05, 0.05, 0.055], [0.10, 0.03, 0.03], [0.05, 0.08, 0.06], [0.06, 0.07, 0.12], [0.30, 0.26, 0.18], [0.45, 0.44, 0.42]];
  const lane = (list, p, q, n, speed) => { for (let i = 0; i < n; i++) list.push({ from: p, to: q, speed: speed * rnd(0.93, 1.07), phase: (i + rnd(0, 0.6)) / n, tint: TINT[Math.floor(rnd() * 6)] }); };
  for (const [y, d] of [[-15, 1], [-10.5, 1], [-6, 1], [6, -1], [10.5, -1], [15, -1]]) lane(autos, [-d * 1240, y, 7], [d * 1240, y, 7], 24, 25);
  for (const [y, d] of [[-41, 1], [-34, 1], [34, -1], [41, -1]]) lane(autos, [-d * 1240, y, 0], [d * 1240, y, 0], 22, 13);
  for (const k of [-2, -1, 0, 1, 2]) for (const [o, d] of [[-9, -1], [-4, -1], [4, 1], [9, 1]]) for (const [a, c] of [[-760, -62], [62, 1420]]) lane(autos, [k * GAP + o, d > 0 ? a : c, 0], [k * GAP + o, d > 0 ? c : a, 0], 5, 13);
  const motors = traffic(shapes, autos, { shade: 0 });
  const wings = new Builder();
  wings.color = [0.62, 0.60, 0.54];
  wings.tube([[-7, 0, 0.5], [-3, 0, 0], [4, 0, 0], [6.2, 0, 0]], (t) => 0.4 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 8);
  for (const z of [-0.9, 2.1]) wings.box([1.6, 0, z], [3, 26, 0.18]);
  for (const y of [-11, -4.5, 4.5, 11]) for (const x of [0.6, 2.6]) wings.beam([x, y, -0.8], [x, y, 2.1], 0.14, 0.14);
  for (const y of [-4.5, 4.5]) wings.tube([[0, y, 0.6], [3.6, y, 0.6]], 0.6, 8);
  wings.box([-6.6, 0, 0.6], [1.7, 6.4, 0.15]);
  wings.box([-6.7, 0, 0.6], [1.8, 0.16, 2.6]);
  const planes = traffic(wings.geometry(), [{ from: [-1900, 930, 268], to: [2000, -260, 240], speed: 46, phase: 0.42 }, { from: [1800, -1300, 330], to: [-1500, 1300, 300], speed: 46, phase: 0.1 }], { shade: null });
  const few = strollers(90, (r) => { const [x, y] = [r(-420, 420), r(-440, -90)]; return spots.some(([a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b)) < 30) ? null : [x, y, 0]; }, { seed: 31, era: "hat", tones: DRESS.dark, stride: 60, still: 0.1 });
  const visitors = strollers(16, (r) => [PORTE[0] + r(-30, 30), PORTE[1] + r(-40, 26), 0], { seed: 5, era: "hat", tones: DRESS.dark, still: 0.8 });
  const next = group(glass, deck, blocks, park, mids, beside, motors, planes, few, visitors);
  scene.add(next);

  // --- a street of shops ------------------------------------------------------------------------------------------------

  const dress_ = new Builder();
  for (const o of near) for (const r of o.rings.slice(0, 1)) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length];
    const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (my < 215 || my > 478 || Math.abs(mx - street(my)) > 12) return;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 4) return;
    const e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const n = [e[1], -e[0]];
    if (n[0] * (street(my) - mx) < 0) return;
    const at = (u, d, z) => [p[0] + e[0] * u + n[0] * d, p[1] + e[1] * u + n[1] * d, z];
    const turn = Math.atan2(e[1], e[0]);
    for (let u = 0.4; u + 4 < l; u += 5.2) {
      const tone = [[0.62, 0.55, 0.42], [0.50, 0.12, 0.08], [0.16, 0.26, 0.17], [0.60, 0.42, 0.16], [0.30, 0.31, 0.34]][Math.floor(rnd() * 5)];
      const w = Math.min(4.4, l - u - 0.3);
      if (rnd() < 0.62) for (let k = 0; k < 8; k++) { // an awning, striped or plain
        dress_.color = k % 2 && tone[0] > 0.45 ? [0.72, 0.68, 0.58] : tone;
        const [a, c] = [u + (w * k) / 8, u + (w * (k + 1)) / 8];
        dress_.quad(at(a, 1.7, 2.5), at(c, 1.7, 2.5), at(c, 0.05, 3.35), at(a, 0.05, 3.35));
        dress_.quad(at(a, 1.7, 2.22), at(c, 1.7, 2.22), at(c, 1.7, 2.5), at(a, 1.7, 2.5));
      } else if (rnd() < 0.5) { dress_.color = tone; dress_.box(at(u + w / 2, 0.75, 4.1), [0.08, 1.3, 1.0], turn); }
      if (rnd() < 0.6) { dress_.color = [0.30, 0.20, 0.11]; dress_.box(at(u + w / 2, 0.8, 0), [w * 0.7, 1, 0.75], turn); for (let k = 0; k < 6; k++) { dress_.color = [[0.55, 0.16, 0.06], [0.20, 0.32, 0.08], [0.62, 0.45, 0.10]][k % 3]; dress_.box(at(u + w * (0.2 + 0.12 * k), 0.8, 0.75), [w * 0.1, 0.8, 0.16], turn); } }
    }
    if (rnd() < 0.7) { const u = rnd(1, l - 1); dress_.color = [0.05, 0.055, 0.05]; dress_.beam(at(u, 0, 4.6), at(u, 1.1, 4.9), 0.07, 0.07); dress_.lathe([[0.12, 0], [0.26, 0.5], [0.3, 0.55], [0, 0.8]], at(u, 1.1, 4.4), 6); }
  });
  const stalls = dress_.mesh(stuff({ key: "stall", rough: 0.15, side: T.DoubleSide }));
  const crowd = strollers(210, (r) => { const y = r(205, 492); return [street(y) + r(-4.6, 4.6), y, 0]; }, { seed: 22, era: "hat", tones: [...DRESS.dark, [0.42, 0.40, 0.36], [0.30, 0.20, 0.16]], stride: 5, still: 0.45 });
  const handcarts = traffic(cart({}), [238, 291, 322, 366, 402, 448].map((y, i) => ({ from: [street(y) + (i % 2 ? 2.9 : -2.9), y, 0], turn: i % 2 ? 1.62 : -1.5, tint: [0.35, 0.28, 0.16] })), { shade: 0 });
  const taxis = [];
  for (const [x, d] of [[-7, -1], [-2, -1], [6, 1], [11, 1]]) lane(taxis, [x, d > 0 ? -760 : 500, 0], [x, d > 0 ? 500 : -760, 0], 14, 9);
  for (const [y, d] of [[-7, 1], [6, -1]]) lane(taxis, [-d * 380, 486 + y, 0], [d * 600, 500 + y, 0], 10, 8);
  lane(taxis, [-900, -772, 0], [500, -768, 0], 18, 9);
  const cabs = traffic(shapes, taxis, { shade: 0 });
  const lamps = new Builder();
  for (let y = -740; y < 500; y += 34) for (const x of [-10, 15]) lamps.lathe([[0, -0.4], [0.4, 0], [0, 0.4]], [x, y, 4.6], 5);
  for (const o of near) { const [x, y] = o.rings[0][0]; if (rnd() < 0.4) lamps.lathe([[0, -0.35], [0.35, 0], [0, 0.35]], [x, y, 4.4], 4); }
  const gas = lamps.mesh(beacon([1, 0.72, 0.38], { night: 5, day: 0 }), { cast: false });
  const quarter = group(stalls, crowd, handcarts, cabs, gas, boulevard);
  scene.add(quarter);
  water.hide = [crowd, handcarts, cabs, motors, few, visitors, planes];
  { // from the air, only what stands by the river is reflected in it
    const banks = plan.land.flatMap((p) => p.flatMap((r) => r.flatMap((_, i) => {
      if (i % 2) return [];
      const [a, b] = [[r[i], r[i + 1]], [r[(i + 2) % r.length], r[(i + 3) % r.length]]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60) || 1;
      return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    })));
    const blocks = town.children.map((m) => {
      m.geometry.computeBoundingBox();
      const { min, max } = m.geometry.boundingBox;
      const off = Math.min(...banks.map(([x, y]) => Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.y - y, 0, y - max.y))));
      return { m, off, high: Math.min(max.z, 60), min, max };
    });
    water.skip = (e) => blocks.filter(({ off, high, min, max }) => {
      const far = Math.hypot(Math.max(e.x - min.x, max.x - e.x), Math.max(e.y - min.y, max.y - e.y));
      return off > (far * high) / (Math.max(e.z, 1) + high) + 40;
    }).map((b) => b.m);
  }

  // --- the flight -----------------------------------------------------------------------------------------------------------

  const shots = [
    [
      [0, 760, -1830, 250, 100, -400, 0, 50],
      [7, 520, -1500, 300, -40, -100, 0, 52],
      [14, 190, -1020, 330, -90, 260, 0, 54],
    ],
    [
      [14, -101, 226, 2.4, -113, 330, 7.0, 58],
      [20, -110.5, 296, 2.6, -124, 440, 10, 56],
      [26, -117.5, 366, 4.2, -126, 501, 13, 52],
    ],
    [
      [26, -900, -1420, 560, 0, 100, 0, 52],
      [32, -1010, -1240, 620, 0, 250, 0, 54],
      [38, -1130, -960, 560, 0, 260, 30, 54],
      [45, -1180, -620, 430, 0, 240, 70, 54],
      [52, -960, -300, 300, 60, 200, 80, 54],
    ],
    [
      [52, 120, -262, 5, -200, -238, 60, 58],
      [58, 62, -240, 2.2, -200, -240, 66, 60],
      [64, 6, -222, 1.9, -200, -246, 74, 62],
    ],
    [
      [64, 905, -34, 22, 400, 0, 34, 56],
      [66.5, 760, -22, 13, 260, -3, 22, 56],
      [70, 470, -10.5, 9.4, 60, -6, 20, 58],
      [75, 60, -10.5, 9.4, -400, -6, 24, 58],
    ],
    [
      [75, -62, 408, 4, -124, 501, 12, 54],
      [81, -96, 424, 2.4, -130, 501, 16, 56],
      [86, -140, 436, 3.0, -126, 520, 24, 56],
    ],
    [
      [86, 900, 520, 420, -300, 200, 0, 54],
      [92, 960, 330, 330, -500, 120, 0, 52],
      [97, 900, 170, 210, -900, 0, 40, 44],
      [104, 620, 60, 128, -3000, -100, 70, 28],
      [112, 420, 30, 104, -6000, -230, 100, 17],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => ((t > 14 && t < 26) || (t > 52 && t < 64) || (t > 75 && t < 86) ? 0.3 : 3),
    orbit: { target: [0, 250, 60], radius: [150, 3200], start: [1500, -2.3, 0.42], low: 5, fov: 50 },
    hours: [[0, 9.6], [14, 9.9], [14.1, 13.0], [26, 13.2], [26.1, 10.2], [52, 13.4], [52.1, 14.6], [64, 14.9], [64.1, 15.6], [75, 15.9], [75.1, 10.9], [86, 11.2], [86.1, 17.2], [97, 18.6], [112, 19.35]],
    declination: 14,
    haze: [[0, 9500], [26, 9500], [86, 9000], [97, 10000], [112, 13000]],
    exposure: [[0, 1.12], [14, 1.1], [14.1, 1.3], [26, 1.25], [26.1, 1.1], [64, 1.08], [86, 1.08], [97, 1.3], [112, 1.75]],
    light: { tint: 1.55, fill: 0.9 },
    each({ t, free }) {
      let k; // how much of the old city is gone, from 0 to 1
      if (free) k = 1;
      else if (t < 86) k = smooth(27, 27 + FALL, t) * 0.5 + 0.5 * Math.min(Math.max((t - 27) / FALL, 0), 1);
      else k = 1 - Math.min(Math.max((t - 88) / 6, 0), 1);
      old.value = k <= 0 ? 1e6 : 1.06 - k * 1.14;
      uGone.value = k <= 0 ? -1e5 : RECT[2] - 60 + k * (RECT[3] - RECT[2] + 200);
      const up = free ? 1e3 : t < 86 ? t - 37.4 : t < 88.2 ? (88 - t) * 6 : -9;
      rise.now.value = up;
      uPark.value = free ? 1 : t < 86 ? smooth(37, 42, t) : 1 - smooth(86.4, 88, t);
      park.scale.z = mids.scale.z = beside.scale.z = Math.max(uPark.value, 0.001);
      next.visible = uPark.value > 0.01;
      const running = free || (t > 45 && t < 86);
      motors.visible = planes.visible = running;
      few.visible = free || (t > 52 && t < 64);
      visitors.visible = free || (t > 75 && t < 86);
      quarter.visible = k < 0.02;
      water.mesh.visible = free || t < 14 || (t > 26 && t < 52) || t > 86;
      stalls.visible = crowd.visible = handcarts.visible = t < 26.1;
      gas.visible = t > 60;
      today.visible = !free && t > 86;
      const close = !free && t > 14 && t < 26;
      const mid = !free && t > 52 && t < 86;
      sky.focus.set(close ? -114 : t > 64 && t < 75 ? 300 : mid ? -60 : 0, close ? 350 : t > 64 && t < 75 ? 0 : t > 75 && t < 86 ? 500 : mid ? -200 : 250, 0);
      sky.reach = close ? 190 : mid ? 420 : 1650;
      return { shadows: (!free && t > 26 && t < 48) || (t > 86 && t < 95) };
    },
  });
}
