// The Volkshalle: the quarter that was cleared for it, the hall, and what stands there now.

import { Air, air } from "./air.js";
import { Builder, TAU, dice } from "./build.js";
import { land, raise, read, walls } from "./city.js";
import { BARE, DRESS, LAMP, T, Works, blend, boat, car, clay, egg, flight, flock, ground, group, houses, limb, person, ramp, shader, smooth, strollers, stuff, traffic, trees } from "./kit.js";
import { plainer } from "./herd.js";
import { Water } from "./water.js";

export const stops = [
  { t: 0, title: "The bend of the Spree", text: "Berlin in 1937. The houses inside the bend are the Alsen quarter, beside the Reichstag. Albert Speer was planning a capital here for the empire that Hitler expected to win." },
  { t: 12, title: "The quarter", text: "Clearing it began before the war. Speer’s office decided who lost their homes. To rehouse tenants it took flats from Berlin’s Jews, and those evictions led on to the deportations." },
  { t: 25, title: "What was to stand here", text: "Hitler had sketched the hall himself in 1925. The granite block is {base} m square and {podium} m high. The dome over it reaches {height} m." },
  { t: 38, title: "Beside it", text: "The Reichstag was to be kept, as a library. Next to the hall it would have looked like an outbuilding." },
  { t: 49, title: "St Peter’s, inside", text: "The dome is {span} m across, nearly six times the span of St Peter’s in Rome. The whole church stands inside with room above it." },
  { t: 61, title: "One room", text: "It was for 150,000 to 180,000 people, standing. The light comes from one opening at the top, 46 m wide." },
  { t: 73, title: "An optical zero", text: "Under the dome, Speer wrote, Hitler dwindled to an optical zero. Someone at the back would have been well over a hundred metres from the speaker, and would have seen the eagle." },
  { t: 85, title: "The ground", text: "In 1941 Speer’s office cast this concrete cylinder in the south of the city to test the soil. It weighs more than 12,000 tonnes and sank nineteen centimetres in two and a half years. It is still there." },
  { t: 96, title: "What was carried out", text: "Only the clearance. The granite was to come partly from quarries worked by prisoners of the concentration camps. The hall was never built, and people died for it." },
  { t: 107, title: "At right angles", text: "The offices of parliament and the Chancellery lie across the line of the avenue, on purpose. The Reichstag has a dome of glass, and the public walks about on top of the deputies." },
];

const QUARTER = [
  [[-195, -20], [-120, -20], [-120, 116], [-150, 98], [-180, 50]],
  [[-104, -20], [-14, -20], [-14, 144], [-95, 131]],
  [[14, -20], [104, -20], [104, 138], [14, 145]],
  [[120, -20], [240, -20], [236, 58], [182, 106], [120, 133]],
  [[-212, -122], [-120, -122], [-120, -36], [-200, -36]],
  [[-104, -122], [-14, -122], [-14, -36], [-104, -36]],
  [[14, -122], [104, -122], [104, -36], [14, -36]],
  [[120, -122], [258, -122], [250, -36], [120, -36]],
];
const NORTH = [[[-400, 250], [-310, 250], [-310, 330], [-400, 330]], [[-296, 262], [-190, 262], [-190, 330], [-296, 330]], [[-400, 346], [-240, 346], [-240, 420], [-400, 420]], [[70, 246], [150, 246], [150, 330], [70, 330]], [[166, 246], [240, 236], [250, 330], [166, 330]], [[110, 350], [250, 350], [250, 430], [110, 430]], [[330, 120], [420, 120], [420, 230], [352, 230]], [[266, 250], [420, 250], [420, 330], [266, 330]]];
const TEST = [-7, -4185]; // the test cylinder, in the south of the city
const shade = (c, k) => c.map((v) => v * k);

/** Houses round the four sides of a block, wall to wall, with a court behind them. */
function terrace(b, poly, rnd, { high = 19, deep = 13 } = {}) {
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uy] = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const n = Math.max(1, Math.round((L - deep) / 21));
    for (let k = 0; k < n; k++) {
      const [a, c] = [(k * (L - deep)) / n, ((k + 1) * (L - deep)) / n];
      const at = (u, v) => [p[0] + ux * u - uy * v, p[1] + uy * u + ux * v];
      raise(b, { rings: [[at(a, 0), at(c - 0.05, 0), at(c - 0.05, deep), at(a, deep)]], height: high + rnd(-1.6, 1.8), lean: 3.6, seed: rnd() }, 0, 1.1);
      if (rnd() < 0.5) raise(b, { rings: [[at(a + 2, deep), at(a + 9, deep), at(a + 9, deep + 12), at(a + 2, deep + 12)]], height: high - 4, lean: 2, seed: rnd() }, 0, 0.6);
    }
  });
}

/** The Reichstag, with the dome of 1894 or the glass one of 1999. */
function reichstag(b, now) {
  const [cx, cy] = [292, -301];
  const STONE = now ? [0.56, 0.51, 0.43] : [0.42, 0.385, 0.335];
  const at = (x, y, z = 0) => [cx + x, cy + y, z];
  b.color = STONE;
  b.box(at(0, 0), [88, 126, 6]);
  b.box(at(0, 0, 6), [84, 122, 19]);
  b.box(at(0, 0, 25), [87, 125, 1.4]);
  b.box(at(0, 0, 26.4), [84.6, 122.6, 2]);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { b.color = STONE; b.box(at(s * 38, e * 57), [20, 20, 36]); b.box(at(s * 38, e * 57, 36), [21.4, 21.4, 1.4]); b.box(at(s * 38, e * 57, 37.4), [16, 16, 3.4]); }
  for (const s of [-1, 1]) for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) > 1 || s > 0) { b.color = shade(STONE, 1.08); b.box(at(s * 42.3, i * 5.9), [1.2, 1.3, 25]); b.color = [0.06, 0.065, 0.075]; for (const [z, h] of [[7.5, 7.5], [17, 5.5]]) b.box(at(s * 42.05, i * 5.9 + 2.95, z), [0.3, 2.4, h]); }
    if (Math.abs(i) < 6) { b.color = [0.06, 0.065, 0.075]; for (const [z, h] of [[7.5, 7.5], [17, 5.5]]) b.box(at(i * 5.9, s * 61.05, z), [2.4, 0.3, h]); }
  }
  b.color = shade(STONE, 1.06); // the portico, to the west
  b.box(at(-50, 0), [18, 34, 3]);
  for (let i = 0; i < 7; i++) b.box(at(-60 - i * 1.1, 0), [2.4, 36, 3 - i * 0.42]);
  for (let i = 0; i < 6; i++) b.lathe([[1.35, 0], [1.15, 14.6], [1.7, 15.4], [1.7, 16]], at(-57, -13.5 + i * 5.4, 3), 14);
  b.box(at(-50, 0, 19), [18, 32, 3.4]);
  b.prism([at(-59, -17).slice(0, 2), at(-41, -17).slice(0, 2), at(-41, 17).slice(0, 2), at(-59, 17).slice(0, 2)], 22.4, 23);
  for (const x of [-59, -41]) { const t = [at(x, -17, 23), at(x, 17, 23), at(x, 0, 29.4)]; b.tri(...(x < -50 ? [t[1], t[0], t[2]] : t)); }
  b.quad(at(-59, -17, 23), at(-41, -17, 23), at(-41, 0, 29.4), at(-59, 0, 29.4));
  b.quad(at(-41, 17, 23), at(-59, 17, 23), at(-59, 0, 29.4), at(-41, 0, 29.4));
  if (!now) {
    b.color = STONE;
    b.box(at(0, 0, 28), [38, 34, 12]);
    b.color = [0.17, 0.20, 0.20];
    const ring = (k) => [[-17 * k, -15 * k], [17 * k, -15 * k], [17 * k, 15 * k], [-17 * k, 15 * k]];
    const hs = [[1, 40], [0.97, 46], [0.86, 52], [0.66, 57], [0.40, 61], [0.20, 63]];
    for (let i = 0; i + 1 < hs.length; i++) for (let k = 0; k < 4; k++) { const [p, q] = [ring(hs[i][0]), ring(hs[i + 1][0])]; const j = (k + 1) % 4; b.quad(at(...p[k], hs[i][1]), at(...p[j], hs[i][1]), at(...q[j], hs[i + 1][1]), at(...q[k], hs[i + 1][1])); }
    b.color = [0.50, 0.36, 0.13];
    for (let i = 0; i + 1 < hs.length; i++) for (let k = 0; k < 4; k++) b.beam(at(...ring(hs[i][0])[k], hs[i][1]), at(...ring(hs[i + 1][0])[k], hs[i + 1][1]), 0.8, 0.8);
    b.lathe([[4, 62], [4, 68], [4.8, 68.4], [1, 72], [0, 75]], at(0, 0), 10);
  }
}

function gate(b) { // the Brandenburg Gate
  const [x, y] = [401, -559];
  b.color = [0.55, 0.49, 0.38];
  for (let i = 0; i < 6; i++) { const v = y + [-14.6, -8.8, -3.2, 3.2, 8.8, 14.6][i]; b.box([x, v, 0], [9, 1.6, 14.6]); for (const e of [-1, 1]) b.lathe([[1, 0], [0.8, 12.6], [1.1, 13.4], [1.1, 14.6]], [x + e * 5, v, 0], 12); }
  b.box([x, y, 14.6], [12.4, 32, 3]);
  b.box([x, y, 17.6], [9, 26, 3]);
  for (const e of [-1, 1]) { b.box([x, y + e * 24, 0], [10, 14, 7.6]); b.box([x, y + e * 24, 7.6], [11, 15, 1]); }
  b.color = [0.20, 0.30, 0.26];
  b.box([x, y, 20.6], [2, 4, 3]);
  b.box([x, y, 23.6], [1, 1, 2.4]);
}

function victory(b, [x, y], drums = 3) { // the Victory Column, before and after it was moved
  b.color = [0.42, 0.24, 0.17];
  b.box([x, y, 0], [19, 19, 7]);
  b.color = [0.55, 0.48, 0.38];
  b.lathe([[7.8, 7], [7.8, 13], [8.4, 13], [8.4, 14], [3.4, 14]], [x, y, 0], 24);
  for (let i = 0; i < drums; i++) { b.color = [0.55, 0.48, 0.38]; b.lathe([[3.3 - i * 0.2, 14 + i * 7.4], [3.2 - i * 0.2, 21 + i * 7.4], [3.7 - i * 0.2, 21.2 + i * 7.4], [3.7 - i * 0.2, 21.4 + i * 7.4]], [x, y, 0], 20); }
  const z = 14 + drums * 7.4;
  b.lathe([[3.8, z], [3.8, z + 2], [0, z + 2]], [x, y, 0], 16);
  b.color = [0.72, 0.47, 0.13];
  b.lathe([[1.9, 0], [1.1, 4], [1.2, 6.4], [0.5, 7.2], [0.65, 8], [0, 8.7]], [x, y, z + 2], 10);
  for (const s of [-1, 1]) b.quad([x, y + s * 0.6, z + 7], [x - 1.6, y + s * 3.6, z + 9.4], [x - 1.2, y + s * 3.0, z + 5], [x, y + s * 0.8, z + 5]);
}

function peters(b, [x, y]) { // St Peter's in Rome, front to the south
  const at = (u, v, z = 0) => [x + u, y + v, z];
  const TRAV = [0.66, 0.59, 0.47];
  const LEAD = [0.34, 0.37, 0.38];
  b.color = TRAV;
  b.box(at(0, -92), [115, 14, 40]);
  b.box(at(0, -92, 40), [117, 16, 1.4]);
  b.box(at(0, -92, 41.4), [115, 14, 6]);
  for (let i = -5; i <= 5; i++) { if (!i) continue; const u = Math.sign(i) * (6 + (Math.abs(i) - 1) * 11.6); b.lathe([[1.5, 0], [1.25, 24], [2, 26.6], [2, 28]], at(u, -99.6, 3), 14); b.color = [0.10, 0.09, 0.08]; b.box(at(u + 5.6 * Math.sign(i), -98.9, 4), [4.6, 0.6, 12]); b.box(at(u + 5.6 * Math.sign(i), -98.9, 20), [3.4, 0.6, 8]); b.color = TRAV; }
  b.box(at(0, -100, 31), [100, 5, 5]);
  b.box(at(0, 0), [62, 180, 40]);
  b.box(at(0, 40), [136, 48, 40]);
  b.lathe([[24, 0], [24, 40], [0, 40]], at(0, 90), 24);
  for (const s of [-1, 1]) b.lathe([[24, 0], [24, 40], [0, 40]], at(s * 68, 40), 24);
  b.color = LEAD;
  const roof = (u, v, dx, dy) => { const along = dy > dx; const [a, c] = [dx / 2, dy / 2]; const p = along ? [[-a, -c], [a, -c], [a, c], [-a, c]] : [[-a, -c], [a, -c], [a, c], [-a, c]]; const r = along ? [[0, -c], [0, c]] : [[-a, 0], [a, 0]]; const P = p.map((q) => at(u + q[0], v + q[1], 40)); const R = r.map((q) => at(u + q[0], v + q[1], 47)); if (along) { b.quad(P[1], P[2], R[1], R[0]); b.quad(P[3], P[0], R[0], R[1]); b.tri(P[0], P[1], R[0]); b.tri(P[2], P[3], R[1]); } else { b.quad(P[0], P[1], R[1], R[0]); b.quad(P[2], P[3], R[0], R[1]); b.tri(P[1], P[2], R[1]); b.tri(P[3], P[0], R[0]); } };
  roof(0, 0, 58, 176);
  roof(0, 40, 132, 44);
  b.color = TRAV;
  b.lathe([[28, 44], [28, 52], [24, 52], [24, 73], [25.6, 73], [25.6, 76]], at(0, 40), 48);
  for (let i = 0; i < 16; i++) { const a = (TAU * i) / 16; b.color = TRAV; b.box(at(25 * Math.cos(a), 40 + 25 * Math.sin(a), 52), [4, 2.6, 21], a); const e = a + TAU / 32; b.color = [0.10, 0.09, 0.08]; b.box(at(23.9 * Math.cos(e), 40 + 23.9 * Math.sin(e), 56), [0.6, 3, 11], e); }
  b.color = LEAD;
  b.lathe([[24, 76], [23.6, 82], [22, 90], [18.4, 99], [13, 107], [6.4, 113]], at(0, 40), 48);
  b.color = shade(TRAV, 1.05);
  for (let i = 0; i < 16; i++) { const a = (TAU * i) / 16; const pr = [[24, 76], [23.6, 82], [22, 90], [18.4, 99], [13, 107], [6.4, 113]]; for (let k = 0; k + 1 < pr.length; k++) b.beam(at(pr[k][0] * Math.cos(a), 40 + pr[k][0] * Math.sin(a), pr[k][1]), at(pr[k + 1][0] * Math.cos(a), 40 + pr[k + 1][0] * Math.sin(a), pr[k + 1][1]), 1.2, 1); }
  b.lathe([[6.4, 113], [4.6, 113.4], [4.6, 122], [5.6, 122.4], [1.2, 129], [1.2, 131], [0, 132.4]], at(0, 40), 16);
  b.box(at(0, 40, 131), [0.5, 0.5, 5.6]);
  b.box(at(0, 40, 134), [2.6, 0.5, 0.5]);
  for (const s of [-1, 1]) { b.color = TRAV; b.lathe([[7, 40], [7, 50], [6.6, 50]], at(s * 25, 8), 12); b.color = LEAD; b.lathe([[7, 50], [5, 56], [1.4, 59], [1.2, 62], [0, 63]], at(s * 25, 8), 12); }
}

export async function make({ facts, load, stage }) {
  const f = facts.volkshalle;
  const { height: H, span: SPAN, base: BASE, podium: PODIUM } = f.size;
  const { tiers: TIERS, inside: INSIDE, outside: OUTSIDE, shoulder: SHOULDER } = f.shape;
  const R = SPAN / 2;
  const TOP = INSIDE.at(-1); // the opening: radius and height
  const plan = await load("berlin.json");
  stage.camera.far = 22000;
  const scene = new T.Scene();
  const sky = new Air(scene, { ground: [0.33, 0.31, 0.27], shadow: 1200, map: 3072 });
  const rnd = dice(1937);
  const uSnow = { value: 0 };
  const winter = { uniforms: { uSnow }, head: "uniform float uSnow;", snow: "uSnow" };
  const mid = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
  const inPoly = (x, y, p) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };

  // --- Berlin -----------------------------------------------------------------------------------------------

  const PAINT = [[0.60, 0.53, 0.41], [0.54, 0.47, 0.36], [0.64, 0.59, 0.48], [0.48, 0.41, 0.33], [0.57, 0.52, 0.43], [0.46, 0.27, 0.19], [0.62, 0.55, 0.42], [0.50, 0.46, 0.40]];
  const facade = () => walls({ paint: PAINT, facade: [2.6, 3.7, 0.42, 0.60], litShare: 0.3, snow: uSnow, roof: [0.17, 0.155, 0.145], cap: "if (fract(vAux.z * 57.0) < 0.45) c = mix(c, vec3(0.31, 0.15, 0.095) * (0.8 + 0.4 * n), 1.0 - 0.85 * snow);" });
  const town = new Builder();
  for (const o of read(plan)) {
    const [x, y] = mid(o.rings[0]);
    if (Math.hypot(x - 201, y + 351) < 14 || (Math.abs(x - 10) < 60 && y > -560 && y < -400) || (x < -290 && x > -560 && y < -200 && y > -430)) continue; // later buildings on the squares and in the park
    raise(town, o, 0, 0.9);
  }
  const old = new Builder();
  for (const p of QUARTER) terrace(old, p, rnd);
  const rest = new Builder();
  for (const p of NORTH) terrace(rest, p, rnd, { high: 17 });
  const quarter = old.mesh(facade());
  const north = rest.mesh(facade());
  scene.add(town.mesh(facade()), quarter, north);

  const stone = () => stuff({ key: "public", ...winter, rough: 0.18, grime: 0.15, course: [2.2, 0.9, 0.16] });
  const fixed = new Builder();
  gate(fixed);
  for (const [x, y, s] of plan.churches) {
    const w = s * 0.7;
    fixed.color = [0.44, 0.24, 0.165];
    fixed.box([x, y, 0], [w * 1.5, w * 0.8, w * 0.62]);
    fixed.box([x - w * 0.9, y, 0], [w * 0.36, w * 0.36, w * 1.5]);
    fixed.color = [0.19, 0.30, 0.25];
    fixed.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x - w * 0.9 + u * w * 0.19, y + v * w * 0.19]), w * 1.5, w * 2.5, { top: 0.04, about: [x - w * 0.9, y] });
    fixed.color = [0.24, 0.15, 0.11];
    houses(fixed, [[x, y, w * 0.62, 0, w * 1.5, w * 0.8, 0.1, [0.44, 0.24, 0.165], [0.24, 0.14, 0.10]]], { chimney: null });
  }
  scene.add(fixed.mesh(stone()));
  const then = new Builder();
  reichstag(then, false);
  const parliament = then.mesh(stone());
  scene.add(parliament);
  const square = new Builder();
  victory(square, [62, -301]);
  square.color = [0.58, 0.52, 0.42]; // the Kroll Opera, across the square
  square.box([-160, -301, 0], [70, 96, 18]);
  square.box([-168, -301, 18], [40, 50, 9]);
  square.box([-120, -301, 0], [14, 60, 12]);
  square.color = [0.20, 0.17, 0.15];
  square.box([-160, -301, 18], [66, 92, 1.4]);
  const before = square.mesh(stone());
  scene.add(before);

  // the ground
  const uTime = { value: 0 }; // 0: the old quarter, 1: the plan, 2: cleared, 3: now
  const uTest = { value: 0 };
  const grounds = { uSnow, uTime, uTest };
  const gHead = "uniform float uSnow, uTime, uTest;";
  const box2 = (x0, y0, x1, y1) => `(step(${x0}.0, w.x) * step(w.x, ${x1}.0) * step(${y0}.0, w.y) * step(w.y, ${y1}.0))`;
  const dirt = /* glsl */ `
    c = mix(vec3(0.19, 0.185, 0.175), vec3(0.27, 0.255, 0.23), vnoise(w * 0.07)) * (0.82 + 0.36 * vnoise(w * 1.1));
    { float away = ss(1850.0, 2150.0, length(w - vec2(0.0, -300.0))); vec3 roofs = mix(vec3(0.27, 0.225, 0.18), vec3(0.18, 0.165, 0.155), ss(0.4, 0.6, vnoise(w * 0.02))) * (0.75 + 0.5 * fbm(w * 0.05)); roofs = mix(roofs, vec3(0.095, 0.13, 0.06), ss(0.54, 0.64, fbm(w * 0.0011 + 14.0))); c = mix(c, roofs, away); }
    vec3 grass = mix(vec3(0.115, 0.16, 0.055), vec3(0.17, 0.20, 0.075), fbm(w * 0.03)) * (0.86 + 0.28 * vnoise(w * 0.6)), sand_ = vec3(0.40, 0.355, 0.27) * (0.9 + 0.2 * vnoise(w * 0.5));
    float bend = ${box2(-235, -205, 285, 172)}, plaza = ${box2(-105, -395, 232, -205)};
    if (uTime < 0.5) { /* gardens on the Königsplatz */
      vec2 q = abs(w - vec2(62.0, -301.0)); float bed = step(12.0, min(q.x, q.y)) * step(q.x, 118.0) * step(q.y, 80.0) * ss(34.0, 35.0, length(q)); c = mix(c, mix(sand_, grass, bed), plaza);
    } else if (uTime < 1.5) { /* the paved square before the hall */
      vec3 sett = flags(w, px, 4.0) * 1.05; vec2 g = abs(fract(w / 24.0) - 0.5) * 24.0; sett *= 1.0 - 0.18 * ss(11.2, 11.6, max(g.x, g.y)); c = mix(c, sett, max(${box2(-300, -520, 360, 176)}, step(abs(w.x), 60.0) * step(w.y, -500.0) * step(-1900.0, w.y)));
    } else if (uTime < 2.5) { /* cleared */
      vec3 mud = mix(vec3(0.285, 0.225, 0.16), vec3(0.20, 0.155, 0.11), fbm(w * 0.05)) * (0.75 + 0.5 * vnoise(w * 0.9)); mud = mix(mud, vec3(0.36, 0.22, 0.16), ss(0.62, 0.74, vnoise(w * 0.35)) * 0.7);
      float street = max(ss(12.0, 11.0, abs(w.x)), max(ss(8.0, 7.0, abs(w.y + 28.0)), ss(8.0, 7.0, abs(abs(w.x) - 112.0)))); c = mix(c, mix(mud, vec3(0.20, 0.195, 0.185) * (0.8 + 0.4 * vnoise(w)), street * 0.8), max(bend, plaza));
    } else { /* lawns, and paths */
      float path_ = max(max(ss(5.0, 4.4, abs(w.y + 72.0)), ss(4.0, 3.4, abs(w.y + 186.0))), ss(3.4, 2.8, abs(abs(w.x - 60.0) - 34.0) * step(w.y, -186.0) + 20.0 * step(-186.0, w.y))); c = mix(c, mix(grass, sand_ * 1.05, path_), max(bend, plaza)); float drive = ${box2(-76, -178, 107, -78)}; c = mix(c, mix(vec3(0.42, 0.41, 0.39), grass, step(0.55, fract(w.x / 46.0)) * step(abs(w.y + 128.0), 36.0)), drive);
    }
    float white = uSnow * ss(0.20, 0.50, fbm(w * 0.05) * 0.8 + 0.25 * vnoise(w * 0.7)); c = mix(c, vec3(0.70, 0.735, 0.79) * (0.9 + 0.12 * vnoise(w * 0.3)), white * 0.92);`;
  const section = `(abs(w.x - ${(TEST[0]).toFixed(1)}) < 17.0 && w.y > ${(TEST[1] - 22).toFixed(1)} && w.y < ${(TEST[1]).toFixed(1)})`;
  const soil = ground({ key: "berlin", land: ["flags"], size: 1, uniforms: grounds, head: gHead, color: dirt }).material;
  const floor_ = ground({ key: "further", land: ["flags"], size: 20000, z: -0.1, uniforms: grounds, head: gHead, hole: `length(w - vec2(0.0, -300.0)) < 1980.0 || (uTest > 0.5 && length(w - vec2(${TEST})) < 134.0)`, color: dirt });
  const quays = land(plan, soil, { top: 0, foot: -6 });
  quays.receiveShadow = true;
  scene.add(floor_, quays);
  const lawn = new Builder();
  const planted = [];
  for (const rings of plan.green) {
    const [outer, ...holes] = rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]));
    if (outer.length < 3) continue;
    const c = mid(outer);
    if (Math.hypot(...c) < 330 || (c[1] > -420 && c[1] < 430 && Math.abs(c[0]) < 430)) continue;
    lawn.flat(outer, holes, (q) => [...q, 0.12], [0, 0, 1]);
    const [x0, x1, y0, y1] = [Math.min(...outer.map((p) => p[0])), Math.max(...outer.map((p) => p[0])), Math.min(...outer.map((p) => p[1])), Math.max(...outer.map((p) => p[1]))];
    for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 150; i++) { const [x, y] = [rnd(x0, x1), rnd(y0, y1)]; if (Math.abs(x) > 45 && !(Math.abs(y + 575 + (x - 400) * -0.09) < 34) && !(Math.hypot(x + 1472, y + 755) < 90) && inPoly(x, y, outer) && !holes.some((h) => inPoly(x, y, h))) planted.push([x, y, rnd(10, 18)]); }
  }
  for (let i = 0; i < 1500; i++) { const [x, y] = [rnd(-1300, 380), rnd(-900, -430)]; if (Math.abs(x) > 45 && !(Math.abs(y + 575 + (x - 400) * -0.09) < 34)) planted.push([x, y, rnd(10, 18)]); }
  const grassy = ground({ key: "lawn", land: ["meadow"], size: 1, uniforms: { uSnow }, head: "uniform float uSnow;", color: "c = mix(vec3(0.10, 0.14, 0.05), vec3(0.15, 0.18, 0.07), vnoise(w * 0.05)) * (0.85 + 0.3 * vnoise(w * 0.5)); c = mix(c, vec3(0.74, 0.77, 0.82), uSnow * (0.75 + 0.25 * vnoise(w * 0.2)));" }).material;
  lawn.quad([-600, -432, 0.1], [-306, -432, 0.1], [-306, -228, 0.1], [-600, -228, 0.1]);
  for (let i = 0; i < 520; i++) { const [x, y] = [rnd(-596, -310), rnd(-430, -232)]; if (Math.abs(y + 330) > 7 && Math.abs(x + 440) > 7) planted.push([x, y, rnd(9, 16)]); }
  const grass = new T.Mesh(lawn.geometry(), grassy);
  grass.receiveShadow = true;
  const LEAF = [[0.105, 0.15, 0.045], [0.135, 0.175, 0.055], [0.085, 0.125, 0.04]];
  const twig = new Builder();
  twig.color = [0.10, 0.085, 0.075];
  twig.beam([0, 0, 0], [0, 0, 0.55], 0.035, 0.035);
  for (let i = 0; i < 9; i++) { const [a, h] = [i * 2.4, 0.22 + 0.05 * i]; const l = 0.42 - 0.025 * i; twig.beam([0, 0, h], [l * 0.7 * Math.cos(a), l * 0.7 * Math.sin(a), h + l * 0.85], 0.014, 0.014); }
  const wood = trees(planted, { kind: "far", tones: LEAF });
  const street = [];
  for (const [x, y] of [[62, -301]]) for (let i = 0; i < 90; i++) { const a = rnd(0, TAU); const [u, v] = [x + 112 * Math.cos(a) * rnd(0.55, 1), y + 78 * Math.sin(a) * rnd(0.55, 1)]; if (Math.min(Math.abs(u - x), Math.abs(v - y)) > 14) street.push([u, v, rnd(7, 11)]); }
  for (let x = -190; x < 240; x += 13) for (const y of [-133, -28]) if (Math.abs(x) > 16) street.push([x, y, rnd(6, 9)]);
  const avenue = trees(street, { kind: "round", tones: LEAF });
  const bare = flock(twig.geometry(), stuff({ key: "twigs" }), planted.map(([x, y, h]) => [x, y, 0, x, h, h]));
  scene.add(grass, wood, avenue, bare);
  const water = new Water({ size: 5000, height: -3.4, swell: 0.4, deep: [0.024, 0.034, 0.028] });
  scene.add(water.mesh);
  const barge = boat({ long: 34, sail: false });
  const boats = traffic(barge, [[[-660, -245], [-420, -150]], [[-300, -75], [-212, 60]], [[60, 192], [170, 172]], [[270, 60], [306, -80]], [[420, -205], [640, -225]]].map(([p, q], i) => ({ from: [...p, -3.4], to: [...q, -3.4], speed: 1.6, back: false, phase: 0.2 * i, tint: [0.30, 0.25, 0.20] })), { shade: null });
  scene.add(boats);
  const unit = new Builder();
  unit.color = [1, 1, 1];
  unit.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0, 0.82);
  unit.color = [0.55, 0.38, 0.30];
  unit.prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], 0.82, 1, { top: 0.78 });
  const blocks = [];
  for (let i = 0; blocks.length < 5200 && i < 30000; i++) { const [a, r] = [rnd(0, TAU), 1830 + 4300 * rnd() ** 1.4]; const [x, y] = [r * Math.cos(a), -300 + r * Math.sin(a)]; if (Math.hypot(x - TEST[0], y - TEST[1]) < 150 || (x < -1300 && y < -400 && y > -1300)) continue; const cell = Math.floor(x / 500) * 7 + Math.floor(y / 500) * 13; blocks.push([x, y, 0, ((cell * 0.618) % 1) * 1.57, rnd(26, 70), rnd(16, 22)]); }
  const beyond = flock(unit.geometry(), stuff({ key: "beyond", ...winter, rough: 0.2, window: [3, 3.6, 1.1, 2.0], lit: 0.25 }), blocks, () => shade(PAINT[Math.floor(rnd() * 8)], rnd(0.75, 1)));
  beyond.castShadow = false;
  scene.add(beyond);
  const motor = [];
  for (const [p, q] of [[[-700, -470], [380, -566]], [[380, -572], [-700, -476]], [[-104, -139], [230, -139]], [[230, -143], [-104, -143]], [[4, -122], [4, 150]], [[-4, 150], [-4, -122]]]) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let i = 0; i < L / 55; i++) motor.push({ from: [...p, 0], to: [...q, 0], speed: 10, phase: (i + rnd(0, 0.6)) / (L / 55), tint: [[0.05, 0.05, 0.055], [0.10, 0.13, 0.18], [0.28, 0.07, 0.05], [0.36, 0.33, 0.26]][Math.floor(rnd() * 4)] }); }
  const cars = traffic(car({ long: 4.4 }), motor, { shade: 0 });
  const folk = strollers(260, (r) => { const a = r(); return a < 0.5 ? [r(-14, 14) || 1, r(-130, 140), 0] : a < 0.75 ? [r(-190, 230), -28 + r(-6, 6), 0] : [r(-50, 180), r(-370, -230), 0]; }, { seed: 5, era: "hat", tones: DRESS.dark, stride: 16 });
  scene.add(cars, folk);

  // --- the hall from outside -------------------------------------------------------------------------------------------

  const hall = new Works();
  const GRANITE = [0.60, 0.565, 0.50];
  const TRIM = [0.67, 0.635, 0.57];
  const COPPER = [0.27, 0.42, 0.36];
  const D = BASE / 2;
  const block = (b) => {
    b.color = GRANITE;
    b.box([0, 0, 0], [BASE, BASE, PODIUM]);
    b.color = TRIM;
    b.box([0, 0, 0], [BASE + 5, BASE + 5, 7]);
    b.box([0, 0, PODIUM - 5], [BASE + 5, BASE + 5, 5]);
    b.box([0, 0, PODIUM - 11], [BASE + 1.6, BASE + 1.6, 2]);
    for (let s = 0; s < 4; s++) {
      const [c, n] = [Math.cos((s * TAU) / 4), Math.sin((s * TAU) / 4)];
      const at = (u, o, z) => [c * (D + o) - n * u, n * (D + o) + c * u, z];
      const turn = (s * TAU) / 4;
      for (let i = -12; i <= 12; i++) {
        const u = i * 10.6;
        if (s === 3 && Math.abs(u) < 118) continue;
        b.color = TRIM; b.box(at(u - 5.3, 0.8, 9), [2, 3, PODIUM - 20], turn);
        b.color = [0.055, 0.06, 0.07]; b.box(at(u, 0.05, 14), [0.3, 3.6, 34], turn);
        b.box(at(u, 0.05, 52), [0.3, 3.6, 6], turn);
      }
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const [x, y] = [sx * (D - 11), sy * (D - 11)]; b.color = GRANITE; b.box([x, y, 0], [28, 28, 82]); b.color = TRIM; b.box([x, y, 78], [31, 31, 4]); b.box([x, y, 82], [13, 9, 7]); }
    const y = -D;
    b.color = GRANITE; // the portico
    b.box([0, y - 5, 41], [224, 10, 19]);
    for (const s of [-1, 1]) b.box([s * 101, y - 5, 0], [22, 10, 41]);
    b.color = TRIM; b.box([0, y - 5, 56], [228, 13, 4]);
    b.color = [0.10, 0.095, 0.09]; b.box([0, y - 0.2, 6], [180, 0.6, 35]);
    for (let i = 0; i < 18; i++) { b.color = TRIM; b.lathe([[1.9, 0], [1.9, 0.8], [1.6, 1.4], [1.45, 27], [2.1, 28.4], [2.1, 30]], [-85 + 10 * i, y - 12.5, 6], 16); }
    b.color = TRIM; b.box([0, y - 12, 36], [188, 9, 5]);
    for (let i = 0; i < 12; i++) b.box([0, y - 10 - (i * 1.1) / 2, 0], [196, 12 + i * 1.1, 6 - i * 0.5]);
    for (const sx of [-1, 1]) {
      const cx = sx * (D + 30);
      b.color = GRANITE; b.box([cx, 0, 0], [54, 88, 44]); b.color = TRIM; b.box([cx, 0, 44], [60, 96, 4]); b.box([sx * (D + 24), 0, 48], [48, 60, 9]);
      for (let i = 0; i < 9; i++) { b.box([cx + sx * 28.5, -44 + i * 11, 0], [3, 3, 44]); for (const e of [-1, 1]) if (i < 6) b.box([cx - 25 + i * 10, e * 46, 0], [3, 3, 44]); }
      for (const [dx, h] of [[9, 3], [7, 5]]) b.box([sx * 104, y - 24, 0], [dx, dx, h + 3]);
    }
  };
  hall.add(0, 1.6, block);
  hall.add(1.5, 1.2, (b) => {
    b.color = GRANITE;
    b.lathe([[SHOULDER, 72], [SHOULDER, 77], [145.5, 77], [145.5, 97], [OUTSIDE[0][0], 98.5]], [0, 0, 0], 120);
    b.color = TRIM;
    b.lathe([[145.6, 95], [151, 95], [151, 98], [145.6, 98]], [0, 0, 0], 120);
    for (let i = 0; i < 100; i++) { const a = (TAU * (i + 0.5)) / 100; b.color = TRIM; b.lathe([[1.5, 0], [1.3, 17], [1.7, 18]], [149 * Math.cos(a), 149 * Math.sin(a), 77], 8); const e = (TAU * i) / 100; b.color = [0.05, 0.055, 0.065]; b.box([145.4 * Math.cos(e), 145.4 * Math.sin(e), 80], [0.4, 3.4, 12], e); }
  }, { foot: 74 });
  hall.add(2.5, 1.9, (b) => {
    b.color = COPPER;
    b.lathe(OUTSIDE, [0, 0, 0], 144);
    b.color = shade(COPPER, 1.12);
    for (let i = 0; i < 96; i++) { const a = (TAU * i) / 96; const at = ([r, z], o) => [(r + o) * Math.cos(a), (r + o) * Math.sin(a), z + o * 0.4]; const wide = i % 2 ? 0.7 : 1.7; for (let k = 0; k + 2 < OUTSIDE.length; k++) b.beam(at(OUTSIDE[k], 0.1), at(OUTSIDE[k + 1], 0.1), wide, wide * 0.9); }
    for (const k of [6, 12]) { const [r, z] = OUTSIDE[k]; b.lathe([[r - 1, z - 0.6], [r + 0.9, z - 0.3], [r + 0.6, z + 0.9], [r - 2, z + 1.2]], [0, 0, 0], 120); }
  }, { foot: 98 });
  hall.add(4.2, 0.8, (b) => { // the lantern, and the eagle on its globe
    b.color = TRIM;
    b.lathe([[31, 233], [31, 240], [23, 240]], [0, 0, 0], 64);
    b.color = [0.06, 0.07, 0.08];
    b.lathe([[18.5, 240], [18.5, 262]], [0, 0, 0], 48);
    b.color = TRIM;
    for (let i = 0; i < 24; i++) { const a = (TAU * i) / 24; b.lathe([[1.4, 0], [1.2, 21]], [22 * Math.cos(a), 22 * Math.sin(a), 240.5], 10); }
    b.color = COPPER;
    b.lathe([[18, 262], [25, 262], [25, 266], [20, 269], [6, 274], [6, 276], [0, 276]], [0, 0, 0], 48);
    b.color = [0.55, 0.38, 0.13];
    b.lathe([[0.5, 276], [3.4, 278], [4, 280], [3, 282.6], [0, 283.4]], [0, 0, 0], 20);
  }, { foot: 236 });
  const outside = hall.mesh(stuff({ key: "granite", ...winter, rough: 0.12, course: [4.2, 1.9, 0.14], grain: 0.2, color: "if (c.g > c.r * 1.25) { c = mix(c, vec3(0.19, 0.31, 0.27), 0.5 * ss(0.45, 0.7, fbm(vWorld.xz * 0.03 + vWorld.y * 0.02))); }" }));
  scene.add(outside);
  /** An eagle with its wings half open, facing -y, about ten units high. */
  const eagle = (b, [x, y, z], k, tone) => {
    const parts = [limb([0, 0, 3.2], [0, -0.2, 7], 1.5, 1.2, [1, 0.75, 1]), limb([0, -0.2, 7], [0, -0.7, 8.8], 0.9, 0.7), egg([0, -1.0, 9.3], [0.72, 0.95, 0.75]), limb([0, -1.7, 9.2], [0, -2.5, 8.7], 0.36, 0.1), limb([0, 0.3, 3.4], [0, 0.6, 0.4], 1.0, 0.5, [1.2, 0.5, 1]), limb([-0.8, -0.2, 3.2], [-0.9, -0.5, 0.6], 0.55, 0.4), limb([0.8, -0.2, 3.2], [0.9, -0.5, 0.6], 0.55, 0.4)];
    for (const s of [-1, 1]) { parts.push(limb([s * 1.0, 0.2, 7.2], [s * 4.6, 0.3, 9.2], 0.9, 0.6, [1, 0.6, 1])); for (let i = 0; i < 6; i++) parts.push(limb([s * (1.5 + i * 0.62), 0.35, 7.4 + i * 0.32], [s * (2.0 + i * 0.95), 0.5, 1.6 + i * 0.75], 0.55, 0.26, [1, 0.5, 1])); }
    const n = b.p.length;
    b.color = tone;
    clay(b, (u, v, w) => parts.reduce((d, g) => blend(d, g(u, v, w), 0.35), 1e3), [-8.4, -3, -0.4], [8.4, 2.4, 10.6], 0.22);
    for (let i = n; i < b.p.length; i += 3) { b.p[i] = b.p[i] * k + x; b.p[i + 1] = b.p[i + 1] * k + y; b.p[i + 2] = b.p[i + 2] * k + z; }
  };
  const crest = new Builder();
  eagle(crest, [0, 0, 283], (H - 283) / 10.2, [0.30, 0.33, 0.29]);
  const bird = crest.mesh(stuff({ key: "bird", rough: 0.1 }));
  const giants = flock(person("robe"), stuff({ key: "giant", ...winter, rough: 0.1 }), [-1, 1].map((s) => [s * 104, -D - 24, 8, -Math.PI / 2, 7.4]), () => [0.50, 0.46, 0.38]);
  const orbs = new Builder();
  orbs.color = [0.50, 0.38, 0.16];
  for (const s of [-1, 1]) orbs.lathe(Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 10; return [3 * Math.cos(a), 23.2 + 3 * Math.sin(a)]; }), [s * 104, -D - 24, 0], 20);
  const balls = orbs.mesh(stuff({ key: "orb", gloss: 0.1 }));
  const visitors = strollers(900, (r) => [r(-280, 340), -190 - 330 * r() ** 1.4, 0], { seed: 8, era: "hat", tones: [...DRESS.dark, ...DRESS.bright], stride: 22 });
  scene.add(bird, giants, balls, visitors);

  // --- inside, and cut in half -------------------------------------------------------------------------------------------------

  const LIGHT = /* glsl */ `{ vec3 p = vWorld; vec3 to = vec3(0.0, 0.0, ${TOP[1].toFixed(1)}) - p; float d2 = dot(to, to); vec3 td = to / sqrt(d2);
      float sky_ = max(dot(worldN, td), 0.0) * abs(td.z) * 15000.0 / (d2 + 900.0);
      vec2 at_ = p.xy + uSun.xy * (${TOP[1].toFixed(1)} - p.z) / max(uSun.z, 0.05); float spot = ss(${(TOP[0] + 1.2).toFixed(1)}, ${(TOP[0] - 1.6).toFixed(1)}, length(at_)) * step(p.z, ${TOP[1].toFixed(1)}) * step(0.05, uSun.z);
      float up_ = 0.5 + 0.5 * worldN.z, low_ = 0.5 - 0.5 * worldN.z;
      vec3 e = vec3(0.80, 0.90, 1.0) * sky_ * 1.4 + vec3(1.0, 0.90, 0.74) * (0.105 + 0.05 * up_ + 0.10 * low_ * exp(-p.z / 120.0)) + vec3(1.0, 0.86, 0.62) * spot * max(dot(worldN, uSun), 0.0) * 2.0 * uBeam;
      e += vec3(1.0, 0.78, 0.45) * 0.55 * exp(-length(p - vec3(0.0, 118.0, 52.0)) / 26.0);
      outgoingLight = diffuseColor.rgb * e; }`;
  const uBeam = { value: 1 };
  const indoor = { uniforms: { uBeam }, head: "uniform float uBeam;", glow: LIGHT };
  const shell = (from, to) => {
    const b = new Builder();
    const o = { from, to, flip: -1 };
    const n = Math.round((144 * (to - from)) / TAU);
    b.color = [0.22, 0.20, 0.18];
    b.lathe(TIERS.slice(0, 2), [0, 0, 0], n, o);
    b.color = [0.52, 0.48, 0.41];
    b.lathe(TIERS.slice(1, 10), [0, 0, 0], n, o);
    b.color = [0.17, 0.15, 0.135];
    b.lathe([[140, 30], [140, 56], [R + 1, 56]], [0, 0, 0], n, o);
    b.color = [0.58, 0.54, 0.46];
    b.lathe([[R + 10, 56], [R, 56], INSIDE[0]], [0, 0, 0], n, o);
    b.color = [0.50, 0.465, 0.40];
    b.lathe(INSIDE, [0, 0, 0], n, o);
    b.color = [0.56, 0.52, 0.45];
    b.lathe([TOP, [TOP[0], 241]], [0, 0, 0], n, o);
    const inRange = (a) => a > from - 0.01 && a < to + 0.01;
    for (let i = 0; i < 100; i++) { // the pillars before the gallery
      const a = (TAU * (i + 0.5)) / 100;
      if (!inRange(a)) continue;
      b.color = [0.62, 0.58, 0.50];
      b.box([128 * Math.cos(a), 128 * Math.sin(a), 30], [3, 3, 26], a);
      b.box([124.6 * Math.cos(a), 124.6 * Math.sin(a), 60], [1.2, 2.6, 34], a);
    }
    b.color = [0.62, 0.58, 0.50];
    for (const [z, h] of [[56, 2.6], [95, 3]]) b.lathe([[R, z], [R - 2, z], [R - 2, z + h], [R, z + h]], [0, 0, 0], n, o);
    for (let i = 0; i < 48; i++) { // the coffers
      const a = (TAU * i) / 48;
      if (!inRange(a)) continue;
      const at = ([r, z]) => [(r - 0.5) * Math.cos(a), (r - 0.5) * Math.sin(a), z - 0.2];
      for (let k = 0; k + 3 < INSIDE.length; k++) { b.color = [0.57, 0.53, 0.455]; b.beam(at(INSIDE[k]), at(INSIDE[k + 1]), 2.6 * (INSIDE[k][0] / R) + 0.5, 2.4); }
    }
    for (let k = 1; k < INSIDE.length - 2; k++) { const [r, z] = INSIDE[k]; const [p, q] = INSIDE[k + 1]; const l = Math.hypot(p - r, q - z); const [ux, uz] = [(p - r) / l, (q - z) / l]; const w = 1.3; b.color = [0.57, 0.53, 0.455]; b.lathe([[r - ux * w, z - uz * w], [r - ux * w - uz * 1.7, z - uz * w + ux * 1.7], [r + ux * w - uz * 1.7, z + uz * w + ux * 1.7], [r + ux * w, z + uz * w]], [0, 0, 0], n, o); }
    b.color = [0.46, 0.35, 0.17]; // the niche to the north
    b.box([0, R - 1.2, 27], [32, 4, 54]);
    b.color = [0.16, 0.10, 0.075];
    b.box([0, R - 2.4, 29], [27, 4, 49]);
    b.color = [0.52, 0.48, 0.41];
    b.box([0, R - 8, 8], [26, 14, 28]);
    b.color = [0.60, 0.56, 0.48];
    b.box([0, R - 14.4, 36], [22, 0.8, 0.95]);
    b.box([0, R - 12.9, 36], [1.0, 0.6, 1.12]);
    return b;
  };
  const whole = shell(0, TAU);
  const gilt = [0.58, 0.40, 0.14];
  eagle(whole, [0, R - 5.6, 42], 2.5, gilt);
  const room = whole.mesh(stuff({ key: "room", ...indoor, rough: 0.1, course: [3.2, 1.6, 0.12], grain: 0.2, side: T.DoubleSide }), { cast: false });
  const half = shell(0, Math.PI);
  eagle(half, [0, R - 5.6, 42], 2.5, gilt);
  const CUT = [0.085, 0.075, 0.075];
  const cutFace = new Builder();
  cutFace.color = CUT;
  const poly = [[0, -10], ...TIERS, [R, 56], ...INSIDE, [TOP[0], 241], [30, 241], ...[...OUTSIDE].reverse(), [145.5, 97], [145.5, 77], [SHOULDER, 77], [D, PODIUM], [D, -10]];
  for (const s of [-1, 1]) cutFace.flat(poly.map(([r, z]) => [s * r, z]), [], ([x, z]) => [x, 0, z], [0, -1, 0], () => BARE);
  cutFace.color = CUT;
  for (const s of [-1, 1]) { cutFace.quad([s * 18.5, -0.02, 241], [s * 17, -0.02, 241], [s * 17, -0.02, 262], [s * 18.5, -0.02, 262]); cutFace.quad([s * 17, -0.02, 241], [s * 18.5, -0.02, 241], [s * 18.5, -0.02, 262], [s * 17, -0.02, 262]); }
  cutFace.flat([[-25, 262], [25, 262], [25, 266], [20, 269], [6, 274], [-6, 274], [-20, 269], [-25, 266]], [], ([x, z]) => [x, 0, z], [0, -1, 0], () => BARE);
  const cutInside = half.mesh(stuff({ key: "half", rough: 0.1, side: T.DoubleSide, glow: "outgoingLight = diffuseColor.rgb * (vec3(0.80, 0.86, 1.0) * (0.42 + 0.30 * worldN.z) + vec3(1.0, 0.92, 0.78) * (0.42 * max(dot(worldN, normalize(vec3(-0.45, -0.75, 0.5))), 0.0) + 0.1));" }), { cast: false });
  const cutSolid = cutFace.mesh(stuff({ key: "cut", rough: 0.12, grain: 0.3, side: T.DoubleSide }), { cast: false });
  const rome = new Builder();
  peters(rome, [0, -30]);
  const basilica = rome.mesh(stuff({ key: "rome", rough: 0.14, grime: 0.1 }));
  const cut = group(cutInside, cutSolid, basilica);
  scene.add(room, cut);

  // the crowd: one person to every 0.27 square metres
  const stand = new Builder();
  stand.color = [1, 1, 1];
  const ring3 = (r, z, o = 0) => [0, 1, 2].map((i) => [r * Math.cos((TAU * i) / 3 + o), r * Math.sin((TAU * i) / 3 + o), z]);
  { const [p, q] = [ring3(0.27, 0), ring3(0.25, 1.42)]; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; stand.quad(p[i], p[j], q[j], q[i]); stand.tri(q[i], q[j], [0, 0, 1.52]); } stand.color = [0.42, 0.30, 0.23]; const [u, v] = [ring3(0.13, 1.5, 0.5), [0, 0, 1.8]]; for (let i = 0; i < 3; i++) { stand.tri(u[i], u[(i + 1) % 3], v); } }
  const spots = [];
  for (const [r0, r1, z] of [[0, 68.5, 0], [71, 87, 8], [89, 105, 16], [107, 120.5, 24]]) {
    const n = Math.floor((Math.PI * (r1 * r1 - r0 * r0)) / 0.27);
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU); const r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)); const [x, y] = [r * Math.cos(a), r * Math.sin(a)]; if (Math.abs(x) < 2 || (Math.abs(x) < 16 && y > 104)) continue; if (Math.abs(((a / TAU) * 24 + 0.5) % 1 - 0.5) * (TAU / 24) * r < 0.9 && r0 > 0) continue; spots.push([x, y, z, a, rnd(0.92, 1.05)]); }
  }
  const COATS = [[0.10, 0.10, 0.11], [0.15, 0.12, 0.09], [0.20, 0.18, 0.15], [0.12, 0.14, 0.12], [0.28, 0.25, 0.20], [0.08, 0.09, 0.12]];
  const mark = new Builder(); // one of them across the hall
  { const [p, q] = [ring3(0.29, 0), ring3(0.27, 1.4)]; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; mark.color = [1, 1, 1]; mark.quad(p[i], p[j], q[j], q[i]); mark.color = [0.55, 0.45, 0.40]; mark.tri(q[i], q[j], [0, 0, 1.8]); } }
  const many = flock(plainer(stand.geometry(), [mark.geometry(), 0.02]), stuff({ key: "standing", ...indoor, rough: 0, grain: 0.1 }), spots, () => shade(COATS[Math.floor(rnd() * 6)], rnd(0.8, 1.25)));
  many.castShadow = many.receiveShadow = false;
  const speaker = flock(person("plain"), stuff({ key: "speaker", ...indoor, rough: 0 }), [[0, R - 12.1, 36, -Math.PI / 2, 1]], () => [0.20, 0.15, 0.10]);
  const close = [];
  for (let i = 0; i < 420; i++) { const [x, y] = [rnd(-26, 26), rnd(-120, -107.6)]; if (Math.hypot(x, y) < 120.5 && Math.hypot(x, y) > 107 && Math.abs(x) > 2) close.push([x, y, 24, Math.PI / 2 + rnd(-0.3, 0.3), rnd(0.94, 1.05)]); }
  const backs = flock(person("hat"), stuff({ key: "backs", ...indoor, rough: 0 }), close, () => shade(COATS[Math.floor(rnd() * 6)], rnd(0.9, 1.3)));
  scene.add(many, speaker, backs);
  const shaft = new T.Mesh(new T.SphereGeometry(400, 12, 8), shader({ // the sunbeam from the opening
    transparent: true, depthWrite: false, depthTest: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { uBeam },
    vertexShader: "varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vWorld; uniform float uBeam; void main(){ vec3 o = cameraPosition - vec3(0.0, 0.0, ${TOP[1].toFixed(1)}), d = normalize(vWorld - cameraPosition), a = uSun; if (a.z < 0.1) discard;
      vec3 dp = d - a * dot(d, a), op = o - a * dot(o, a); float A = dot(dp, dp), B = dot(op, dp), C = dot(op, op) - ${(TOP[0] ** 2).toFixed(1)}, q = B * B - A * C; if (q <= 0.0) discard;
      float t0 = max((-B - sqrt(q)) / A, 0.0), t1 = (-B + sqrt(q)) / A; float za = -o.z / d.z, zb = (12.0 - cameraPosition.z) / d.z; t0 = max(t0, min(za, zb)); t1 = min(t1, max(za, zb)); float len = max(t1 - t0, 0.0); if (len <= 0.0) discard;
      vec3 m = cameraPosition + d * (t0 + t1) * 0.5; float dust = 0.65 + 0.7 * fbm(m.xy * 0.03 + m.z * 0.011 + uClock * 0.02); gl_FragColor = vec4(vec3(1.0, 0.88, 0.68) * uBeam * dust * (1.0 - exp(-len * 0.0062)), 1.0); }`,
  }));
  shaft.frustumCulled = false;
  shaft.renderOrder = 8;
  scene.add(shaft);
  const inner = [room, many, speaker, backs, shaft];

  // --- the test cylinder --------------------------------------------------------------------------------------------------------------

  const [X, Y] = TEST;
  const trial = new Builder();
  trial.color = [0.40, 0.385, 0.355];
  trial.lathe([[5.5, -18.2], [5.5, 0], [10.5, 0], [10.5, 14], [0, 14]], [X, Y, 0], 48);
  trial.lathe([[5.5, -18.2], [0, -18.2]].reverse(), [X, Y, 0], 32);
  trial.color = [0.32, 0.31, 0.29];
  for (let z = 1.2; z < 14; z += 1.6) trial.lathe([[10.52, z], [10.6, z + 0.06], [10.52, z + 0.12]], [X, Y, 0], 48);
  trial.color = [0.42, 0.40, 0.36];
  trial.box([X + 12.6, Y + 3, 0], [3.4, 5, 10]);
  trial.color = [0.20, 0.13, 0.08];
  trial.box([X + 14.4, Y + 3, 0], [0.3, 1.4, 2.4]);
  const layer = (z0, z1, tone) => { trial.color = tone; trial.quad([X - 17, Y, z0], [X + 17, Y, z0], [X + 17, Y, z1], [X - 17, Y, z1]); trial.quad([X - 17, Y - 22, z0], [X - 17, Y, z0], [X - 17, Y, z1], [X - 17, Y - 22, z1]); trial.quad([X + 17, Y, z0], [X + 17, Y - 22, z0], [X + 17, Y - 22, z1], [X + 17, Y, z1]); };
  layer(-1, 0, [0.13, 0.10, 0.07]);
  layer(-6, -1, [0.42, 0.33, 0.21]);
  layer(-14, -6, [0.33, 0.27, 0.20]);
  layer(-24, -14, [0.26, 0.225, 0.185]);
  trial.color = [0.24, 0.20, 0.16];
  trial.quad([X - 17, Y - 22, -24], [X + 17, Y - 22, -24], [X + 17, Y, -24], [X - 17, Y, -24]);
  const cylinder = trial.mesh(stuff({ key: "trial", rough: 0.35, grime: 0.2, grain: 0.6, ...winter }));
  const field = new T.Mesh(new T.RingGeometry(0.1, 135, 48).translate(X, Y, 0), ground({ key: "allotment", land: ["meadow"], size: 1, hole: section, color: "w -= vec2(-7.0, -4185.0); c = mix(vec3(0.15, 0.17, 0.07), vec3(0.27, 0.235, 0.15), ss(0.45, 0.6, fbm(w * 0.06))) * (0.7 + 0.35 * vnoise(w * 0.9) + 0.3 * vnoise(w * 6.0) * ss(0.4, 0.05, px));" }).material);
  field.receiveShadow = true;
  const near_ = new Builder();
  for (const p of [[[-130, 60], [-20, 60], [-20, 130], [-130, 130]], [[-4, 60], [110, 60], [110, 130], [-4, 130]], [[-150, -40], [-90, -40], [-90, 44], [-150, 44]], [[96, -60], [160, -60], [160, 44], [96, 44]]]) terrace(near_, p.map(([x, y]) => [x + X, y + Y]), rnd, { high: 18 });
  const flats = near_.mesh(facade());
  const men = flock(person("hat"), stuff({ key: "men", rough: 0 }), [[X - 13.5, Y + 0.6, 0, -1.2, 1], [X - 15, Y + 2, 0, -0.4, 1], [X + 15.6, Y + 1, 0, 3.6, 1], [X + 30, Y - 14, 0, 2.7, 1], [X - 26, Y - 8, 0, 0.3, 1]], (i) => DRESS.dark[i % 4]);
  const copse = trees(Array.from({ length: 34 }, () => { const a = rnd(0, TAU); const r = rnd(36, 84); return [X + r * Math.cos(a), Y + Math.abs(r * Math.sin(a)) * 0.8 + 6, rnd(6, 11)]; }), { fine: true, tones: LEAF });
  const weigh = group(cylinder, field, flats, men, copse);
  scene.add(weigh);

  // --- cleared ----------------------------------------------------------------------------------------------------------------------------------

  const waste = new Builder();
  for (let i = 0; i < 260; i++) { const [x, y] = [rnd(-190, 240), rnd(-120, 120)]; const h = rnd(0.15, 0.55); waste.color = shade(rnd() < 0.6 ? [0.40, 0.21, 0.14] : [0.45, 0.42, 0.37], rnd(0.6, 1)); for (let k = 0; k < 6; k++) { const s = rnd(0.3, 1.1); waste.box([x + rnd(-3, 3), y + rnd(-3, 3), -0.1], [s * 1.6, s, h * rnd(0.5, 1.6) + 0.1], rnd(0, 3)); } }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 2; k++) { if (rnd() < 0.2 + k * 0.3) continue; waste.color = shade([0.50, 0.48, 0.45], rnd(0.8, 1.05)); waste.box([-30 + i * 5.2 + rnd(-0.3, 0.3), -96 + j * 3.4 + rnd(-0.2, 0.2), k * 1.7], [3.6, 2, 1.6], rnd(-0.04, 0.04)); }
  waste.color = [0.20, 0.15, 0.10];
  for (let x = -120; x < 236; x += 2.6) waste.box([x, -146, 0], [2.5, 0.12, 2.1]);
  const ruins = waste.mesh(stuff({ key: "waste", ...winter, rough: 0.3 }));
  scene.add(ruins);

  // --- now ------------------------------------------------------------------------------------------------------------------------------------------

  const fresh = new Builder();
  for (const o of read({ solids: plan.today, quarter: plan.quarter })) {
    const [x, y] = mid(o.rings[0]);
    if (y > -190 && y < -60) o.height = Math.max(o.height, 19);
    raise(fresh, o, 0);
  }
  const offices = fresh.mesh(walls({ paint: [[0.70, 0.70, 0.68], [0.66, 0.66, 0.64], [0.72, 0.71, 0.68], [0.62, 0.62, 0.61], [0.70, 0.69, 0.66], [0.68, 0.68, 0.67], [0.64, 0.64, 0.62], [0.71, 0.70, 0.68]], facade: [3.4, 4.0, 0.70, 0.72], litShare: 0.3, roof: [0.44, 0.44, 0.43] }));
  const modern = new Builder();
  reichstag(modern, true);
  victory(modern, [-1472, -755], 4);
  modern.color = [0.74, 0.74, 0.72]; // the middle of the Chancellery
  modern.box([-182, -128, 0], [54, 50, 34]);
  modern.color = [0.10, 0.13, 0.15];
  for (const e of [-1, 1]) for (const [u, r] of [[0, 15]]) modern.flat([[u - r, 6], [u + r, 6], ...Array.from({ length: 11 }, (_, i) => [u + r * Math.cos((Math.PI * i) / 10), 14 + r * Math.sin((Math.PI * i) / 10)])], [], ([v, z]) => [-182 + e * 27.2, -128 + v * 1.4, z], [e, 0, 0], () => BARE);
  modern.color = [0.44, 0.43, 0.41];
  modern.lathe([[23, 28], [23, 29.6], [0, 29.6]], [292, -301, 0], 48);
  const recent = modern.mesh(stone());
  const glass = new Builder(); // the dome of 1999, and its two ramps
  const bow = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 1.32; return [20 * Math.cos(a), 24 * Math.sin(a)]; });
  glass.color = [0.62, 0.66, 0.68];
  for (let i = 0; i < 24; i++) { const a = (TAU * i) / 24; const at = ([r, z]) => [292 + r * Math.cos(a), -301 + r * Math.sin(a), 29.6 + z]; for (let k = 0; k < 12; k++) glass.beam(at(bow[k]), at(bow[k + 1]), 0.22, 0.32); }
  for (let k = 0; k < 13; k++) glass.tube(Array.from({ length: 48 }, (_, i) => [292 + bow[k][0] * Math.cos((TAU * i) / 48), -301 + bow[k][0] * Math.sin((TAU * i) / 48), 29.6 + bow[k][1]]), 0.09, 4, true);
  const helix = (o, t) => { const a = o + t * TAU * 1.5; const r = 17.6 - 11 * t ** 1.6; return [292 + r * Math.cos(a), -301 + r * Math.sin(a), 30 + 17 * t]; };
  glass.color = [0.68, 0.70, 0.70];
  for (const o of [0, Math.PI]) for (let i = 0; i < 90; i++) glass.beam(helix(o, i / 90), helix(o, (i + 1) / 90), 1.9, 0.22);
  glass.color = [0.70, 0.73, 0.75];
  glass.lathe([[1.6, 0], [2.4, 6], [5, 14], [8, 18]], [292, -301, 29.6], 24);
  const cage = glass.mesh(stuff({ key: "cage", rough: 0.02, gloss: 0.25, side: T.DoubleSide }));
  const pane = new Builder();
  pane.lathe(bow, [292, -301, 29.6], 48);
  const bell = pane.mesh(new T.MeshLambertMaterial({ color: 0x9fc0cf, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide }), { cast: false });
  const climbers = [];
  for (const o of [0, Math.PI]) for (let i = 0; i < 60; i++) { const t = (i + rnd()) / 60; const p = helix(o, t * 0.98); const q = helix(o, t * 0.98 + 0.015); climbers.push({ from: [p[0], p[1], p[2] + 0.12], to: [q[0], q[1], q[2] + 0.12], back: true, speed: 0.6, phase: rnd(), tint: DRESS.bright[Math.floor(rnd() * DRESS.bright.length)] }); }
  for (let i = 0; i < 90; i++) { const a = rnd(0, TAU); const r = rnd(21, 27); const [x, y] = [292 + r * Math.cos(a), -301 + r * Math.sin(a) * 1.4]; climbers.push({ from: [x, y, 28.5], to: [x + rnd(-3, 3), y + rnd(-3, 3), 28.5], back: true, speed: 0.8, phase: rnd(), tint: DRESS.bright[Math.floor(rnd() * DRESS.bright.length)] }); }
  const public_ = traffic(person("plain"), climbers, { shade: null, bob: 0.04 });
  const crowdNow = strollers(420, (r) => { const a = r(); return a < 0.7 ? [r(-90, 228), r(-390, -195), 0] : [r(-60, 230), r(-60, 110), 0]; }, { seed: 14, era: "plain", tones: DRESS.bright, stride: 16 });
  const parkTrees = [];
  for (let i = 0; i < 150; i++) { const [x, y] = [rnd(-190, 240), rnd(20, 145)]; if ((x - 30) ** 2 / 250 ** 2 + (y + 40) ** 2 / 200 ** 2 < 0.85 && rnd() < 0.6) parkTrees.push([x, y, rnd(6, 11)]); }
  for (let y = -390; y < -200; y += 12) for (const x of [-96, -84, 212]) parkTrees.push([x, y, rnd(7, 9)]);
  const grove = trees(parkTrees, { kind: "round", tones: LEAF });
  const today = group(offices, recent, cage, bell, public_, crowdNow, grove);
  scene.add(today);
  water.hide = [folk, visitors, many, backs, public_, crowdNow, cars, bare];

  // --- the flight ----------------------------------------------------------------------------------------------------------------------------------------

  const shots = [
    [
      [0, -560, -900, 330, 60, -160, 0, 48],
      [12, -180, -640, 170, 70, -120, 0, 50],
    ],
    [
      [12, 1, -196, 17, 0, 0, 11, 54],
      [18, 0, -125, 9, 2, 60, 9, 56],
      [25, -2, -20, 7, 6, 160, 12, 58],
    ],
    [
      [25, -640, -920, 150, -20, -60, 90, 50],
      [32, -420, -800, 120, 0, -40, 118, 52],
      [38, -170, -640, 60, 0, 0, 128, 58],
    ],
    [
      [38, 505, -585, 70, 210, -220, 60, 54],
      [44, 440, -540, 52, 190, -190, 74, 58],
      [49, 330, -500, 34, 170, -120, 92, 62],
    ],
    [
      [49, -230, -560, 190, 0, 0, 104, 50],
      [55, -60, -470, 130, 0, 0, 108, 52],
      [61, 60, -330, 80, 0, 10, 104, 62],
    ],
    [
      [61, -30, -100, 52, 4, 60, 62, 64],
      [67, -18, -88, 66, 0, 70, 78, 68],
      [73, 6, -70, 92, 0, 60, 104, 70],
    ],
    [
      [73, 1.5, R - 18.4, 37.9, 0, R - 12, 37.2, 42],
      [76, 1.2, R - 32, 38.8, 0, R - 11, 38.6, 46],
      [80, 0.6, 20, 42, 0, R - 8, 44, 46],
      [85, 0, -118, 28.6, 0, R - 8, 50, 46],
    ],
    [
      [85, X - 20, Y - 46, 19, X, Y, -1, 52],
      [96, X + 17, Y - 42, 15, X, Y, -2, 54],
    ],
    [
      [96, -106, -12, 6.5, 190, -240, 10, 48],
      [107, -70, -40, 4.4, 200, -236, 12, 46],
    ],
    [
      [107, 110, -480, 64, 250, -290, 30, 52],
      [112, 204, -410, 58, 290, -300, 38, 52],
      [118, -60, -640, 250, 60, -120, 0, 54],
    ],
  ];

  return flight({
    f, scene, sky, shots, water,
    near: (t) => ((t > 12 && t < 25) || (t > 61 && t < 107) ? 0.3 : 3),
    orbit: { target: [0, 0, 110], radius: [230, 2000], start: [820, -2.1, 0.24], low: 5, fov: 50 },
    hours: [[0, 8.4], [12, 9.2], [12.1, 15.2], [25, 15.8], [25.1, 8.4], [38, 9.8], [38.1, 10.4], [49, 11.2], [49.1, 10], [61, 10.6], [61.1, 9.7], [73, 10.5], [73.1, 9.9], [85, 10.5], [85.1, 14.6], [96, 15.4], [96.1, 10.6], [107, 11.4], [107.1, 16.2], [118, 18.2]],
    declination: [[0, 16], [95.9, 16], [96.1, -21], [106.9, -21], [107.1, 14], [118, 14]],
    haze: [[0, 7500], [95.9, 7500], [96.1, 1700], [106.9, 1900], [107.1, 9000], [118, 11000]],
    exposure: [[0, 1.12], [48.9, 1.1], [49, 1.15], [60.9, 1.15], [61, 1.5], [84.9, 1.5], [85, 1.1], [95.9, 1.1], [96.1, 0.95], [106.9, 0.95], [107.1, 1.15], [118, 1.5]],
    light: { tint: 1.45, fill: [[0, 1], [95.9, 1], [96.1, 1.2], [106.9, 1.2], [107.1, 1], [118, 1]] },
    each({ t, free }) {
      const at = (a, b) => !free && t >= a && t < b;
      const first = at(0, 25);
      const design = free || at(25, 85);
      const section_ = at(49, 61);
      const within = at(61, 85);
      const test = at(85, 96);
      const gone = at(96, 107);
      const last = at(107, 200);
      uSnow.value = gone ? 1 : 0;
      uTime.value = first || test ? 0 : design ? 1 : gone ? 2 : 3;
      quarter.visible = before.visible = first || test;
      folk.visible = first;
      cars.visible = first;
      parliament.visible = !last && !within;
      north.visible = !last;
      avenue.visible = first;
      hall.now.value = free || t > 38 ? 99 : (t - 25.4) * 0.85;
      outside.visible = design && !section_ && !within;
      const done = hall.now.value > 4.9;
      bird.visible = giants.visible = balls.visible = outside.visible && done;
      visitors.visible = design && !within && !section_;
      cut.visible = section_;
      for (const m of inner) m.visible = within;
      uBeam.value = within ? 1 : 0;
      weigh.visible = test;
      uTest.value = test ? 1 : 0;
      ruins.visible = gone;
      today.visible = last;
      wood.visible = !gone;
      grass.visible = !test;
      bare.visible = gone;
      boats.visible = !gone;
      water.mesh.visible = !within && !test;
      sky.dome.visible = true;
      air.uCloud.value = gone ? 1.1 : 0.5;
      sky.focus.set(...(test ? [X, Y, 0] : at(12, 25) ? [0, 0, 0] : gone ? [40, -40, 0] : at(38, 49) ? [180, -180, 0] : last ? [180, -260, 0] : [0, -60, 0]));
      sky.reach = test ? 95 : at(12, 25) ? 260 : gone ? 260 : at(38, 49) ? 460 : last ? 420 : 760;
      return { shadows: at(25, 33) || t > 107, bloom: within ? 0.28 : 0.3 };
    },
  });
}
